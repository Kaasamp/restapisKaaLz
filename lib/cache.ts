// lib/cache.ts
interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry>();

// Daftar IP whitelist dinamis di memori (digabung dengan .env.local)
const dynamicWhitelist = new Set<string>();

// Log request sederhana (simpan 50 terakhir)
export interface RequestLog {
  time: string;
  ip: string;
  endpoint: string;
  status: number;
  ms: number;
}
const requestLogs: RequestLog[] = [];

export function getCache<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.data as T;
}

export function setCache(key: string, data: unknown, ttlSeconds = 180) {
  memoryCache.set(key, {
    data,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export function getWhitelist(): string[] {
  const envList = (process.env.WHITELIST_IPS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return Array.from(new Set([...envList, ...dynamicWhitelist]));
}

export function isIpWhitelisted(ip: string): boolean {
  if (!ip) return false;
  return getWhitelist().includes(ip);
}

export function addWhitelistIp(ip: string) {
  const clean = ip.trim();
  if (clean) dynamicWhitelist.add(clean);
}

export function removeWhitelistIp(ip: string) {
  dynamicWhitelist.delete(ip.trim());
}

export function addRequestLog(log: RequestLog) {
  requestLogs.unshift(log);
  if (requestLogs.length > 50) requestLogs.pop();
}

export function getRequestLogs(): RequestLog[] {
  return requestLogs;
}