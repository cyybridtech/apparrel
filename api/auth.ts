import crypto from "node:crypto";
import { pool } from "../src/db/index.js";

type QueryResult = { insertId?: number; affectedRows?: number };
type DatabaseClient = {
  execute: (sql: string, values?: unknown[]) => Promise<[unknown, unknown]>;
};
type UserRow = {
  id: number | string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: string;
  sellerId: number | string | null;
  mustSetPassword?: number | boolean | null;
  address: string | null;
  city: string | null;
  region: string | null;
};
type SessionPayload = {
  userId: number;
  role: "admin" | "seller" | "customer";
  sellerId?: number;
  name: string;
  email: string;
  exp: number;
};
type Env = Record<string, string | undefined>;
type RequestLike = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, unknown>;
  url?: string;
};
type ResponseLike = {
  status: (code: number) => ResponseLike;
  json: (body: unknown) => unknown;
  end?: () => unknown;
  setHeader?: (name: string, value: string) => void;
};

class AuthError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "AuthError";
  }
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const allowedRoles = new Set(["admin", "seller", "customer"]);
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;

function toUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s._-]/g, "")
    .replace(/[\s_]+/g, ".")
    .replace(/\.+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 64);
}

function normalizePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, "").trim();
}

function isPlaceholderEmail(email: string): boolean {
  return email.toLowerCase().endsWith("@phone.cyybrid.local");
}

