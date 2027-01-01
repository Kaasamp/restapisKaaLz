import { NextRequest, NextResponse } from "next/server";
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

type Comic = {
  id: string | null;
  title: string;
  slug: string | null;
  url: string;
  thumbnail: string | null;
  type: string | null;
  genre: string | null;
  status: string | null;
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

function parseBookCard($: cheerio.CheerioAPI, el: any): Comic | null {
  const card = $(el);
  const url = absoluteUrl(card.attr("href"));
  if (!url || !url.includes("/komik/")) return null;

  const title = cleanText(card.find("h3").first().text());
  if (!title) return null;

  const img = card.find("img").first();
  const thumbnail = absoluteUrl(img.attr("src"));
  const type = cleanText(card.find(".cover-frame span").first().text()) || null;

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
  };
}

function parseSearch(html: string, currentPage: number) {
  const $ = cheerio.load(html);

  const comics: Comic[] = [];
  $(".kl-grid a.bookcard").each((_, el) => {
    const item = parseBookCard($, el);
    if (item) comics.push(item);
  });

  const heading = cleanText($(".kl-line h2").first().text()) || null;
  const rangeText = cleanText($(".kl-line span").first().text()) || null;
  const totalText = cleanText($(".kl-title span").first().text()) || "";
  const totalNumMatch = totalText.replace(/\./g, "").match(/\d+/);
  const total_results = totalNumMatch ? Number(totalNumMatch[0]) : comics.length;

  const nextHref = $('.kl-pages a[rel="next"]').attr("href") || null;
  const next_page_url = absoluteUrl(nextHref);

  const lastPageText = cleanText(
    $('.kl-pages a[aria-label="Halaman terakhir"]').first().text()
  );
  const total_pages = /^\d+$/.test(lastPageText)
    ? Number(lastPageText)
    : currentPage;

  return {
    page_title: cleanText($("title").text()) || null,
    heading,
    range: rangeText,
    total_results,
    current_page: currentPage,
    total_pages,
    has_next_page: Boolean(next_page_url),
    next_page_url,
    comics,
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const query = (
      searchParams.get("q") ||
      searchParams.get("s") ||
      ""
    ).trim();

    if (!query) {
      return response(
        {},
        400,
        "Parameter pencarian wajib diisi. Contoh: ?q=nano atau ?s=nano"
      );
    }

    const target = new URL(CATALOG_URL);
    target.searchParams.set("s", query);

    const halParam = searchParams.get("hal") || searchParams.get("page");
    let currentPage = 1;
    if (halParam && /^\d+$/.test(halParam.trim())) {
      currentPage = Math.max(1, Number(halParam.trim()));
      if (currentPage > 1) {
        target.searchParams.set("hal", String(currentPage));
      }
    }

    const allowedParams = ["genre", "status", "urut"];
    for (const key of allowedParams) {
      const value = searchParams.get(key);
      if (value && value.trim()) {
        target.searchParams.set(key, value.trim());
      }
    }

    const res = await fetch(target.toString(), {
      headers: HEADERS,
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
      redirect: "follow",
    });

    if (!res.ok) {
      return response(
        {
          source: "KomikIndo",
          query,
          url: res.url || target.toString(),
        },
        502,
        `KomikIndo merespons HTTP ${res.status}.`
      );
    }

    const html = await res.text();
    const parsed = parseSearch(html, currentPage);

    return response({
      source: "KomikIndo",
      query,
      url: res.url || target.toString(),
      page_title: parsed.page_title,
      heading: parsed.heading,
      range: parsed.range,
      total_results: parsed.total_results,
      pagination: {
        current_page: parsed.current_page,
        total_pages: parsed.total_pages,
        has_next_page: parsed.has_next_page,
        next_page_url: parsed.next_page_url,
      },
      count: parsed.comics.length,
      comics: parsed.comics,
      scraped_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[KaaLz KomikIndo Search]", error);

    return response(
      {},
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan internal."
    );
  }
}