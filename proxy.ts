import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import {
  getClientIp,
  ipStore,
  ipWhitelist,
} from "@/lib/rateLimitStore";

const LIMIT = 60;
const WINDOW_MS = 60 * 1000;
const MAX_STRIKES = 3;

const EXCLUDED_PATHS = [
  "/api/status",
  "/api/health",
  "/api/admin",
];

function isExcludedPath(pathname: string): boolean {
  return EXCLUDED_PATHS.some(
    (path) =>
      pathname === path ||
      pathname.startsWith(`${path}/`)
  );
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  extraHeaders?: Record<string, string>
) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      ...extraHeaders,
    },
  });
}

function blockedResponse(
  strikes: number,
  bannedAt: string | null
) {
  return jsonResponse(
    {
      status: "banned",
      message:
        "IP kamu diblokir karena aktivitas request berlebihan. Hubungi administrator untuk pemeriksaan.",
      strikes: `${strikes}/${MAX_STRIKES}`,
      bannedAt,
    },
    403
  );
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (!pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  if (isExcludedPath(pathname)) {
    return NextResponse.next();
  }

  // Fallback: coba ambil dari header jika getClientIp gagal
  const ip =
    getClientIp(req.headers) ||
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";

  // JANGAN blokir 503 kalau IP tidak terbaca — loloskan agar publik tidak error
  if (!ip || ip === "unknown") {
    const response = NextResponse.next();
    response.headers.set("X-RateLimit-Bypass", "NO_IP");
    return response;
  }

  if (ipWhitelist.has(ip)) {
    const response = NextResponse.next();
    response.headers.set("X-RateLimit-Bypass", "WHITELIST");
    return response;
  }

  const now = Date.now();
  let record = ipStore.get(ip);

  if (!record) {
    record = {
      count: 0,
      windowStart: now,
      strikes: 0,
      banned: false,
      bannedAt: null,
    };
    ipStore.set(ip, record);
  }

  if (record.banned) {
    return blockedResponse(record.strikes, record.bannedAt);
  }

  if (now - record.windowStart >= WINDOW_MS) {
    record.count = 0;
    record.windowStart = now;
  }

  record.count++;

  if (record.count > LIMIT) {
    if (record.count === LIMIT + 1) {
      record.strikes++;
    }

    if (record.strikes >= MAX_STRIKES) {
      record.banned = true;
      record.bannedAt = new Date().toISOString();
      ipStore.set(ip, record);
      return blockedResponse(record.strikes, record.bannedAt);
    }

    const retryAfter = Math.max(
      1,
      Math.ceil((WINDOW_MS - (now - record.windowStart)) / 1000)
    );

    ipStore.set(ip, record);

    return jsonResponse(
      {
        status: "warning",
        message: `Terlalu banyak request! Peringatan ${record.strikes}/${MAX_STRIKES}.`,
        limit: `${LIMIT} req/menit`,
        strikes: `${record.strikes}/${MAX_STRIKES}`,
        retryAfterSeconds: retryAfter,
      },
      429,
      {
        "Retry-After": String(retryAfter),
        "X-RateLimit-Limit": String(LIMIT),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Strikes": `${record.strikes}/${MAX_STRIKES}`,
      }
    );
  }

  ipStore.set(ip, record);

  const response = NextResponse.next();
  response.headers.set("X-RateLimit-Limit", String(LIMIT));
  response.headers.set(
    "X-RateLimit-Remaining",
    String(Math.max(0, LIMIT - record.count))
  );
  response.headers.set(
    "X-RateLimit-Strikes",
    `${record.strikes}/${MAX_STRIKES}`
  );

  return response;
}

export const config = {
  matcher: ["/api/:path*"],
};