function queueWelcomeNotifications(params: {
  name: string;
  username: string;
  phone: string;
  email: string;
  welcomeCode: string;
}) {
  const message = `Welcome to CYYBRID, ${params.name}! Your username is ${params.username}. Verification code: ${params.welcomeCode}`;
  // Ready to plug in SMS provider (Hubtel / Arkesel / Termii / Twilio) using env vars.
  const smsNotification = {
    channel: "sms" as const,
    status: "queued" as const,
    to: params.phone,
    message,
  };
  const emailNotification = params.email
    ? {
        channel: "email" as const,
        status: "queued" as const,
        to: params.email,
        subject: "Welcome to CYYBRID",
        message,
      }
    : null;
  console.info("[auth:welcome-notification]", {
    username: params.username,
    smsTo: params.phone,
    emailTo: params.email || null,
    smsStatus: smsNotification.status,
  });
  return {
    welcomeCode: params.welcomeCode,
    sms: smsNotification,
    email: emailNotification,
  };
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function normalizedText(value: unknown, maximum: number): string {
  return typeof value === "string" ? value.trim().slice(0, maximum) : "";
}

function passwordHash(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const digest = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${digest}`;
}

function verifyPassword(password: string, encoded: string): boolean {
  const [algorithm, salt, digestHex] = String(encoded || "").split("$");
  if (algorithm !== "scrypt" || !salt || !digestHex || !/^[a-f0-9]{128}$/i.test(digestHex)) return false;
  const expected = Buffer.from(digestHex, "hex");
  const actual = crypto.scryptSync(password, salt, expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function createSessionToken(payload: Omit<SessionPayload, "exp">, secret: string): string {
  const fullPayload: SessionPayload = { ...payload, exp: Date.now() + sessionLifetimeMs };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signature = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `cyybrid.${encoded}.${signature}`;
}

function verifySessionToken(token: string, secret: string): SessionPayload | null {
  if (!token || token.length > 4096) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || parts[0] !== "cyybrid") return null;
    const [, encoded, signature] = parts;
    const expected = crypto.createHmac("sha256", secret).update(encoded).digest();
    const actual = Buffer.from(signature, "base64url");
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (
      !Number.isSafeInteger(payload.userId) || payload.userId <= 0 ||
      !allowedRoles.has(payload.role) || !Number.isFinite(payload.exp) || Date.now() >= payload.exp ||
      typeof payload.name !== "string" || typeof payload.email !== "string"
    ) return null;
    return payload;
  } catch {
    return null;
  }
}

function getSessionSecret(env: Env): string {
  const secret = env.SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new AuthError(503, "Authentication is not configured yet. Please try again later.");
  }
  return secret;
}

async function queryRows<T>(db: DatabaseClient, sql: string, values: unknown[] = []): Promise<T[]> {
  const [rows] = await db.execute(sql, values);
  return rows as T[];
}

async function findUserByEmail(db: DatabaseClient, email: string): Promise<UserRow | null> {
  const rows = await queryRows<UserRow>(db, `
    SELECT id, name, email, phone, password_hash AS passwordHash,
           role, seller_id AS sellerId, must_set_password AS mustSetPassword, address, city, region
    FROM users
    WHERE LOWER(email) = ?
    LIMIT 1
  `, [email]);
  return rows[0] || null;
}

async function findUserByUsername(db: DatabaseClient, username: string): Promise<UserRow | null> {
  const normalized = toUsername(username);
  if (!normalized) return null;
  // Match users whose name converts cleanly to this username form, or email local-part matches
  const rows = await queryRows<UserRow>(db, `
    SELECT id, name, email, phone, password_hash AS passwordHash,
           role, seller_id AS sellerId, must_set_password AS mustSetPassword, address, city, region
    FROM users
    WHERE LOWER(REPLACE(TRIM(name), ' ', '.')) = ?
       OR LOWER(SUBSTRING_INDEX(email, '@', 1)) = ?
    LIMIT 1
  `, [normalized, normalized]);
  return rows[0] || null;
}

async function findUserByPhone(db: DatabaseClient, phone: string): Promise<UserRow | null> {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return null;
  const rows = await queryRows<UserRow>(db, `
    SELECT id, name, email, phone, password_hash AS passwordHash,
           role, seller_id AS sellerId, must_set_password AS mustSetPassword, address, city, region
    FROM users
    WHERE REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', '') = ?
    LIMIT 1
  `, [digits]);
  return rows[0] || null;
}

async function findUserById(db: DatabaseClient, userId: number): Promise<UserRow | null> {
  const rows = await queryRows<UserRow>(db, `
    SELECT id, name, email, phone, password_hash AS passwordHash,
           role, seller_id AS sellerId, must_set_password AS mustSetPassword, address, city, region
    FROM users
    WHERE id = ?
    LIMIT 1
  `, [userId]);
  return rows[0] || null;
}

async function sellerProfile(db: DatabaseClient, user: UserRow): Promise<{ storeName: string; status: string } | undefined> {
  if (user.role !== "seller" || user.sellerId == null) return undefined;
  const rows = await queryRows<{ storeName: string; status: string }>(db, `
    SELECT store_name AS storeName, status
    FROM sellers
    WHERE id = ?
    LIMIT 1
  `, [Number(user.sellerId)]);
  return rows[0];
}

function publicUser(user: UserRow, seller?: { storeName: string; status: string }) {
  const displayEmail = isPlaceholderEmail(user.email) ? "" : user.email;
  return {
    id: Number(user.id),
    username: toUsername(user.name) || (displayEmail ? displayEmail.split("@")[0] : `user.${user.id}`),
    name: user.name,
    email: displayEmail,
    phone: user.phone,
    role: user.role as SessionPayload["role"],
    sellerId: user.sellerId == null ? undefined : Number(user.sellerId),
    sellerStore: seller?.storeName,
    mustSetPassword: Boolean(user.mustSetPassword),
    address: user.address || undefined,
    city: user.city || undefined,
    region: user.region || undefined,
  };
}

let authSchemaReadyPromise: Promise<void> | null = null;

async function ensureAuthSchema(db: DatabaseClient): Promise<void> {
  if (!authSchemaReadyPromise) {
    authSchemaReadyPromise = (async () => {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS users (
          id INT AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          email VARCHAR(255) NOT NULL UNIQUE,
          phone VARCHAR(50) NOT NULL DEFAULT '',
          password_hash VARCHAR(255) NOT NULL,
          role VARCHAR(50) NOT NULL DEFAULT 'customer',
          seller_id INT NULL,
          must_set_password TINYINT(1) NOT NULL DEFAULT 0,
          address VARCHAR(255) NULL,
          city VARCHAR(100) NULL DEFAULT 'Accra',
          region VARCHAR(100) NULL DEFAULT 'Greater Accra',
          postal_code VARCHAR(50) NULL,
          avatar TEXT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`
        CREATE TABLE IF NOT EXISTS sellers (
          id INT AUTO_INCREMENT PRIMARY KEY,
          organization_id INT NULL,
          member_number INT NOT NULL DEFAULT 1,
          name VARCHAR(255) NOT NULL,
          email VARCHAR(255) NOT NULL UNIQUE,
          phone VARCHAR(50) NOT NULL DEFAULT '+233 24 000 0000',
          store_name VARCHAR(255) NOT NULL,
          store_slug VARCHAR(100) NOT NULL UNIQUE,
          category_specialty VARCHAR(100) NOT NULL DEFAULT 'General',
          member_role VARCHAR(255) NOT NULL DEFAULT 'Seller',
          paystack_subaccount VARCHAR(100) NOT NULL DEFAULT '',
          commission_rate DOUBLE NOT NULL DEFAULT 0.05,
          payout_bank VARCHAR(100) NOT NULL DEFAULT 'MTN Mobile Money',
          payout_account VARCHAR(100) NOT NULL DEFAULT '',
          balance_cents INT NOT NULL DEFAULT 0,
          total_paid_cents INT NOT NULL DEFAULT 0,
          status VARCHAR(50) NOT NULL DEFAULT 'active',
          avatar TEXT NULL,
          bio TEXT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);
      // Safely add must_set_password column for existing databases
      try {
        await db.execute(`ALTER TABLE users ADD COLUMN must_set_password TINYINT(1) NOT NULL DEFAULT 0`);
      } catch {}
    })().catch((err) => {
      authSchemaReadyPromise = null;
      throw err;
    });
  }
  await authSchemaReadyPromise;
}

