// app/api/admin/whitelist/route.ts
import { NextResponse } from 'next/server';
import {
  addWhitelistIp,
  getRequestLogs,
  getWhitelist,
  removeWhitelistIp,
} from '@/lib/cache';

function isAuthorized(req: Request): boolean {
  const pass = process.env.ADMIN_SECRET_KEY;
  if (!pass) return false;
  const auth =
    req.headers.get('x-admin-password') ||
    req.headers.get('x-admin-key') ||
    '';
  return auth === pass;
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Password admin salah' }, { status: 401 });
  }
  return NextResponse.json({
    ips: getWhitelist(),
    logs: getRequestLogs(),
  });
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Password admin salah' }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  if (!body.ip || typeof body.ip !== 'string') {
    return NextResponse.json({ error: 'IP wajib diisi' }, { status: 400 });
  }
  addWhitelistIp(body.ip);
  return NextResponse.json({ ok: true, ips: getWhitelist() });
}

export async function DELETE(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Password admin salah' }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const ip = searchParams.get('ip') || '';
  removeWhitelistIp(ip);
  return NextResponse.json({ ok: true, ips: getWhitelist() });
}