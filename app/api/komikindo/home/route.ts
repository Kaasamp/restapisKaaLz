import { NextResponse } from "next/server";
import * as cheerio from "cheerio";

const BASE_URL = "https://komikindo.to/";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: BASE_URL,
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

type Comic = {
  id: string | null;
  title: string;
  slug: string | null;
  url: string;
  thumbnail: string | null;
  type: string | null;
  genre: string | null;
  status: string | null;
  rating: number | null;
  period_views: number | null;
  total_views: number | null;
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

function getSlug(url: string): string | null {
  try {
    const pathname = new URL(url).pathname.replace(/\/+$/, "");
    return pathname.split("/").filter(Boolean).pop() || null;
  } catch {
    return null;
  }
}

function toNumber(value?: string | null): number | null {
  if (!value) return null;
  const num = Number(value.trim());
  return Number.isFinite(num) ? num : null;
}

function parseBookCard($: cheerio.CheerioAPI, el: any): Comic | null {
  const card = $(el);
  const url = absoluteUrl(card.attr("href"));
  if (!url || !url.includes("/komik/")) return null;

  const title = cleanText(card.find("h3").first().text());
  if (!title) return null;

  const img = card.find("img").first();
  const thumbnail = absoluteUrl(img.attr("src"));
  const type = cleanText(card.find(".cover-frame span").first().text()) || null;

  // Format di HTML: "Drama · Ongoing" atau "Fantasy"
  const metaText = cleanText(
    card.children("div").not(".cover-frame").first().text()
  );
  const parts = metaText
    .split("·")
    .map((p) => cleanText(p))
    .filter(Boolean);

  let genre: string | null = null;
  let status: string | null = null;

  for (const part of parts) {
    if (/^(Ongoing|Tamat|Completed|Hiatus)$/i.test(part)) {
      status = part;
    } else if (!genre) {
      genre = part;
    }
  }

  return {
    id: card.attr("data-series") || null,
    title,
    slug: getSlug(url),
    url,
    thumbnail,
    type,
    genre,
    status,
    rating: null,
    period_views: null,
    total_views: null,
  };
}

function parseRankEntry($: cheerio.CheerioAPI, el: any): Comic | null {
  const card = $(el);
  const url = absoluteUrl(card.attr("href"));
  if (!url || !url.includes("/komik/")) return null;

  const title = cleanText(card.find("h3").first().text());
  if (!title) return null;

  const img = card.find("img").first();
  const thumbnail = absoluteUrl(img.attr("src"));
  const ratingText = cleanText(card.find(".rank-image em").first().text());
  const smallText = cleanText(card.find("small").first().text());
  const typeMatch = smallText.match(/^(Manga|Manhwa|Manhua)\b/i);

  return {
    id: card.attr("data-series") || null,
    title,
    slug: getSlug(url),
    url,
    thumbnail,
    type: typeMatch?.[1] || null,
    genre: null,
    status: null,
    rating: toNumber(ratingText),
    period_views: toNumber(card.attr("data-period-views")),
    total_views: toNumber(card.attr("data-total-views")),
  };
}

function parseHome(html: string) {
  const $ = cheerio.load(html);

  const ranking_daily: Comic[] = [];
  $("#rank-harian a.rank-entry").each((_, el) => {
    const item = parseRankEntry($, el);
    if (item) ranking_daily.push(item);
  });

  const ranking_weekly: Comic[] = [];
  $("#rank-mingguan a.rank-entry").each((_, el) => {
    const item = parseRankEntry($, el);
    if (item) ranking_weekly.push(item);
  });

  const latest: Comic[] = [];
  $("#terbaru a.bookcard").each((_, el) => {
    const item = parseBookCard($, el);
    if (item) latest.push(item);
  });

  const new_comics: Comic[] = [];
  $("#state-baru a.bookcard").each((_, el) => {
    const item = parseBookCard($, el);
    if (item) new_comics.push(item);
  });

  const completed: Comic[] = [];
  $("#state-tamat a.bookcard").each((_, el) => {
    const item = parseBookCard($, el);
    if (item) completed.push(item);
  });

  // Ambil juga dari tab genre supaya lebih banyak genre/status yang terisi
  const genre_cards: Comic[] = [];
  $("#genre a.bookcard").each((_, el) => {
    const item = parseBookCard($, el);
    if (item) genre_cards.push(item);
  });

  // Gabungkan semua komik unik & lengkapi field yang null
  const merged = new Map<string, Comic>();

  const upsert = (item: Comic) => {
    const existing = merged.get(item.url);
    if (!existing) {
      merged.set(item.url, { ...item });
      return;
    }

    merged.set(item.url, {
      id: existing.id || item.id,
      title: existing.title || item.title,
      slug: existing.slug || item.slug,
      url: existing.url,
      thumbnail: existing.thumbnail || item.thumbnail,
      type: existing.type || item.type,
      genre: existing.genre || item.genre,
      status: existing.status || item.status,
      rating: existing.rating ?? item.rating,
      period_views: existing.period_views ?? item.period_views,
      total_views: existing.total_views ?? item.total_views,
    });
  };

  [
    ...latest,
    ...ranking_daily,
    ...ranking_weekly,
    ...new_comics,
    ...completed,
    ...genre_cards,
  ].forEach(upsert);

  const enrich = (list: Comic[]) =>
    list.map((item) => merged.get(item.url) || item);

  return {
    read_url: absoluteUrl($("a.primary-read").attr("href")),
    ranking_daily: enrich(ranking_daily),
    ranking_weekly: enrich(ranking_weekly),
    latest: enrich(latest),
    new_comics: enrich(new_comics),
    completed: enrich(completed),
    comics: Array.from(merged.values()),
  };
}

export async function GET() {
  try {
    const res = await fetch(BASE_URL, {
      headers: HEADERS,
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
      redirect: "follow",
    });

    if (!res.ok) {
      return response(
        {
          source: "KomikIndo",
          url: res.url || BASE_URL,
        },
        502,
        `KomikIndo merespons HTTP ${res.status}.`
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const parsed = parseHome(html);

    return response({
      source: "KomikIndo",
      url: res.url || BASE_URL,
      read_url: parsed.read_url,
      page_title: cleanText($("title").text()) || null,
      count: parsed.comics.length,
      ranking_daily: parsed.ranking_daily,
      ranking_weekly: parsed.ranking_weekly,
      latest: parsed.latest,
      new_comics: parsed.new_comics,
      completed: parsed.completed,
      comics: parsed.comics,
      scraped_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[KaaLz KomikIndo]", error);

    return response(
      {},
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan internal."
    );
  }
}