async function ensureBootstrapAdmin(db: DatabaseClient, env: Env): Promise<void> {
  const configuredEmail = normalizedText(env.ADMIN_BOOTSTRAP_EMAIL, 255).toLowerCase();
  const configuredPassword = env.ADMIN_BOOTSTRAP_PASSWORD;
  if (!configuredEmail && !configuredPassword) return;
  if (!configuredEmail || !emailPattern.test(configuredEmail) || !configuredPassword || configuredPassword.length < 14) {
    throw new AuthError(503, "Administrator bootstrap settings are incomplete or invalid.");
  }

  const existing = await findUserByEmail(db, configuredEmail);
  if (existing) return;

  try {
    await db.execute(`
      INSERT INTO users (name, email, phone, password_hash, role, address, city, region)
      VALUES (?, ?, ?, ?, 'admin', ?, ?, ?)
    `, [
      "Platform Administrator",
      configuredEmail,
      "",
      passwordHash(configuredPassword),
      "",
      "",
      "Greater Accra",
    ]);
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code !== "ER_DUP_ENTRY" && code !== "SQLITE_CONSTRAINT_UNIQUE") throw error;
    const raced = await findUserByEmail(db, configuredEmail);
    if (!raced) throw error;
  }
}

function getRoute(req: RequestLike): string {
  const queryRoute = req.query?.route;
  if (typeof queryRoute === "string") return queryRoute.replace(/^\/+|\/+$/g, "");
  const url = new URL(req.url || "/", `https://${req.headers?.host || "localhost"}`);
  const route = url.searchParams.get("route");
  if (route) return route.replace(/^\/+|\/+$/g, "");
  const segments = url.pathname.split("/").filter(Boolean);
  return segments[segments.length - 1] || "";
}

