import "dotenv/config";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import crypto from "crypto";
import {
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_SELLERS,
  INITIAL_USERS,
  InitialProduct,
  InitialSeller,
  InitialUser,
} from "../db/seed.js";
import { pool } from "../db/index.js";

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(
  express.json({
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    },
  })
);

// ─── Domain Interfaces ─────────────────────────────────────────
export interface StoredUser extends InitialUser {
  createdAt: string;
  updatedAt: string;
}

export interface StoredSeller extends InitialSeller {
  createdAt: string;
  updatedAt: string;
}

export interface StoredProduct extends InitialProduct {
  id: number;
  totalStock: number;
  createdAt: string;
  updatedAt: string;
}

export interface StoredOrderItem {
  productId: number;
  sellerId: number;
  sellerStore: string;
  name: string;
  brand: string;
  category: string;
  sizeLabel: string;
  image: string;
  qty: number;
  unitPriceCents: number;
  sellerShareCents: number; // 95% net
  platformShareCents: number; // 5% platform
}

export interface StoredOrder {
  id: number;
  orderNo: string;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  region: string;
  postalCode?: string;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
  currency: string;
  status:
    | "confirmed"
    | "processing"
    | "dispatched"
    | "in_transit"
    | "out_for_delivery"
    | "delivered"
    | "cancelled";
  paymentStatus: "paid" | "unpaid" | "refunded";
  paymentMethod: string;
  paystackRef?: string;
  trackingCode: string;
  courierName: string;
  courierPhone: string;
  courierVehicle?: string;
  courierLat?: number;
  courierLng?: number;
  destinationLat?: number;
  destinationLng?: number;
  estimatedDelivery: string;
  deliveryNotes?: string;
  items: StoredOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface InventoryLog {
  id: number;
  productId: number;
  sellerId: number;
  productName: string;
  sizeLabel: string;
  changeQty: number;
  previousStock: number;
  newStock: number;
  reason: string;
  adminUser: string;
  createdAt: string;
}

export interface AuditLog {
  id: number;
  actor: string;
  actorRole: "admin" | "seller" | "customer" | "system";
  action: string;
  target: string;
  details: string;
  ipAddress: string;
  createdAt: string;
}

export interface SellerPayout {
  id: number;
  sellerId: number;
  sellerName: string;
  storeName: string;
  amountCents: number;
  reference: string;
  status: "completed" | "pending" | "failed";
  payoutMethod: string;
  note: string;
  createdAt: string;
}

// ─── Store & Cache Layer ───────────────────────────────────────
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const digest = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${digest}`;
}

function verifyPassword(password: string, encodedHash: string): boolean {
  const [algorithm, salt, storedHex] = encodedHash.split("$");
  if (algorithm !== "scrypt" || !salt || !storedHex || !/^[a-f0-9]{128}$/i.test(storedHex)) return false;
  const stored = Buffer.from(storedHex, "hex");
  const candidate = crypto.scryptSync(password, salt, stored.length);
  return stored.length === candidate.length && crypto.timingSafeEqual(stored, candidate);
}

let memoryUsers: StoredUser[] = INITIAL_USERS.map((u) => ({
  ...u,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}));

const bootstrapAdminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
const bootstrapAdminPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD;
if (process.env.NODE_ENV === "production" && (!bootstrapAdminEmail || !bootstrapAdminPassword)) {
  throw new Error("Set ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD before starting the production API.");
}
if (bootstrapAdminEmail || bootstrapAdminPassword) {
  if (!bootstrapAdminEmail || !bootstrapAdminPassword || bootstrapAdminPassword.length < 14) {
    throw new Error("Admin bootstrap requires an email and a password of at least 14 characters.");
  }
  memoryUsers.push({
    id: 1,
    username: "admin",
    name: "Cyybrid Platform Administrator",
    email: bootstrapAdminEmail,
    phone: "",
    passwordHash: hashPassword(bootstrapAdminPassword),
    role: "admin",
    address: "",
    city: "",
    region: "Greater Accra",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

let memorySellers: StoredSeller[] = INITIAL_SELLERS.map((s) => ({
  ...s,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}));

let memoryCategories = [...INITIAL_CATEGORIES];

let memoryProducts: StoredProduct[] = INITIAL_PRODUCTS.map((p, idx) => ({
  ...p,
  id: idx + 1,
  totalStock: p.sizes.reduce((sum, s) => sum + s.stock, 0),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}));

// Clean, realistic live order store (initialized empty or with real orders)
let memoryOrders: StoredOrder[] = [];

let memoryLogs: InventoryLog[] = [];
let memoryAuditLogs: AuditLog[] = [
  {
    id: 1,
    actor: "System",
    actorRole: "system",
    action: "Platform Initialized",
    target: "Cyybrid Marketplace",
    details: "Production database tables and 5 founding seller accounts initialized.",
    ipAddress: "127.0.0.1",
    createdAt: new Date().toISOString(),
  },
];
let memoryPayouts: SellerPayout[] = [];

// ─── Stateless Session Token Management ───────────────────────
const configuredSessionSecret = process.env.SESSION_SECRET;
if (process.env.NODE_ENV === "production" && (!configuredSessionSecret || Buffer.byteLength(configuredSessionSecret) < 32)) {
  throw new Error("Set SESSION_SECRET to a random value of at least 32 bytes before starting the production API.");
}
const SESSION_SECRET = configuredSessionSecret || crypto.randomBytes(32).toString("hex");

interface SessionPayload {
  userId: number;
  role: "admin" | "seller" | "customer";
  sellerId?: number;
  name: string;
  email: string;
  exp: number;
}

function createSessionToken(payload: Omit<SessionPayload, "exp">, durationMs = 1000 * 60 * 60 * 24 * 7): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + durationMs,
  };
  const payloadStr = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signature = crypto.createHmac("sha256", SESSION_SECRET).update(payloadStr).digest("base64url");
  return `cyybrid.${payloadStr}.${signature}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || parts[0] !== "cyybrid") return null;
    const [, payloadStr, signature] = parts;
    const expectedSignature = crypto.createHmac("sha256", SESSION_SECRET).update(payloadStr).digest();
    const actualSignature = Buffer.from(signature, "base64url");
    if (actualSignature.length !== expectedSignature.length || !crypto.timingSafeEqual(actualSignature, expectedSignature)) {
      return null;
    }
    const payload: SessionPayload = JSON.parse(Buffer.from(payloadStr, "base64url").toString("utf8"));
    const validRole = payload.role === "admin" || payload.role === "seller" || payload.role === "customer";
    if (
      Number.isInteger(payload.userId) && payload.userId > 0 && validRole &&
      Number.isFinite(payload.exp) && Date.now() < payload.exp &&
      typeof payload.name === "string" && typeof payload.email === "string"
    ) {
      return payload;
    }
  } catch (err) {
    console.error("Token verification error:", err);
  }
  return null;
}

// Helpers
function syncProductTotalStock(p: StoredProduct) {
  p.totalStock = p.sizes.reduce((acc, s) => acc + s.stock, 0);
  p.updatedAt = new Date().toISOString();
}

