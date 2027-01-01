import { NextResponse } from 'next/server';
import { API_DOCS } from '../../../lib/docs-config';

// Menyimpan waktu server mulai & counter sederhana di memori
const serverStartTime = Date.now();
let visitorCount = 0;
let requestCount = 0;

function detectOS(ua: string): string {
  if (/Windows NT/i.test(ua)) return 'Desktop (Win)';
  if (/Mac OS X/i.test(ua) && !/iPhone|iPad/i.test(ua)) return 'Desktop (Mac)';
  if (/Linux/i.test(ua) && !/Android/i.test(ua)) return 'Desktop (Linux)';
  if (/Android/i.test(ua)) return 'Mobile (Android)';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'Mobile (iOS)';
  return 'Unknown OS';
}

function detectBrowser(ua: string): string {
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/OPR\/|Opera/i.test(ua)) return 'Opera';
  if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  return 'Unknown';
}

export async function GET(request: Request) {
  requestCount++;
  const { searchParams } = new URL(request.url);
  if (searchParams.get('visit') === '1') {
    visitorCount++;
  }

  const ua = request.headers.get('user-agent') || '';
  const forwarded = request.headers.get('x-forwarded-for');
  const realIp = request.headers.get('x-real-ip');
  const ip = forwarded ? forwarded.split(',')[0].trim() : realIp || '';

  // Deteksi IP lokal (localhost) saat pengembangan
  const isLocal =
    !ip || ip === '::1' || ip === '127.0.0.1' || ip.startsWith('::ffff:127.');

  let city = 'Bandung';
  let displayIp = ip || '127.0.0.1';

  // Ambil IP publik & kota perkiraan (berfungsi di VPS maupun localhost)
  try {
    const geoUrl = isLocal
      ? 'https://ipwho.is/'
      : `https://ipwho.is/${encodeURIComponent(ip)}`;
    const geoRes = await fetch(geoUrl, { cache: 'no-store' });
    if (geoRes.ok) {
      const geo = await geoRes.json();
      if (geo && geo.success !== false) {
        if (geo.ip) displayIp = geo.ip;
        if (geo.city) city = geo.city;
      }
    }
  } catch {
    // Gunakan fallback jika layanan IP tidak merespons
  }

  // Hitung total endpoint dari docs-config (jika sudah ada)
  let totalEndpoints = 0;
  try {
    Object.values(API_DOCS || {}).forEach((providers) => {
      providers.forEach((p) => {
        totalEndpoints += p.endpoints.length;
      });
    });
  } catch {
    totalEndpoints = 0;
  }

  const uptimeSeconds = Math.floor((Date.now() - serverStartTime) / 1000);
  const runOn = process.env.VERCEL
    ? 'Vercel'
    : process.env.NODE_ENV === 'production'
    ? 'VPS'
    : 'Localhost';

  // Cek whitelist dari localhost maupun environment variable WHITELIST_IPS
  const whitelist = (process.env.WHITELIST_IPS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const whitelisted =
    isLocal || whitelist.includes(ip) || whitelist.includes(displayIp);

  return NextResponse.json({
    ip: displayIp,
    city,
    os: detectOS(ua),
    browser: detectBrowser(ua),
    visitor: visitorCount,
    request: requestCount,
    endpoint: totalEndpoints,
    uptimeSeconds,
    runOn,
    whitelisted,
  });
}