function requestHeader(req: RequestLike, name: string): string {
  const value = req.headers?.[name.toLowerCase()] ?? req.headers?.[name];
  return Array.isArray(value) ? value[0] || "" : value || "";
}

function bearerToken(req: RequestLike): string {
  const header = requestHeader(req, "authorization");
  return header.startsWith("Bearer ") ? header.slice(7).trim() : "";
}

async function authenticate(req: RequestLike, db: DatabaseClient, secret: string): Promise<{ token: SessionPayload; user: UserRow }> {
  const token = verifySessionToken(bearerToken(req), secret);
  if (!token) throw new AuthError(401, "Your session is invalid or expired. Please sign in again.");
  const user = await findUserById(db, token.userId);
  if (!user || !allowedRoles.has(user.role)) {
    throw new AuthError(401, "Your account is no longer available. Please sign in again.");
  }
  return { token, user };
}

function safeResponseHeaders(res: ResponseLike): void {
  res.setHeader?.("Cache-Control", "no-store, max-age=0");
  res.setHeader?.("X-Content-Type-Options", "nosniff");
}

export function createAuthHandler(db: DatabaseClient | null, env: Env = process.env) {
  return async function authHandler(req: RequestLike, res: ResponseLike): Promise<unknown> {
    safeResponseHeaders(res);
    if (req.method === "OPTIONS") {
      res.setHeader?.("Allow", "GET, POST, OPTIONS");
      return res.status(204).end?.();
    }

    const route = getRoute(req);
    const method = (req.method || "GET").toUpperCase();
    const methodAllowed =
      (route === "login" && method === "POST") ||
      (route === "register" && method === "POST") ||
      (route === "me" && method === "GET") ||
      (route === "complete-security-setup" && method === "POST");
    if (!methodAllowed) {
      return res.status(route ? 405 : 404).json({ error: route ? "Method not allowed." : "Authentication route not found." });
    }
    if (!db) {
      return res.status(503).json({ error: "Authentication storage is unavailable. Please try again later." });
    }

    try {
      const secret = getSessionSecret(env);
      await ensureAuthSchema(db);
      await ensureBootstrapAdmin(db, env);
      const body = record(req.body);

      if (route === "login") {
        const rawIdentifier = normalizedText(body.identifier || body.email || body.username, 255).toLowerCase();
        const bootstrapEmail = normalizedText(env.ADMIN_BOOTSTRAP_EMAIL, 255).toLowerCase();
        const password = typeof body.password === "string" ? body.password : "";
        if (rawIdentifier.length < 2 || password.length < 1 || password.length > 1024) {
          throw new AuthError(400, "Enter a valid email or username and password.");
        }

        let user: UserRow | null = null;
        if (rawIdentifier === "admin" && bootstrapEmail) {
          const bootstrapUser = await findUserByEmail(db, bootstrapEmail);
          if (bootstrapUser && bootstrapUser.role !== "admin") {
            throw new AuthError(409, "The configured administrator email is already registered to a non-administrator account.");
          }
          user = bootstrapUser;
        } else if (emailPattern.test(rawIdentifier)) {
          user = await findUserByEmail(db, rawIdentifier);
        } else {
          user = await findUserByUsername(db, rawIdentifier);
        }

        if (!user || !verifyPassword(password, user.passwordHash)) {
          throw new AuthError(401, "Invalid email, username, or password. Please check your credentials.");
        }
        if (!allowedRoles.has(user.role)) {
          throw new AuthError(403, "This account does not have a supported access role.");
        }

        const seller = await sellerProfile(db, user);
        if (user.role === "seller" && seller?.status !== "active") {
          throw new AuthError(403, "This seller account is not active. Contact your platform administrator.");
        }
        const safeUser = publicUser(user, seller);
        const token = createSessionToken({
          userId: safeUser.id,
          role: safeUser.role,
          sellerId: safeUser.sellerId,
          name: safeUser.name,
          email: user.email,
        }, secret);
        return res.status(200).json({ success: true, token, user: safeUser, seller });
      }

      if (route === "register") {
        const firstName = normalizedText(body.firstName, 120);
        const otherName = normalizedText(body.otherName, 130);
        const fallbackFullName = normalizedText(body.name, 255);
        const name = (firstName || otherName ? `${firstName} ${otherName}` : fallbackFullName).trim();
        const rawEmail = normalizedText(body.email, 255).toLowerCase();
        const phone = normalizePhone(normalizedText(body.phone, 50));
        const password = typeof body.password === "string" ? body.password : "";
        const address = normalizedText(body.address, 255);
        const city = normalizedText(body.city, 100) || "Accra";
        const region = normalizedText(body.region, 100) || "Greater Accra";

        if (firstName.length < 2 && fallbackFullName.length < 2) {
          throw new AuthError(400, "Please enter your first name.");
        }
        if (rawEmail && !emailPattern.test(rawEmail)) {
          throw new AuthError(400, "Please enter a valid email address or leave it blank.");
        }
        if (phone.replace(/\D/g, "").length < 7) {
          throw new AuthError(400, "Please enter a valid phone number.");
        }
        if (password.length < 12 || password.length > 1024) {
          throw new AuthError(400, "Password must be at least 12 characters long.");
        }

        const existingPhone = await findUserByPhone(db, phone);
        if (existingPhone) {
          throw new AuthError(409, "An account with this phone number already exists. Please sign in.");
        }
        if (rawEmail) {
          const existingEmail = await findUserByEmail(db, rawEmail);
          if (existingEmail) {
            throw new AuthError(409, "An account with this email already exists. Please sign in.");
          }
        }

        const username = toUsername(name) || `user.${Date.now().toString(36)}`;
        const storedEmail = rawEmail || `${username}.${crypto.randomBytes(3).toString("hex")}@phone.cyybrid.local`;
        const welcomeCode = String(crypto.randomInt(100000, 999999));

        let insertResult: QueryResult;
        try {
          const [result] = await db.execute(`
            INSERT INTO users (name, email, phone, password_hash, role, address, city, region)
            VALUES (?, ?, ?, ?, 'customer', ?, ?, ?)
          `, [name, storedEmail, phone, passwordHash(password), address, city, region]);
          insertResult = result as QueryResult;
        } catch (error) {
          if ((error as { code?: string })?.code === "ER_DUP_ENTRY") {
            throw new AuthError(409, "An account with these details already exists. Please sign in.");
          }
          throw error;
        }

        const userId = Number(insertResult.insertId);
        const user = await findUserById(db, userId);
        if (!user) throw new AuthError(503, "Your account was created, but the session could not be started. Please sign in.");
        const safeUser = publicUser(user);
        const notifications = queueWelcomeNotifications({
          name: safeUser.name,
          username: safeUser.username,
          phone: safeUser.phone,
          email: rawEmail,
          welcomeCode,
        });
        const token = createSessionToken({ userId: safeUser.id, role: safeUser.role, name: safeUser.name, email: user.email }, secret);
        return res.status(201).json({ success: true, token, user: safeUser, notifications });
      }

      if (route === "me") {
        const { user } = await authenticate(req, db, secret);
        const seller = await sellerProfile(db, user);
        return res.status(200).json({ success: true, user: publicUser(user, seller), seller });
      }

      // complete-security-setup: first-time seller onboarding (phone required, email optional)
      const { user } = await authenticate(req, db, secret);
      const rawEmail = normalizedText(body.email, 255).toLowerCase();
      const newPassword = typeof body.password === "string" ? body.password : "";
      const newPhone = normalizePhone(normalizedText(body.phone, 50) || user.phone);
      if (newPhone.replace(/\D/g, "").length < 7) {
        throw new AuthError(400, "Please enter a valid phone number for SMS verification.");
      }
      if (rawEmail && !emailPattern.test(rawEmail)) {
        throw new AuthError(400, "Please enter a valid email address or leave it blank.");
      }
      if (newPassword.length < 8 || newPassword.length > 1024) {
        throw new AuthError(400, "New password must be at least 8 characters long.");
      }

      const finalEmail = rawEmail || user.email;
      if (rawEmail) {
        const duplicate = await findUserByEmail(db, rawEmail);
        if (duplicate && Number(duplicate.id) !== Number(user.id)) {
          throw new AuthError(409, "This email address is already in use by another account.");
        }
      }

      await db.execute(`
        UPDATE users
        SET email = ?, phone = ?, password_hash = ?, must_set_password = 0, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `, [finalEmail, newPhone, passwordHash(newPassword), Number(user.id)]);
      if (user.role === "seller" && user.sellerId != null) {
        await db.execute(
          `UPDATE sellers SET email = ?, phone = ? WHERE id = ?`,
          [finalEmail, newPhone, Number(user.sellerId)]
        );
      }

      const updated = await findUserById(db, Number(user.id));
      if (!updated) throw new AuthError(404, "User account not found.");
      const seller = await sellerProfile(db, updated);
      const safeUser = publicUser(updated, seller);
      const welcomeCode = String(crypto.randomInt(100000, 999999));
      const notifications = queueWelcomeNotifications({
        name: safeUser.name,
        username: safeUser.username,
        phone: newPhone,
        email: rawEmail,
        welcomeCode,
      });
      const token = createSessionToken({
        userId: safeUser.id,
        role: safeUser.role,
        sellerId: safeUser.sellerId,
        name: safeUser.name,
        email: updated.email,
      }, secret);
      return res.status(200).json({
        success: true,
        message: "Account activated! SMS verification code queued.",
        token,
        user: safeUser,
        seller,
        notifications,
      });
    } catch (error) {
      const status = error instanceof AuthError ? error.status : 500;
      const code = (error as { code?: string })?.code || "";
      let message = error instanceof AuthError ? error.message : "Authentication service is temporarily unavailable.";
      if (!(error instanceof AuthError) && code) {
        if (code === "ECONNREFUSED" || code === "ETIMEDOUT" || code === "ENOTFOUND" || code === "ECONNRESET") {
          message = `Could not connect to the database (${code}). Check DATABASE_URL in Vercel.`;
        } else if (code === "ER_ACCESS_DENIED_ERROR" || code === "ER_DBACCESS_DENIED_ERROR") {
          message = `Database login was denied (${code}). Check username/password in DATABASE_URL.`;
        } else if (
          code === "HANDSHAKE_SSL_ERROR" ||
          code === "HANDSHAKE_NO_SSL_SUPPORT" ||
          code === "DEPTH_ZERO_SELF_SIGNED_CERT" ||
          code === "UNABLE_TO_VERIFY_LEAF_SIGNATURE" ||
          code === "SELF_SIGNED_CERT_IN_CHAIN"
        ) {
          message = `Database TLS/SSL handshake failed (${code}). Check DATABASE_URL host/port (TiDB Cloud uses 4000) and DATABASE_SSL_CA in Vercel.`;
        } else if (code === "ER_BAD_FIELD_ERROR") {
          message = `Database users/sellers table is missing an expected column (${code}).`;
        } else if (code === "ER_NO_SUCH_TABLE") {
          message = `Database table is missing (${code}).`;
        } else {
          message = `Authentication service encountered a database error (${code}).`;
        }
      }
      console.error("Persistent authentication request failed", { route, status, code });
      return res.status(status).json({ error: message });
    }
  };
}

const defaultHandler = createAuthHandler(pool as unknown as DatabaseClient | null);

export default async function handler(req: RequestLike, res: ResponseLike): Promise<unknown> {
  return defaultHandler(req, res);
}
