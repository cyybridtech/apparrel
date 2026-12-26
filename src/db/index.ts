import fs from "fs";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { URL } from "url";

const databaseUrl = process.env.DATABASE_URL;
const sslCaEnv = process.env.DATABASE_SSL_CA;

export const isDbConfigured = Boolean(databaseUrl);

const loadSslCa = (): string | undefined => {
  if (!sslCaEnv) return undefined;

  const trimmed = sslCaEnv.trim();
  if (!trimmed) return undefined;

  const looksLikePath =
    !trimmed.includes("BEGIN CERTIFICATE") &&
    (trimmed.startsWith(".") || trimmed.includes("/") || trimmed.endsWith(".pem"));
  if (looksLikePath && fs.existsSync(trimmed)) {
    return fs.readFileSync(trimmed, "utf8");
  }

  // Handle escaped newlines pasted into single-line Vercel env vars
  const unescaped = trimmed.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n");
  if (unescaped.includes("BEGIN CERTIFICATE")) {
    return unescaped;
  }

  // Handle optional base64-encoded PEM certificate
  try {
    const decoded = Buffer.from(trimmed, "base64").toString("utf8");
    if (decoded.includes("BEGIN CERTIFICATE")) {
      return decoded;
    }
  } catch {}

  return unescaped;
};

const getPoolConfig = (): mysql.PoolOptions => {
  if (!databaseUrl) {
    return { host: "127.0.0.1", user: "root", database: "footwear" };
  }

  try {
    // Strip ?ssl=true or &ssl=true boolean params that cause mysql2 to throw "SSL profile must be an object"
    const sanitizedUrlStr = databaseUrl.replace(/([?&])ssl=(true|false|1|0)/gi, "$1_ssl_flag=$2");
    const url = new URL(sanitizedUrlStr);
    const sslCa = loadSslCa();
    const rejectUnauthorized = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false";

    const poolConfig: mysql.PoolOptions = {
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname?.slice(1) ?? undefined,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 20000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    };

    poolConfig.ssl = {
      minVersion: "TLSv1.2",
      rejectUnauthorized,
      // SNI hostname is required by TiDB Cloud Serverless TLS gateways
      servername: url.hostname,
      ...(sslCa ? { ca: sslCa } : {}),
    } as mysql.SslOptions;

    return poolConfig;
  } catch (err) {
    console.error("Failed to parse DATABASE_URL; refusing insecure fallback.");
    throw err;
  }
};

const globalForDb = globalThis as typeof globalThis & {
  __kicksGhanaMysqlPool?: mysql.Pool;
};

export const pool: mysql.Pool | null = databaseUrl
  ? globalForDb.__kicksGhanaMysqlPool ?? mysql.createPool(getPoolConfig())
  : null;

if (pool && process.env.NODE_ENV !== "production") {
  globalForDb.__kicksGhanaMysqlPool = pool;
}

export const db = pool ? drizzle(pool) : null;