function addAuditLog(
  actor: string,
  actorRole: "admin" | "seller" | "customer" | "system",
  action: string,
  target: string,
  details: string,
  ipAddress: string = "127.0.0.1"
) {
  const newLog: AuditLog = {
    id: memoryAuditLogs.length + 1,
    actor,
    actorRole,
    action,
    target,
    details,
    ipAddress,
    createdAt: new Date().toISOString(),
  };
  memoryAuditLogs.unshift(newLog);
  if (memoryAuditLogs.length > 1000) memoryAuditLogs.pop();
}

// ─── Middleware ────────────────────────────────────────────────
function authenticateSession(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Session authentication required" });
  }

  const token = authHeader.split(" ")[1]?.trim();
  if (!token) {
    return res.status(401).json({ error: "Malformed bearer token" });
  }

  const session = verifySessionToken(token);
  if (!session) {
    return res.status(403).json({ error: "Session expired or invalid. Please log in again." });
  }

  (req as any).userSession = session;
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  authenticateSession(req, res, () => {
    const session = (req as any).userSession;
    if (session.role !== "admin") {
      return res.status(403).json({ error: "Administrator authority required." });
    }
    next();
  });
}

function requireAdminOrSeller(req: Request, res: Response, next: NextFunction) {
  authenticateSession(req, res, () => {
    const session = (req as any).userSession;
    if (session.role !== "admin" && session.role !== "seller") {
      return res.status(403).json({ error: "Seller or Administrator authority required." });
    }
    if (session.role === "seller" && memoryUsers.find((user) => user.id === session.userId)?.mustSetPassword) {
      return res.status(403).json({ error: "Complete first-time security setup before using seller operations." });
    }
    next();
  });
}

// ─── Unified Authentication Endpoints ───────────────────────────

// Single Universal Login (Admins, Sellers, Customers)
app.post("/api/auth/login", (req: Request, res: Response) => {
  const { email, password, username, identifier: rawId } = req.body;
  const identifier = String(email || username || rawId || "").trim().toLowerCase();

  if (!identifier || typeof password !== "string" || password.length === 0) {
    return res.status(400).json({ error: "Username/Email and password are required" });
  }

  const cleanPassword = password;

  // Find user in memory by email or username
  const user = memoryUsers.find(
    (u) =>
      u.email.toLowerCase() === identifier ||
      (u.username && u.username.toLowerCase() === identifier)
  );

  const isMatch = user && verifyPassword(cleanPassword, user.passwordHash);

  if (!user || !isMatch) {
    return res.status(401).json({ error: "Invalid username, email, or password. Please check your credentials." });
  }

  const sellerProfile = user.sellerId ? memorySellers.find((s) => s.id === user.sellerId) : undefined;
  if (user.role === "seller" && sellerProfile?.status !== "active") {
    return res.status(403).json({ error: "This seller account is not active. Contact Cyybrid support." });
  }

  const token = createSessionToken({
    userId: user.id,
    role: user.role,
    sellerId: user.sellerId,
    name: user.name,
    email: user.email,
  });

  addAuditLog(user.name, user.role, "User Login", user.email, `Logged in successfully as ${user.role}.`);

  res.json({
    success: true,
    token,
    mustSetPassword: Boolean(user.mustSetPassword),
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      sellerId: user.sellerId,
      sellerStore: sellerProfile?.storeName,
      mustSetPassword: Boolean(user.mustSetPassword),
      address: user.address,
      city: user.city,
      region: user.region,
    },
    seller: sellerProfile,
  });
});

// Complete First-Time Security Setup (Set permanent email, phone, and password)
app.post("/api/auth/complete-security-setup", authenticateSession, (req: Request, res: Response) => {
  try {
    const session = (req as any).userSession;
    const { email, password, phone } = req.body;

    if (typeof email !== "string" || !email.includes("@")) {
      return res.status(400).json({ error: "Please provide a valid permanent email address." });
    }
    if (typeof password !== "string" || password.length < 12) {
      return res.status(400).json({ error: "New password must be at least 12 characters long." });
    }

    const user = memoryUsers.find((u) => u.id === session.userId);
    if (!user) {
      return res.status(404).json({ error: "User account not found." });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Check if email already used by someone else
    const existing = memoryUsers.find((u) => u.email.toLowerCase() === cleanEmail && u.id !== user.id);
    if (existing) {
      return res.status(409).json({ error: "This email address is already in use by another account." });
    }

    user.email = cleanEmail;
    user.passwordHash = hashPassword(password);
    if (phone) user.phone = String(phone).trim();
    user.mustSetPassword = false;
    user.updatedAt = new Date().toISOString();

    const seller = user.sellerId ? memorySellers.find((s) => s.id === user.sellerId) : undefined;
    if (seller) {
      seller.email = cleanEmail;
      if (phone) seller.phone = String(phone).trim();
      seller.updatedAt = new Date().toISOString();
    }

    // Refresh token with new email
    const newToken = createSessionToken({
      userId: user.id,
      role: user.role,
      sellerId: user.sellerId,
      name: user.name,
      email: user.email,
    });

    addAuditLog(
      user.name,
      user.role,
      "Security Setup Completed",
      user.email,
      `Team member configured permanent email and secure password.`
    );

    res.json({
      success: true,
      message: "Security credentials configured successfully.",
      token: newToken,
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        sellerId: user.sellerId,
        sellerStore: seller?.storeName,
        mustSetPassword: false,
        address: user.address,
        city: user.city,
        region: user.region,
      },
      seller,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to complete security setup." });
  }
});

// Single Universal Registration (Customers)
app.post("/api/auth/register", (req: Request, res: Response) => {
  const { name, email, phone, password, address, city, region } = req.body;

  if (!name || name.trim().length < 2) {
    return res.status(400).json({ error: "Please enter your full legal name." });
  }
  if (!email || !email.includes("@")) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (!phone || phone.trim().length < 7) {
    return res.status(400).json({ error: "Please enter a valid Ghanaian phone number." });
  }
  if (typeof password !== "string" || password.length < 12) {
    return res.status(400).json({ error: "Password must be at least 12 characters long." });
  }

  const cleanEmail = email.trim().toLowerCase();

  // Check if email already registered
  const existing = memoryUsers.find((u) => u.email.toLowerCase() === cleanEmail);
  if (existing) {
    return res.status(409).json({ error: "An account with this email already exists. Please log in." });
  }

  const newUser: StoredUser = {
    id: memoryUsers.length + 1,
    name: name.trim(),
    email: cleanEmail,
    phone: phone.trim(),
    passwordHash: hashPassword(password),
    role: "customer",
    address: address?.trim() || "Accra",
    city: city?.trim() || "Accra",
    region: region?.trim() || "Greater Accra",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  memoryUsers.push(newUser);

  const token = createSessionToken({
    userId: newUser.id,
    role: "customer",
    name: newUser.name,
    email: newUser.email,
  });

  addAuditLog(newUser.name, "customer", "User Registration", newUser.email, "New customer account created.");

  res.status(201).json({
    success: true,
    token,
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      phone: newUser.phone,
      role: newUser.role,
      address: newUser.address,
      city: newUser.city,
      region: newUser.region,
    },
  });
});

// Current Authenticated Session Profile
app.get("/api/auth/me", authenticateSession, (req: Request, res: Response) => {
  const session = (req as any).userSession;
  const user = memoryUsers.find((u) => u.id === session.userId);

  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }

  const sellerProfile = user.sellerId ? memorySellers.find((s) => s.id === user.sellerId) : undefined;

  res.json({
    success: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      sellerId: user.sellerId,
      sellerStore: sellerProfile?.storeName,
      address: user.address,
      city: user.city,
      region: user.region,
    },
    seller: sellerProfile,
  });
});

