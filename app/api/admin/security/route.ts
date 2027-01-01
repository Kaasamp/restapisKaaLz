
import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

import {
  getClientIp,
  ipStore,
  ipWhitelist,
} from "@/lib/rateLimitStore";

// ==========================================
// CONFIGURATION
// ==========================================

const MAX_BODY_SIZE = 4096;

const ADMIN_LIMIT = 30;
const ADMIN_WINDOW = 60 * 1000;

const MAX_AUTH_ATTEMPTS = 10;
const AUTH_WINDOW = 5 * 60 * 1000;

// ==========================================
// TYPES
// ==========================================

interface AdminRecord {
  count: number;
  windowStart: number;
  authFailures: number;
  authWindowStart: number;
}

interface BannedItem {
  ip: string;
  strikes: number;
  bannedAt: string | null;
}

interface WarnedItem {
  ip: string;
  strikes: number;
  count: number;
}

// ==========================================
// ADMIN RATE LIMIT STORE
// ==========================================

const globalAdmin = globalThis as typeof globalThis & {
  __kaalzAdminStore?: Map<string, AdminRecord>;
};

const adminStore =
  globalAdmin.__kaalzAdminStore ??
  new Map<string, AdminRecord>();

globalAdmin.__kaalzAdminStore = adminStore;

// ==========================================
// JSON RESPONSE
// ==========================================

function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "X-Content-Type-Options": "nosniff",
      "Pragma": "no-cache",
    },
  });
}

// ==========================================
// IP VALIDATION
// ==========================================

function normalizeIp(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  let ip = value.trim();

  if (ip.toLowerCase().startsWith("::ffff:")) {
    ip = ip.slice(7);
  }

  if (isIP(ip) === 0) {
    return null;
  }

  return ip.toLowerCase();
}

// ==========================================
// ADMIN RATE LIMIT
// ==========================================

function checkAdminRateLimit(ip: string) {
  const now = Date.now();

  let record = adminStore.get(ip);

  if (!record) {
    record = {
      count: 0,
      windowStart: now,
      authFailures: 0,
      authWindowStart: now,
    };

    adminStore.set(ip, record);
  }

  if (now - record.windowStart >= ADMIN_WINDOW) {
    record.count = 0;
    record.windowStart = now;
  }

  if (now - record.authWindowStart >= AUTH_WINDOW) {
    record.authFailures = 0;
    record.authWindowStart = now;
  }

  if (record.count >= ADMIN_LIMIT) {
    const retryAfter = Math.max(
      1,
      Math.ceil(
        (ADMIN_WINDOW - (now - record.windowStart)) / 1000
      )
    );

    return {
      allowed: false,
      retryAfter,
    };
  }

  record.count++;

  adminStore.set(ip, record);

  return {
    allowed: true,
    retryAfter: 0,
  };
}

// ==========================================
// AUTHENTICATION
// ==========================================

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.ADMIN_SECRET_KEY;
  const supplied = req.headers.get("x-admin-key");

  if (
    !secret ||
    secret.length < 32 ||
    !supplied ||
    supplied.length > 512
  ) {
    return false;
  }

  const expected = Buffer.from(secret, "utf8");
  const received = Buffer.from(supplied, "utf8");

  if (expected.length !== received.length) {
    return false;
  }

  return timingSafeEqual(expected, received);
}

function recordAuthFailure(ip: string) {
  const record = adminStore.get(ip);

  if (!record) return;

  record.authFailures++;
  adminStore.set(ip, record);
}

function hasTooManyAuthFailures(ip: string): boolean {
  const record = adminStore.get(ip);

  if (!record) return false;

  return record.authFailures >= MAX_AUTH_ATTEMPTS;
}

// ==========================================
// REQUEST SECURITY
// ==========================================

function checkRequest(req: NextRequest) {
  const ip = getClientIp(req.headers);

  if (!ip || ip === "unknown") {
    return {
      ip: null,
      response: json(
        {
          status: "error",
          message: "Client IP tidak dapat diverifikasi.",
        },
        503
      ),
    };
  }

  const rate = checkAdminRateLimit(ip);

  if (!rate.allowed) {
    return {
      ip,
      response: json(
        {
          status: "error",
          message: "Terlalu banyak request ke admin API.",
          retryAfterSeconds: rate.retryAfter,
        },
        429
      ),
    };
  }

  if (hasTooManyAuthFailures(ip)) {
    return {
      ip,
      response: json(
        {
          status: "error",
          message:
            "Terlalu banyak percobaan autentikasi. Coba lagi nanti.",
        },
        429
      ),
    };
  }

  if (!isAuthorized(req)) {
    recordAuthFailure(ip);

    return {
      ip,
      response: json(
        {
          status: "error",
          error: "Unauthorized",
        },
        401
      ),
    };
  }

  return {
    ip,
    response: null,
  };
}

