import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

const READ_BASE_URL = "https://s1.komikindo.ceo/";
const ALLOWED_HOST = new URL(READ_BASE_URL).hostname;

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: READ_BASE_URL,
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

function response(
  data: Record<string, unknown>,
  statusCode = 200,
  message = ""
) {
  const success = statusCode >= 200 && statusCode < 300;

  const result = {
    status: success ? "success" : "error",
    creator: "KaaLz",
    statusCode,
    statusMessage: success ? "OK" : "ERROR",
    message,
    ok: success,
    data,
  };

  return new NextResponse(JSON.stringify(result, null, 2), {
    status: statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function cleanText(value?: string | null): string {
  return (value || "").replace(/\s+/g, " ").trim();
}

function absoluteUrl(value?: string | null): string | null {
  if (!value) return null;

  try {
    const url = new URL(value.trim(), READ_BASE_URL);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function getSlug(url: string): string | null {
  try {
    const pathname = new URL(url).pathname.replace(/\/+$/, "");
    return pathname.split("/").filter(Boolean).pop() || null;
  } catch {
    return null;
  }
}

function parseChapterImages(html: string, url: string) {
  const $ = cheerio.load(html);

  const rawTitle =
    cleanText($("h1.entry-title, h1").first().text()) ||
    cleanText($('meta[property="og:title"]').attr("content")) ||
    null;

  const title = rawTitle ? rawTitle.replace(/^Komik\s+/i, "") : null;

  // Ambil daftar gambar halaman chapter dengan beberapa fallback selector
  const images: string[] = [];
  const seen = new Set<string>();

  const imgSelectors = [
    "#chimg-auh img",
    ".img-landmine img",
    "#readerarea img",
    ".reader-area img",
    ".chapter-image img",
    ".k3-reader img",
    ".kr-pages img",
  ];

  for (const selector of imgSelectors) {
    $(selector).each((_, el) => {
      const img = $(el);
      const src =
        img.attr("data-src") ||
        img.attr("data-lazy-src") ||
        img.attr("src") ||
        "";
      const abs = absoluteUrl(src);

      if (abs && !seen.has(abs) && !/loading|placeholder|data:image/i.test(abs)) {
        seen.add(abs);
        images.push(abs);
      }
    });

    if (images.length > 0) break;
  }

  // Link navigasi chapter sebelumnya & berikutnya
  const prevHref =
    $('a[rel="prev"], .nextprev a[rel="prev"], a.prev').first().attr("href") ||
    null;
  const nextHref =
    $('a[rel="next"], .nextprev a[rel="next"], a.next').first().attr("href") ||
    null;

  const prev_url = absoluteUrl(prevHref);
  const next_url = absoluteUrl(nextHref);

  // Link kembali ke halaman seri
  const seriesHref =
    $('.allc a[href*="/komik/"], a[href*="/komik/"]')
      .filter((_, el) => {
        const href = $(el).attr("href") || "";
        return !href.includes("#");
      })
      .first()
      .attr("href") || null;

  const series_url = absoluteUrl(seriesHref);

  return {
    title,
    slug: getSlug(url),
    url,
    series_url,
    series_slug: series_url ? getSlug(series_url) : null,
    navigation: {
      prev_url,
      prev_slug: prev_url ? getSlug(prev_url) : null,
      next_url,
      next_slug: next_url ? getSlug(next_url) : null,
    },
    total_images: images.length,
    images,
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const rawUrl = (searchParams.get("url") || "").trim();
    const rawSlug = (searchParams.get("slug") || "")
      .trim()
      .replace(/^\/+|\/+$/g, "");

    let targetUrl: string | null = null;

    if (rawUrl) {
      const parsed = absoluteUrl(rawUrl.split("#")[0]);
      if (!parsed || new URL(parsed).hostname !== ALLOWED_HOST) {
        return response(
          {},
          400,
          `Parameter 'url' harus berasal dari domain ${ALLOWED_HOST}.`
        );
      }
      targetUrl = parsed;
    } else if (rawSlug) {
      targetUrl = `${READ_BASE_URL}${rawSlug}/`;
    }

    if (!targetUrl) {
      return response(
        {},
        400,
        "Parameter 'slug' atau 'url' wajib diisi. Contoh: ?slug=isekai-nonbiri-nouka-chapter-1"
      );
    }

    const res = await fetch(targetUrl, {
      headers: HEADERS,
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
      redirect: "follow",
    });

    if (!res.ok) {
      return response(
        {
          source: "KomikIndo",
          url: res.url || targetUrl,
        },
        res.status === 404 ? 404 : 502,
        `KomikIndo merespons HTTP ${res.status}.`
      );
    }

    const html = await res.text();
    const data = parseChapterImages(html, res.url || targetUrl);

    return response({
      source: "KomikIndo",
      ...data,
      scraped_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[KaaLz KomikIndo Read]", error);

    return response(
      {},
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan internal."
    );
  }
}