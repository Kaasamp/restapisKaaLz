import { isIP } from "node:net";

// ==========================================
// IP RECORD
// ==========================================

export interface IpRecord {
  count: number;
  windowStart: number;
  strikes: number;
  banned: boolean;
  bannedAt: string | null;
}

// ==========================================
// GLOBAL STORE
// ==========================================

const globalForStore = globalThis as typeof globalThis & {
  __ipStore?: Map<string, IpRecord>;
  __ipWhitelist?: Set<string>;
};

export const ipStore =
  globalForStore.__ipStore ??
  new Map<string, IpRecord>();

export const ipWhitelist =
  globalForStore.__ipWhitelist ??
  new Set<string>([
    "127.0.0.1",
    "::1",
  ]);

globalForStore.__ipStore = ipStore;
globalForStore.__ipWhitelist = ipWhitelist;

// ==========================================
// IP NORMALIZATION
// ==========================================

function normalizeIp(raw: string): string | null {
  const cleaned = raw.trim().replace(/^"+|"+$/g, "");

  if (!cleaned) {
    return null;
  }

  // IPv4-mapped IPv6 (contoh: ::ffff:192.168.1.1)
  const normalized = cleaned.toLowerCase().startsWith("::ffff:")
    ? cleaned.slice(7)
    : cleaned;

  if (isIP(normalized) === 0) {
    return null;
  }

  return normalized.toLowerCase();
}

// ==========================================
// TRUSTED PROXY HEADER
// ==========================================

const ALLOWED_IP_HEADERS = [
  "cf-connecting-ip",
  "x-vercel-forwarded-for",
  "x-real-ip",
  "x-forwarded-for",
  "fastly-client-ip",
] as const;

type TrustedIpHeader = (typeof ALLOWED_IP_HEADERS)[number];

function getTrustedHeader(): TrustedIpHeader | null {
  const configured = process.env.KAALZ_TRUSTED_IP_HEADER
    ?.trim()
    .toLowerCase();

  if (!configured) {
    return null;
  }

  if (ALLOWED_IP_HEADERS.includes(configured as TrustedIpHeader)) {
    return configured as TrustedIpHeader;
  }

  return null;
}

function extractIpFromHeader(headers: Headers, headerName: string): string | null {
  const value = headers.get(headerName);
  if (!value) {
    return null;
  }

  const firstIp = value.split(",")[0]?.trim();
  if (!firstIp) {
    return null;
  }

  return normalizeIp(firstIp);
}

// ==========================================
// GET CLIENT IP
// ==========================================

export function getClientIp(headers: Headers): string {
  // 1. Prioritaskan header dari environment variable (jika diset)
  const trustedHeader = getTrustedHeader();
  if (trustedHeader) {
    const ip = extractIpFromHeader(headers, trustedHeader);
    if (ip) {
      return ip;
    }
  }

  // 2. Fallback otomatis ke semua header proxy standar
  for (const header of ALLOWED_IP_HEADERS) {
    const ip = extractIpFromHeader(headers, header);
    if (ip) {
      return ip;
    }
  }

  // 3. Fallback untuk local development
  if (process.env.NODE_ENV === "development") {
    return "127.0.0.1";
  }

  return "unknown";
}