// ─── Public Catalog Endpoints ───────────────────────────────────

// Categories
app.get("/api/categories", (_req: Request, res: Response) => {
  const categoriesWithCounts = memoryCategories.map((cat) => {
    if (cat.slug === "all") {
      return {
        ...cat,
        itemCount: memoryProducts.filter((p) => p.approvalStatus === "approved").length,
      };
    }
    const count = memoryProducts.filter(
      (p) => p.category === cat.slug && p.approvalStatus === "approved"
    ).length;
    return { ...cat, itemCount: count };
  });
  res.json({ success: true, categories: categoriesWithCounts });
});

// Sellers
app.get("/api/sellers", (_req: Request, res: Response) => {
  const publicSellers = memorySellers.map((s) => ({
    id: s.id,
    memberNumber: s.memberNumber,
    name: s.name,
    storeName: s.storeName,
    storeSlug: s.storeSlug,
    categorySpecialty: s.categorySpecialty,
    memberRole: s.memberRole,
    avatar: s.avatar,
    bio: s.bio,
    productCount: memoryProducts.filter((p) => p.sellerId === s.id && p.approvalStatus === "approved").length,
    status: s.status,
  }));
  res.json({ success: true, sellers: publicSellers });
});

// ─── Persistent Catalog Storage (TiDB Cloud / MySQL) ──────────
let catalogTableReady: Promise<void> | null = null;

