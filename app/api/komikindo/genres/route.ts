import { NextResponse } from "next/server";
import * as cheerio from "cheerio";

const BASE_URL = "https://komikindo.to/";
const CATALOG_URL = "https://komikindo.to/komik/";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: BASE_URL,
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

type GenreItem = {
  name: string;
  value: string;
  slug: string;
  url: string;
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
    const url = new URL(value.trim(), BASE_URL);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function parseGenres(html: string): GenreItem[] {
  const $ = cheerio.load(html);
  const genres: GenreItem[] = [];
  const seen = new Set<string>();

  $("#genre nav a.pill").each((_, el) => {
    const a = $(el);
    const href = a.attr("href") || "";
    const abs = absoluteUrl(href);

    if (!abs || !href.includes("genre=")) return;

    try {
      const value = new URL(abs).searchParams.get("genre");
      const name = cleanText(a.text());

      if (value && name && !seen.has(value)) {
        seen.add(value);
        genres.push({
          name,
          value,
          slug: toSlug(value),
          url: abs,
        });
      }
    } catch {
      // Abaikan URL tidak valid
    }
  });

  return genres;
}

export async function GET() {
  try {
    const res = await fetch(CATALOG_URL, {
      headers: HEADERS,
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
      redirect: "follow",
    });

    if (!res.ok) {
      return response(
        {
          source: "KomikIndo",
          url: res.url || CATALOG_URL,
        },
        502,
        `KomikIndo merespons HTTP ${res.status}.`
      );
    }

    const html = await res.text();
    const genres = parseGenres(html);

    return response({
      source: "KomikIndo",
      url: res.url || CATALOG_URL,
      count: genres.length,
      genres,
      scraped_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[KaaLz KomikIndo Genres]", error);

    return response(
      {},
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan internal."
    );
  }
}