// ==========================================
// BODY READER
// ==========================================

async function readJsonBody(
  req: NextRequest
): Promise<unknown> {
  const contentLength = Number(
    req.headers.get("content-length") || 0
  );

  if (
    !Number.isFinite(contentLength) ||
    contentLength < 0 ||
    contentLength > MAX_BODY_SIZE
  ) {
    throw new Error("BODY_TOO_LARGE");
  }

  const reader = req.body?.getReader();

  if (!reader) {
    throw new Error("EMPTY_BODY");
  }

  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      total += value.byteLength;

      if (total > MAX_BODY_SIZE) {
        await reader.cancel();
        throw new Error("BODY_TOO_LARGE");
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(total);
  let offset = 0;

  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return JSON.parse(
    new TextDecoder().decode(merged)
  );
}

// ==========================================
// GET: SECURITY INFORMATION
// ==========================================

export async function GET(req: NextRequest) {
  const security = checkRequest(req);

  if (security.response) {
    return security.response;
  }

  const banned: BannedItem[] = [];
  const warned: WarnedItem[] = [];

  ipStore.forEach((record, ip) => {
    if (record.banned) {
      banned.push({
        ip,
        strikes: record.strikes,
        bannedAt: record.bannedAt,
      });
    } else if (record.strikes > 0) {
      warned.push({
        ip,
        strikes: record.strikes,
        count: record.count,
      });
    }
  });

  return json({
    status: "success",
    whitelist: Array.from(ipWhitelist),
    banned,
    warned,
  });
}

// ==========================================
// POST: SECURITY MANAGEMENT
// ==========================================

export async function POST(req: NextRequest) {
  const security = checkRequest(req);

  if (security.response) {
    return security.response;
  }

  try {
    const body = await readJsonBody(req);

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return json(
        {
          status: "error",
          error: "Invalid JSON body.",
        },
        400
      );
    }

    const data = body as Record<string, unknown>;

    const action =
      typeof data.action === "string"
        ? data.action.trim()
        : "";

    const availableActions = [
      "unban",
      "whitelist_add",
      "whitelist_remove",
    ];

    if (!availableActions.includes(action)) {
      return json(
        {
          status: "error",
          error: "Action tidak valid.",
          availableActions,
        },
        400
      );
    }

    const ip = normalizeIp(data.ip);

    if (!ip) {
      return json(
        {
          status: "error",
          error: "IP address tidak valid.",
        },
        400
      );
    }

    // UNBAN
    if (action === "unban") {
      const record = ipStore.get(ip);

      if (record) {
        record.banned = false;
        record.bannedAt = null;
        record.strikes = 0;
        record.count = 0;
        record.windowStart = Date.now();

        ipStore.set(ip, record);
      }

      return json({
        status: "success",
        message: "IP berhasil dibuka blokirnya.",
        ip,
      });
    }

    // WHITELIST ADD
    if (action === "whitelist_add") {
      ipWhitelist.add(ip);

      const record = ipStore.get(ip);

      if (record) {
        record.banned = false;
        record.bannedAt = null;
        record.strikes = 0;
        record.count = 0;
        record.windowStart = Date.now();

        ipStore.set(ip, record);
      }

      return json({
        status: "success",
        message: "IP berhasil ditambahkan ke whitelist.",
        ip,
      });
    }

    // WHITELIST REMOVE
    if (action === "whitelist_remove") {
      ipWhitelist.delete(ip);

      return json({
        status: "success",
        message: "IP berhasil dihapus dari whitelist.",
        ip,
      });
    }

    return json(
      {
        status: "error",
        error: "Action tidak valid.",
      },
      400
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "BODY_TOO_LARGE"
    ) {
      return json(
        {
          status: "error",
          error: "Request body terlalu besar.",
        },
        413
      );
    }

    return json(
      {
        status: "error",
        error: "Body JSON tidak valid.",
      },
      400
    );
  }
}