async function ensureCatalogTable(): Promise<boolean> {
  if (!pool) return false;
  if (!catalogTableReady) {
    catalogTableReady = (async () => {
      await pool.execute(`
        CREATE TABLE IF NOT EXISTS catalog_products (
          id INT AUTO_INCREMENT PRIMARY KEY,
          seller_id INT NOT NULL DEFAULT 1,
          slug VARCHAR(255) NOT NULL UNIQUE,
          name VARCHAR(255) NOT NULL,
          brand VARCHAR(120) NOT NULL DEFAULT 'CYYBRID',
          category VARCHAR(100) NOT NULL,
          sub_category VARCHAR(100) NOT NULL DEFAULT 'General',
          description TEXT NOT NULL,
          features_json TEXT NOT NULL,
          price_cents INT NOT NULL,
          compare_at_cents INT NULL,
          images_json TEXT NOT NULL,
          colorway VARCHAR(150) NOT NULL DEFAULT 'Standard',
          rating DOUBLE NOT NULL DEFAULT 5.0,
          rating_count INT NOT NULL DEFAULT 1,
          is_new TINYINT(1) NOT NULL DEFAULT 1,
          is_featured TINYINT(1) NOT NULL DEFAULT 0,
          is_trending TINYINT(1) NOT NULL DEFAULT 0,
          badge VARCHAR(60) NULL,
          gender VARCHAR(40) NOT NULL DEFAULT 'Unisex',
          sku VARCHAR(120) NOT NULL,
          approval_status VARCHAR(40) NOT NULL DEFAULT 'approved',
          sizes_json TEXT NOT NULL,
          total_stock INT NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);
    })().catch((err) => {
      catalogTableReady = null;
      throw err;
    });
  }
  await catalogTableReady;
  return true;
}

function mapCatalogRow(row: any): StoredProduct {
  let features: string[] = [];
  let images: string[] = [];
  let sizes: { label: string; stock: number }[] = [];
  try { features = JSON.parse(row.features_json || "[]"); } catch {}
  try { images = JSON.parse(row.images_json || "[]"); } catch {}
  try { sizes = JSON.parse(row.sizes_json || "[]"); } catch {}
  const totalStock = Number(row.total_stock ?? sizes.reduce((s, sz) => s + Number(sz.stock || 0), 0));
  return {
    id: 10000 + Number(row.id),
    sellerId: Number(row.seller_id || 1),
    slug: String(row.slug),
    name: String(row.name),
    brand: String(row.brand || "CYYBRID"),
    category: String(row.category),
    subCategory: String(row.sub_category || "General"),
    description: String(row.description || ""),
    features,
    priceCents: Number(row.price_cents || 0),
    compareAtCents: row.compare_at_cents != null ? Number(row.compare_at_cents) : undefined,
    images,
    colorway: String(row.colorway || "Standard"),
    rating: Number(row.rating ?? 5.0),
    ratingCount: Number(row.rating_count ?? 1),
    isNew: Boolean(row.is_new),
    isFeatured: Boolean(row.is_featured),
    isTrending: Boolean(row.is_trending),
    badge: row.badge || undefined,
    gender: row.gender || "Unisex",
    sku: String(row.sku || ""),
    approvalStatus: (row.approval_status || "approved") as StoredProduct["approvalStatus"],
    sizes,
    totalStock,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
  } as StoredProduct;
}

async function loadAllProducts(): Promise<StoredProduct[]> {
  try {
    if (await ensureCatalogTable()) {
      const [rows]: any = await pool!.execute(
        `SELECT * FROM catalog_products ORDER BY id DESC`
      );
      const dbProducts = (rows || []).map(mapCatalogRow);
      return [...dbProducts, ...memoryProducts];
    }
  } catch (err) {
    console.error("Failed to read catalog_products:", (err as any)?.code || (err as any)?.message);
  }
  return memoryProducts;
}

// Products
app.get("/api/products", async (req: Request, res: Response) => {
  const { category, sellerId, search, sort, brand, minPrice, maxPrice } = req.query;

  const allProducts = await loadAllProducts();
  let results = allProducts.filter((p) => p.approvalStatus === "approved" || !p.approvalStatus);

  if (sellerId) {
    results = results.filter((p) => p.sellerId === Number(sellerId));
  }
  if (category && category !== "all") {
    results = results.filter((p) => p.category === category);
  }
  if (brand) {
    const brandsList = (brand as string).split(",");
    results = results.filter((p) => brandsList.includes(p.brand));
  }
  if (minPrice) {
    results = results.filter((p) => p.priceCents >= Number(minPrice));
  }
  if (maxPrice) {
    results = results.filter((p) => p.priceCents <= Number(maxPrice));
  }
  if (search) {
    const q = (search as string).toLowerCase().trim();
    results = results.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }

  // Attach seller info
  const enriched = results.map((p) => {
    const seller = memorySellers.find((s) => s.id === p.sellerId);
    return {
      ...p,
      sellerName: seller?.name,
      sellerStore: seller?.storeName,
      sellerSlug: seller?.storeSlug,
    };
  });

  // Sorting
  switch (sort) {
    case "price_asc":
      enriched.sort((a, b) => a.priceCents - b.priceCents);
      break;
    case "price_desc":
      enriched.sort((a, b) => b.priceCents - a.priceCents);
      break;
    case "rating":
      enriched.sort((a, b) => b.rating - a.rating);
      break;
    case "newest":
      enriched.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      break;
    default:
      enriched.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
      break;
  }

  res.json({ success: true, count: enriched.length, products: enriched });
});

// Single Product by Slug
app.get("/api/products/:slug", async (req: Request, res: Response) => {
  const { slug } = req.params;
  const allProducts = await loadAllProducts();
  const product = allProducts.find((p) => p.slug === slug);

  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }

  const seller = memorySellers.find((s) => s.id === product.sellerId);

  res.json({
    success: true,
    product: {
      ...product,
      sellerName: seller?.name,
      sellerStore: seller?.storeName,
      sellerSlug: seller?.storeSlug,
    },
  });
});

// ─── Orders, Checkout & Delivery Management ─────────────────────

// Order creation is intentionally disabled until verified payment and persistent storage exist.
app.post("/api/orders", (_req: Request, res: Response) => {
  return res.status(503).json({
    error: "Order placement is temporarily unavailable until payment verification and persistent database storage are implemented.",
  });
});

// Order Tracking by Tracking Code or Order Number
app.get("/api/orders/:code", (req: Request, res: Response) => {
  const code = String(req.params.code);
  const order = memoryOrders.find(
    (o) =>
      o.trackingCode.toLowerCase() === code.toLowerCase() ||
      o.orderNo.toLowerCase() === code.toLowerCase()
  );

  if (!order) {
    return res.status(404).json({ error: "Order reference or tracking number not found." });
  }

  res.json({ success: true, order });
});

// Update Delivery Management & Dispatch Details
app.patch("/api/orders/:id/delivery", requireAdminOrSeller, (req: Request, res: Response) => {
  const session = (req as any).userSession;
  const orderId = Number(req.params.id);
  const { status, courierName, courierPhone, courierVehicle, estimatedDelivery, trackingCode } = req.body;

  const order = memoryOrders.find((o) => o.id === orderId);
  if (!order) {
    return res.status(404).json({ error: "Order not found" });
  }

  if (session.role === "seller" && !order.items.some((i) => i.sellerId === session.sellerId)) {
    return res.status(403).json({ error: "Forbidden: You are not authorized for this order." });
  }

  if (status) order.status = status;
  if (courierName) order.courierName = courierName;
  if (courierPhone) order.courierPhone = courierPhone;
  if (courierVehicle) order.courierVehicle = courierVehicle;
  if (estimatedDelivery) order.estimatedDelivery = estimatedDelivery;
  if (trackingCode) order.trackingCode = trackingCode;
  order.updatedAt = new Date().toISOString();

  addAuditLog(
    session.name,
    session.role,
    "Delivery Updated",
    order.orderNo,
    `Order status updated to "${status}". Courier: ${courierName || order.courierName}`
  );

  res.json({ success: true, order });
});

// ─── Paystack Gateway ───────────────────────────────────────────

app.get("/api/paystack/config", (_req: Request, res: Response) => {
  res.json({
    success: true,
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || "",
    currency: "GHS",
  });
});

app.post("/api/paystack/initialize", async (req: Request, res: Response) => {
  return res.status(503).json({
    error: "Payment initialization is disabled until transaction verification and order persistence are implemented.",
  });
});

// ─── Seller & Admin Dashboard Operations ────────────────────────

// Seller/Admin Products
app.get("/api/seller/products", requireAdminOrSeller, async (req: Request, res: Response) => {
  const session = (req as any).userSession;
  const allProducts = await loadAllProducts();
  if (session.role === "admin") {
    const sId = req.query.sellerId ? Number(req.query.sellerId) : undefined;
    const prods = sId ? allProducts.filter((p) => p.sellerId === sId) : allProducts;
    return res.json({ success: true, products: prods });
  }
  const sellerProducts = allProducts.filter((p) => p.sellerId === session.sellerId);
  res.json({ success: true, products: sellerProducts });
});

// Save Product (persists to TiDB Cloud catalog_products when DATABASE_URL is configured)
app.post("/api/seller/products", requireAdminOrSeller, async (req: Request, res: Response) => {
  try {
    const session = (req as any).userSession;
    const {
      name,
      brand,
      category,
      subCategory,
      description,
      features,
      priceCents,
      compareAtCents,
      images,
      colorway,
      badge,
      gender,
      sku,
      sizes,
      isFeatured,
      isTrending,
    } = req.body;

    const cleanName = String(name || "").trim();
    const cleanCategory = String(category || "").trim();
    const numericPrice = Math.round(Number(priceCents || 0));
    const cleanImages = (Array.isArray(images) ? images : [images])
      .map((i: any) => String(i || "").trim())
      .filter(Boolean);
    const cleanSizes = Array.isArray(sizes)
      ? sizes
          .map((s: any) => ({ label: String(s.label || "").trim(), stock: Math.max(0, Number(s.stock || 0)) }))
          .filter((s) => s.label.length > 0)
      : [];

    if (!cleanName || !cleanCategory || numericPrice <= 0 || cleanImages.length === 0 || cleanSizes.length === 0) {
      return res.status(400).json({ error: "Please provide product name, category, price, image URL, and at least one size variant." });
    }

    const sellerId = session.role === "admin" && req.body.sellerId ? Number(req.body.sellerId) : (session.sellerId || 1);
    const seller = memorySellers.find((s) => s.id === sellerId);
    const slug = `${cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Date.now().toString(36)}`;
    const totalStock = cleanSizes.reduce((sum, s) => sum + s.stock, 0);
    const cleanFeatures = Array.isArray(features) ? features.map((f: any) => String(f)).filter(Boolean) : [];
    const cleanSku = String(sku || `SKU-${Date.now().toString(36).toUpperCase()}`).trim();
    const cleanBrand = String(brand || seller?.storeName || "CYYBRID").trim();
    const cleanSub = String(subCategory || "General").trim();
    const cleanDesc = String(description || `${cleanName} curated by ${cleanBrand}.`).trim();
    const cleanColor = String(colorway || "Standard").trim();
    const cleanBadge = String(badge || "NEW DROP").trim() || undefined;
    const cleanGender = String(gender || "Unisex").trim();
    const numericCompare = compareAtCents ? Math.round(Number(compareAtCents)) : undefined;

    if (await ensureCatalogTable()) {
      const [result]: any = await pool!.execute(
        `INSERT INTO catalog_products (
          seller_id, slug, name, brand, category, sub_category, description,
          features_json, price_cents, compare_at_cents, images_json, colorway,
          rating, rating_count, is_new, is_featured, is_trending, badge, gender,
          sku, approval_status, sizes_json, total_stock
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5.0, 1, 1, ?, ?, ?, ?, ?, 'approved', ?, ?)`,
        [
          sellerId,
          slug,
          cleanName,
          cleanBrand,
          cleanCategory,
          cleanSub,
          cleanDesc,
          JSON.stringify(cleanFeatures),
          numericPrice,
          numericCompare ?? null,
          JSON.stringify(cleanImages),
          cleanColor,
          isFeatured ? 1 : 0,
          isTrending ? 1 : 0,
          cleanBadge ?? null,
          cleanGender,
          cleanSku,
          JSON.stringify(cleanSizes),
          totalStock,
        ]
      );
      const [rows]: any = await pool!.execute(`SELECT * FROM catalog_products WHERE id = ? LIMIT 1`, [result.insertId]);
      const created = mapCatalogRow(rows[0]);
      addAuditLog(session.name, session.role, "Product Added", created.name, `Saved to database (${created.category})`);
      return res.status(201).json({ success: true, product: created });
    }

    const newProduct: StoredProduct = {
      id: memoryProducts.length + 1,
      sellerId,
      slug,
      name: cleanName,
      brand: cleanBrand,
      category: cleanCategory as StoredProduct["category"],
      subCategory: cleanSub,
      description: cleanDesc,
      features: cleanFeatures,
      priceCents: numericPrice,
      compareAtCents: numericCompare,
      images: cleanImages,
      colorway: cleanColor,
      rating: 5.0,
      ratingCount: 1,
      isNew: true,
      isFeatured: Boolean(isFeatured),
      isTrending: Boolean(isTrending),
      badge: cleanBadge,
      gender: cleanGender,
      sku: cleanSku,
      approvalStatus: "approved",
      sizes: cleanSizes,
      totalStock,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    memoryProducts.unshift(newProduct);
    addAuditLog(session.name, session.role, "Product Added", newProduct.name, `Published to ${seller?.storeName || "Marketplace"}`);
    res.status(201).json({ success: true, product: newProduct });
  } catch (err: any) {
    console.error("Add product failed:", err?.code || err?.message);
    res.status(500).json({ error: err?.message || "Failed to save product." });
  }
});

// Update Product
app.put("/api/seller/products/:id", requireAdminOrSeller, async (req: Request, res: Response) => {
  try {
    const session = (req as any).userSession;
    const rawId = Number(req.params.id);
    const {
      name,
      brand,
      category,
      subCategory,
      description,
      priceCents,
      compareAtCents,
      images,
      colorway,
      badge,
      gender,
      sku,
      sizes,
      isFeatured,
      isTrending,
    } = req.body;

    const cleanSizes = Array.isArray(sizes)
      ? sizes.map((s: any) => ({ label: String(s.label || "").trim(), stock: Math.max(0, Number(s.stock || 0)) })).filter((s) => s.label)
      : [];
    const totalStock = cleanSizes.reduce((sum, s) => sum + s.stock, 0);
    const cleanImages = (Array.isArray(images) ? images : [images]).map((i: any) => String(i || "").trim()).filter(Boolean);

    if (rawId >= 10000 && (await ensureCatalogTable())) {
      const dbId = rawId - 10000;
      const [existingRows]: any = await pool!.execute(`SELECT * FROM catalog_products WHERE id = ? LIMIT 1`, [dbId]);
      if (!existingRows || existingRows.length === 0) {
        return res.status(404).json({ error: "Product not found." });
      }
      const existing = existingRows[0];
      if (session.role === "seller" && Number(existing.seller_id) !== Number(session.sellerId)) {
        return res.status(403).json({ error: "Forbidden: Cannot edit another seller's product." });
      }
      await pool!.execute(
        `UPDATE catalog_products
         SET name = ?, brand = ?, category = ?, sub_category = ?, description = ?,
             price_cents = ?, compare_at_cents = ?, images_json = ?, colorway = ?,
             badge = ?, gender = ?, sku = ?, sizes_json = ?, total_stock = ?,
             is_featured = ?, is_trending = ?
         WHERE id = ?`,
        [
          String(name || existing.name).trim(),
          String(brand || existing.brand).trim(),
          String(category || existing.category).trim(),
          String(subCategory || existing.sub_category).trim(),
          String(description ?? existing.description).trim(),
          Math.round(Number(priceCents || existing.price_cents)),
          compareAtCents ? Math.round(Number(compareAtCents)) : null,
          JSON.stringify(cleanImages.length > 0 ? cleanImages : JSON.parse(existing.images_json || "[]")),
          String(colorway || existing.colorway).trim(),
          badge ? String(badge).trim() : null,
          String(gender || existing.gender).trim(),
          String(sku || existing.sku).trim(),
          JSON.stringify(cleanSizes.length > 0 ? cleanSizes : JSON.parse(existing.sizes_json || "[]")),
          cleanSizes.length > 0 ? totalStock : Number(existing.total_stock || 0),
          typeof isFeatured === "boolean" ? (isFeatured ? 1 : 0) : existing.is_featured,
          typeof isTrending === "boolean" ? (isTrending ? 1 : 0) : existing.is_trending,
          dbId,
        ]
      );
      const [rows]: any = await pool!.execute(`SELECT * FROM catalog_products WHERE id = ? LIMIT 1`, [dbId]);
      const updated = mapCatalogRow(rows[0]);
      addAuditLog(session.name, session.role, "Product Updated", updated.name, "Updated product details in database.");
      return res.json({ success: true, product: updated });
    }

    const mem = memoryProducts.find((p) => p.id === rawId);
    if (!mem) return res.status(404).json({ error: "Product not found." });
    if (session.role === "seller" && mem.sellerId !== session.sellerId) {
      return res.status(403).json({ error: "Forbidden: Cannot edit another seller's product." });
    }
    if (name) mem.name = String(name).trim();
    if (brand) mem.brand = String(brand).trim();
    if (category) mem.category = category;
    if (subCategory) mem.subCategory = String(subCategory).trim();
    if (description !== undefined) mem.description = String(description).trim();
    if (priceCents) mem.priceCents = Math.round(Number(priceCents));
    mem.compareAtCents = compareAtCents ? Math.round(Number(compareAtCents)) : undefined;
    if (cleanImages.length > 0) mem.images = cleanImages;
    if (colorway) mem.colorway = String(colorway).trim();
    if (badge !== undefined) mem.badge = badge ? String(badge).trim() : undefined;
    if (gender) mem.gender = String(gender).trim();
    if (sku) mem.sku = String(sku).trim();
    if (cleanSizes.length > 0) {
      mem.sizes = cleanSizes;
      syncProductTotalStock(mem);
    }
    mem.updatedAt = new Date().toISOString();
    res.json({ success: true, product: mem });
  } catch (err: any) {
    console.error("Update product failed:", err?.code || err?.message);
    res.status(500).json({ error: err?.message || "Failed to update product." });
  }
});

// Delete Product
app.delete("/api/seller/products/:id", requireAdminOrSeller, async (req: Request, res: Response) => {
  try {
    const session = (req as any).userSession;
    const rawId = Number(req.params.id);

    if (rawId >= 10000 && (await ensureCatalogTable())) {
      const dbId = rawId - 10000;
      const [existingRows]: any = await pool!.execute(`SELECT id, name, seller_id FROM catalog_products WHERE id = ? LIMIT 1`, [dbId]);
      if (!existingRows || existingRows.length === 0) {
        return res.status(404).json({ error: "Product not found." });
      }
      if (session.role === "seller" && Number(existingRows[0].seller_id) !== Number(session.sellerId)) {
        return res.status(403).json({ error: "Forbidden: Cannot delete another seller's product." });
      }
      await pool!.execute(`DELETE FROM catalog_products WHERE id = ?`, [dbId]);
      addAuditLog(session.name, session.role, "Product Deleted", String(existingRows[0].name), "Removed product from database.");
      return res.json({ success: true, deletedId: rawId });
    }

    const idx = memoryProducts.findIndex((p) => p.id === rawId);
    if (idx === -1) return res.status(404).json({ error: "Product not found." });
    if (session.role === "seller" && memoryProducts[idx].sellerId !== session.sellerId) {
      return res.status(403).json({ error: "Forbidden: Cannot delete another seller's product." });
    }
    const [removed] = memoryProducts.splice(idx, 1);
    addAuditLog(session.name, session.role, "Product Deleted", removed.name, "Removed product from catalog.");
    res.json({ success: true, deletedId: rawId });
  } catch (err: any) {
    console.error("Delete product failed:", err?.code || err?.message);
    res.status(500).json({ error: err?.message || "Failed to delete product." });
  }
});

// Restock
app.post("/api/seller/restock", requireAdminOrSeller, async (req: Request, res: Response) => {
  const session = (req as any).userSession;
  const { productId, sizeLabel, addStock, reason = "Manual Restock" } = req.body;
  const numericId = Number(productId);

  if (numericId >= 10000 && (await ensureCatalogTable())) {
    const dbId = numericId - 10000;
    const [rows]: any = await pool!.execute(`SELECT * FROM catalog_products WHERE id = ? LIMIT 1`, [dbId]);
    if (!rows || rows.length === 0) return res.status(404).json({ error: "Product not found" });
    const prod = mapCatalogRow(rows[0]);
    if (session.role === "seller" && prod.sellerId !== session.sellerId) {
      return res.status(403).json({ error: "Forbidden: Cannot restock another seller's inventory." });
    }
    const sizeObj = prod.sizes.find((s) => s.label.toLowerCase() === String(sizeLabel).toLowerCase());
    if (!sizeObj) return res.status(404).json({ error: `Size variant "${sizeLabel}" not found` });
    const prev = sizeObj.stock;
    sizeObj.stock = Math.max(0, sizeObj.stock + Number(addStock));
    syncProductTotalStock(prod);
    await pool!.execute(
      `UPDATE catalog_products SET sizes_json = ?, total_stock = ? WHERE id = ?`,
      [JSON.stringify(prod.sizes), prod.totalStock, dbId]
    );
    const log: InventoryLog = {
      id: memoryLogs.length + 1,
      productId: prod.id,
      sellerId: prod.sellerId,
      productName: prod.name,
      sizeLabel: sizeObj.label,
      changeQty: Number(addStock),
      previousStock: prev,
      newStock: sizeObj.stock,
      reason,
      adminUser: session.name,
      createdAt: new Date().toISOString(),
    };
    memoryLogs.unshift(log);
    return res.json({ success: true, product: prod, log });
  }

  const prod = memoryProducts.find((p) => p.id === numericId);
  if (!prod) return res.status(404).json({ error: "Product not found" });

  if (session.role === "seller" && prod.sellerId !== session.sellerId) {
    return res.status(403).json({ error: "Forbidden: Cannot restock another seller's inventory." });
  }

  const sizeObj = prod.sizes.find((s) => s.label.toLowerCase() === String(sizeLabel).toLowerCase());
  if (!sizeObj) return res.status(404).json({ error: `Size variant "${sizeLabel}" not found` });

  const prev = sizeObj.stock;
  sizeObj.stock = Math.max(0, sizeObj.stock + Number(addStock));
  syncProductTotalStock(prod);

  const log: InventoryLog = {
    id: memoryLogs.length + 1,
    productId: prod.id,
    sellerId: prod.sellerId,
    productName: prod.name,
    sizeLabel: sizeObj.label,
    changeQty: Number(addStock),
    previousStock: prev,
    newStock: sizeObj.stock,
    reason,
    adminUser: session.name,
    createdAt: new Date().toISOString(),
  };
  memoryLogs.unshift(log);

  res.json({ success: true, product: prod, log });
});

// Seller Orders
app.get("/api/seller/orders", requireAdminOrSeller, (req: Request, res: Response) => {
  const session = (req as any).userSession;
  if (session.role === "admin") {
    return res.json({ success: true, orders: memoryOrders });
  }
  const filtered = memoryOrders.filter((o) => o.items.some((i) => i.sellerId === session.sellerId));
  res.json({ success: true, orders: filtered });
});

// Seller Analytics
app.get("/api/seller/analytics", requireAdminOrSeller, (req: Request, res: Response) => {
  const session = (req as any).userSession;
  const sellerId = session.role === "admin" && req.query.sellerId ? Number(req.query.sellerId) : (session.sellerId || 1);

  const seller = memorySellers.find((s) => s.id === sellerId);
  const sellerProds = memoryProducts.filter((p) => p.sellerId === sellerId);
  const sellerOrders = memoryOrders.filter((o) => o.items.some((i) => i.sellerId === sellerId));

  let totalGmvCents = 0;
  let totalNetShareCents = 0;
  let totalItemsSold = 0;

  sellerOrders.forEach((o) => {
    o.items
      .filter((i) => i.sellerId === sellerId)
      .forEach((i) => {
        totalGmvCents += i.unitPriceCents * i.qty;
        totalNetShareCents += i.sellerShareCents;
        totalItemsSold += i.qty;
      });
  });

  const lowStockItems = sellerProds
    .map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      sku: p.sku,
      totalStock: p.totalStock,
      lowVariants: p.sizes.filter((s) => s.stock <= 5),
    }))
    .filter((p) => p.lowVariants.length > 0);

  const payouts = memoryPayouts.filter((p) => p.sellerId === sellerId);

  res.json({
    success: true,
    analytics: {
      sellerId,
      sellerName: seller?.name,
      storeName: seller?.storeName,
      categorySpecialty: seller?.categorySpecialty,
      paystackSubaccount: seller?.paystackSubaccount,
      commissionRate: seller?.commissionRate ?? 0.05,
      balanceCents: seller?.balanceCents || 0,
      totalPaidCents: seller?.totalPaidCents || 0,
      totalGmvCents,
      totalNetShareCents,
      totalOrders: sellerOrders.length,
      totalProducts: sellerProds.length,
      totalItemsSold,
      lowStockCount: lowStockItems.length,
      lowStockItems,
      recentPayouts: payouts,
    },
  });
});

// Super Admin Overview (reads live TiDB Cloud sellers & catalog_products)
app.get("/api/admin/overview", requireAdmin, async (_req: Request, res: Response) => {
  const allProducts = await loadAllProducts();
  let dbSellers: StoredSeller[] = [];
  if (pool) {
    try {
      const [sRows]: any = await pool.execute(`SELECT * FROM sellers ORDER BY id ASC`);
      dbSellers = (sRows || []).map((s: any) => ({
        id: Number(s.id),
        memberNumber: Number(s.member_number || s.id),
        name: String(s.name || "Seller"),
        email: String(s.email || ""),
        phone: String(s.phone || ""),
        storeName: String(s.store_name || "Store"),
        storeSlug: String(s.store_slug || `store-${s.id}`),
        categorySpecialty: String(s.category_specialty || "General"),
        memberRole: String(s.member_role || "Seller"),
        paystackSubaccount: String(s.paystack_subaccount || ""),
        commissionRate: Number(s.commission_rate ?? 0.05),
        payoutBank: String(s.payout_bank || "MTN Mobile Money"),
        payoutAccount: String(s.payout_account || ""),
        balanceCents: Number(s.balance_cents || 0),
        totalPaidCents: Number(s.total_paid_cents || 0),
        status: (s.status || "active") as StoredSeller["status"],
        avatar: String(s.avatar || ""),
        bio: String(s.bio || ""),
        createdAt: s.created_at ? new Date(s.created_at).toISOString() : new Date().toISOString(),
        updatedAt: s.updated_at ? new Date(s.updated_at).toISOString() : new Date().toISOString(),
      }));
    } catch (err) {
      console.error("Failed to load sellers for overview:", (err as any)?.code || (err as any)?.message);
    }
  }
  const activeSellers = dbSellers.length > 0 ? dbSellers : memorySellers;

  let totalGmvCents = 0;
  let totalPlatformRevenueCents = 0;
  let totalItemsSold = 0;

  memoryOrders.forEach((o) => {
    totalGmvCents += o.totalCents;
    o.items.forEach((i) => {
      totalPlatformRevenueCents += i.platformShareCents;
      totalItemsSold += i.qty;
    });
  });

  const sellerStats = activeSellers.map((s) => {
    const sProds = allProducts.filter((p) => p.sellerId === s.id);
    const sOrders = memoryOrders.filter((o) => o.items.some((i) => i.sellerId === s.id));
    let sGmv = 0;
    sOrders.forEach((o) => {
      o.items
        .filter((i) => i.sellerId === s.id)
        .forEach((i) => {
          sGmv += i.unitPriceCents * i.qty;
        });
    });

    return {
      id: s.id,
      memberNumber: s.memberNumber,
      name: s.name,
      storeName: s.storeName,
      categorySpecialty: s.categorySpecialty,
      memberRole: s.memberRole,
      paystackSubaccount: s.paystackSubaccount,
      balanceCents: s.balanceCents,
      totalPaidCents: s.totalPaidCents,
      totalSalesGmvCents: sGmv,
      productCount: sProds.length,
      orderCount: sOrders.length,
      status: s.status,
    };
  });

  res.json({
    success: true,
    overview: {
      totalGmvCents,
      totalPlatformRevenueCents,
      totalOrdersCount: memoryOrders.length,
      totalProductsCount: allProducts.length,
      totalSellersCount: activeSellers.length,
      totalItemsSold,
      sellerStats,
    },
  });
});

// Trigger Seller Payout
app.post("/api/admin/sellers/:id/payout", requireAdmin, (req: Request, res: Response) => {
  const sellerId = Number(req.params.id);
  const { amountCents, note } = req.body;

  const seller = memorySellers.find((s) => s.id === sellerId);
  if (!seller) return res.status(404).json({ error: "Seller not found" });

  const payoutAmount = amountCents ? Number(amountCents) : seller.balanceCents;
  if (payoutAmount <= 0) return res.status(400).json({ error: "No available balance to disburse" });

  seller.balanceCents = Math.max(0, seller.balanceCents - payoutAmount);
  seller.totalPaidCents += payoutAmount;
  seller.updatedAt = new Date().toISOString();

  const ref = `PAYOUT-${seller.storeSlug.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
  const payout: SellerPayout = {
    id: memoryPayouts.length + 1,
    sellerId: seller.id,
    sellerName: seller.name,
    storeName: seller.storeName,
    amountCents: payoutAmount,
    reference: ref,
    status: "completed",
    payoutMethod: `Paystack Split Transfer (${seller.payoutBank})`,
    note: note || `Dispatched to ${seller.payoutAccount}`,
    createdAt: new Date().toISOString(),
  };
  memoryPayouts.unshift(payout);

  addAuditLog(
    "Super Admin",
    "admin",
    "Seller Payout Dispatched",
    seller.storeName,
    `Settled GH₵ ${(payoutAmount / 100).toFixed(2)} to ${seller.payoutAccount} (${seller.payoutBank}). Ref: ${ref}`
  );

  res.json({ success: true, message: `Dispatched GH₵ ${(payoutAmount / 100).toFixed(2)} to ${seller.name}`, payout });
});

// ─── Super Admin Team & Sellers Management ─────────────────────

// Get all team members & sellers (reads live TiDB Cloud sellers table)
app.get("/api/admin/team", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const allProducts = await loadAllProducts();
    if (pool) {
      const [sRows]: any = await pool.execute(`SELECT * FROM sellers ORDER BY id ASC`);
      const teamList = (sRows || []).map((s: any) => {
        const sid = Number(s.id);
        const productCount = allProducts.filter((p) => p.sellerId === sid).length;
        const orderCount = memoryOrders.filter((o) => o.items.some((i) => i.sellerId === sid)).length;
        return {
          id: sid,
          memberNumber: Number(s.member_number || sid),
          username: String(s.name || "seller").toLowerCase().replace(/\s+/g, "."),
          name: String(s.name || "Seller"),
          email: String(s.email || ""),
          phone: String(s.phone || ""),
          storeName: String(s.store_name || "Store"),
          storeSlug: String(s.store_slug || `store-${sid}`),
          categorySpecialty: String(s.category_specialty || "General"),
          memberRole: String(s.member_role || "Seller"),
          paystackSubaccount: String(s.paystack_subaccount || ""),
          commissionRate: Number(s.commission_rate ?? 0.05),
          payoutBank: String(s.payout_bank || "MTN Mobile Money"),
          payoutAccount: String(s.payout_account || ""),
          balanceCents: Number(s.balance_cents || 0),
          totalPaidCents: Number(s.total_paid_cents || 0),
          status: String(s.status || "active"),
          avatar: String(s.avatar || ""),
          bio: String(s.bio || ""),
          userRole: "seller",
          hasActiveLogin: true,
          productCount,
          orderCount,
        };
      });
      return res.json({ success: true, team: teamList });
    }

    const teamList = memorySellers.map((seller) => {
      const userAccount = memoryUsers.find((u) => u.sellerId === seller.id || (u.email.toLowerCase() === seller.email.toLowerCase() && u.role === "seller"));
      const productCount = allProducts.filter((p) => p.sellerId === seller.id).length;
      const orderCount = memoryOrders.filter((o) => o.items.some((i) => i.sellerId === seller.id)).length;

      return {
        ...seller,
        userId: userAccount?.id,
        userRole: userAccount?.role || "seller",
        hasActiveLogin: !!userAccount,
        productCount,
        orderCount,
      };
    });

    res.json({ success: true, team: teamList });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to load team members" });
  }
});

// Add new team member / seller (provisions seller profile + login credentials with username as initial password)
app.post("/api/admin/team", requireAdmin, (req: Request, res: Response) => {
  try {
    const session = (req as any).userSession;
    const {
      name,
      username,
      email,
      phone,
      storeName,
      categorySpecialty = "General Catalog",
      memberRole = "Marketplace Specialist",
      commissionRate = 0.05,
      payoutBank = "MTN Mobile Money",
      payoutAccount = "",
      bio = "",
      address = "Accra",
      city = "Accra",
      region = "Greater Accra",
    } = req.body;

    if (!name || (!username && !email)) {
      return res.status(400).json({ error: "Full Name and Username are required to add a team member." });
    }

    const cleanUsername = String(username || email.split("@")[0]).trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
    const cleanEmail = email ? String(email).trim().toLowerCase() : `${cleanUsername}@cyybrid.internal`;
    const temporaryPassword = crypto.randomBytes(24).toString("base64url");

    // Check if user or username already exists
    const existingUser = memoryUsers.find(
      (u) =>
        u.email.toLowerCase() === cleanEmail ||
        (u.username && u.username.toLowerCase() === cleanUsername)
    );
    if (existingUser) {
      return res.status(409).json({ error: `Username "${cleanUsername}" is already in use by another team member.` });
    }

    const sellerId = memorySellers.length > 0 ? Math.max(...memorySellers.map((s) => s.id)) + 1 : 1;
    const storeSlug = (storeName || name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

    const newSeller: StoredSeller = {
      id: sellerId,
      memberNumber: memorySellers.length + 1,
      username: cleanUsername,
      name: name.trim(),
      email: cleanEmail,
      phone: phone?.trim() || "+233 24 000 0000",
      storeName: storeName?.trim() || `${name.trim()}'s Boutique`,
      storeSlug,
      categorySpecialty,
      memberRole,
      paystackSubaccount: `ACCT_CYYBRID_${sellerId}_${Math.random().toString(36).substring(2, 6)}`,
      commissionRate: Number(commissionRate) || 0.05,
      payoutBank: payoutBank || "MTN Mobile Money",
      payoutAccount: payoutAccount || phone || "0240000000",
      balanceCents: 0,
      totalPaidCents: 0,
      status: "active",
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0f172a&color=f8fafc&bold=true`,
      bio: bio || `Verified Cyybrid Technology team member managing ${categorySpecialty}.`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    memorySellers.push(newSeller);

    const newUser: StoredUser = {
      id: memoryUsers.length > 0 ? Math.max(...memoryUsers.map((u) => u.id)) + 1 : 1,
      username: cleanUsername,
      name: name.trim(),
      email: cleanEmail,
      phone: phone?.trim() || "+233 24 000 0000",
      passwordHash: hashPassword(temporaryPassword),
      role: "seller",
      sellerId,
      mustSetPassword: true,
      address,
      city,
      region,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    memoryUsers.push(newUser);

    addAuditLog(
      session.name,
      "admin",
      "Team Member Added",
      newSeller.storeName,
      `Super Admin added ${name} (Username: ${cleanUsername}) as ${memberRole}. First-time security setup required.`
    );

    res.status(201).json({
      success: true,
      message: `Team member ${name} created. Share the one-time password securely; it will not be shown again.`,
      temporaryPassword,
      seller: newSeller,
      user: {
        id: newUser.id,
        username: newUser.username,
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        role: newUser.role,
        sellerId: newUser.sellerId,
        mustSetPassword: true,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to add team member" });
  }
});

// Update team member / seller
app.put("/api/admin/team/:id", requireAdmin, (req: Request, res: Response) => {
  try {
    const session = (req as any).userSession;
    const sellerId = Number(req.params.id);
    const seller = memorySellers.find((s) => s.id === sellerId);

    if (!seller) {
      return res.status(404).json({ error: "Team member / seller not found" });
    }

    const {
      name,
      phone,
      storeName,
      categorySpecialty,
      memberRole,
      commissionRate,
      payoutBank,
      payoutAccount,
      status,
      password,
      bio,
    } = req.body;

    if (name) seller.name = name.trim();
    if (phone) seller.phone = phone.trim();
    if (storeName) seller.storeName = storeName.trim();
    if (categorySpecialty) seller.categorySpecialty = categorySpecialty;
    if (memberRole) seller.memberRole = memberRole;
    if (commissionRate !== undefined) seller.commissionRate = Number(commissionRate);
    if (payoutBank) seller.payoutBank = payoutBank;
    if (payoutAccount) seller.payoutAccount = payoutAccount;
    if (status) seller.status = status;
    if (bio !== undefined) seller.bio = bio;
    seller.updatedAt = new Date().toISOString();

    // Sync with corresponding user account
    const userAccount = memoryUsers.find((u) => u.sellerId === sellerId);
    if (userAccount) {
      if (name) userAccount.name = name.trim();
      if (phone) userAccount.phone = phone.trim();
      if (typeof password === "string" && password.length >= 12) {
        userAccount.passwordHash = hashPassword(password);
        userAccount.mustSetPassword = true;
      }
      userAccount.updatedAt = new Date().toISOString();
    }

    addAuditLog(
      session.name,
      "admin",
      "Team Member Updated",
      seller.storeName,
      `Updated profile and settings for ${seller.name}.`
    );

    res.json({ success: true, message: `Team member ${seller.name} updated.`, seller });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to update team member" });
  }
});

// Delete team member / seller
app.delete("/api/admin/team/:id", requireAdmin, (req: Request, res: Response) => {
  try {
    const session = (req as any).userSession;
    const sellerId = Number(req.params.id);
    const idx = memorySellers.findIndex((s) => s.id === sellerId);

    if (idx === -1) {
      return res.status(404).json({ error: "Team member / seller not found" });
    }

    const removed = memorySellers.splice(idx, 1)[0];

    // Remove user account
    memoryUsers = memoryUsers.filter((u) => u.sellerId !== sellerId);

    addAuditLog(
      session.name,
      "admin",
      "Team Member Deleted",
      removed.storeName,
      `Super Admin removed ${removed.name} from the team.`
    );

    res.json({ success: true, message: `Team member ${removed.name} removed successfully.` });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to delete team member" });
  }
});

// Audit Logs
app.get("/api/admin/audit-logs", requireAdmin, (_req: Request, res: Response) => {
  res.json({ success: true, logs: memoryAuditLogs });
});

// Inventory Logs
app.get("/api/admin/inventory-logs", requireAdminOrSeller, (req: Request, res: Response) => {
  const session = (req as any).userSession;
  if (session.role === "admin") {
    return res.json({ success: true, logs: memoryLogs });
  }
  const sellerLogs = memoryLogs.filter((l) => l.sellerId === session.sellerId);
  res.json({ success: true, logs: sellerLogs });
});

// Boot server when running in standalone Node.js environment
if (process.env.VERCEL !== "1" && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
  app.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(` 🚀 CYYBRID MULTI-SELLER MARKETPLACE ONLINE [PORT ${PORT}]`);
    console.log(` 🔐 Unified Authentication (Admin / Seller / Customer)`);
    console.log(` 📦 Structured Delivery Dispatch Management Ready`);
    console.log(`======================================================\n`);
  });
}

export { app };
export default app;
