
import { NextResponse } from "next/server";
import * as cheerio from "cheerio";
import type { Element } from "domhandler";

const BASE_URL = "https://komiku.to/";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: BASE_URL,
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

// ==========================================
// RESPONSE FORMAT
// ==========================================

function createResponse(
  data: Record<string, unknown>,
  statusCode = 200,
  message = ""
) {
  const responseData = {
    status: statusCode === 200 ? "success" : "error",
    creator: "KaaLz",
    statusCode,
    statusMessage: statusCode === 200 ? "OK" : "ERROR",
    message,
    ok: statusCode === 200,
    data,
  };

  return new NextResponse(
    JSON.stringify(responseData, null, 2),
    {
      status: statusCode,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    }
  );
}

// ==========================================
// URL HELPER
// ==========================================

function absoluteUrl(url?: string | null): string | null {
  if (!url) return null;

  try {
    return new URL(url, BASE_URL).href;
  } catch {
    return null;
  }
}

// ==========================================
// IMAGE HELPER
// ==========================================

function getImage(
  $: cheerio.CheerioAPI,
  el: Element
): string | null {
  const img = $(el).find("img").first();

  const src =
    img.attr("src") ||
    img.attr("data-src") ||
    img.attr("data-lazy-src") ||
    img.attr("srcset")?.split(",").pop()?.trim().split(/\s+/)[0];

  return absoluteUrl(src);
}

// ==========================================
// COMIC CARD PARSER
// ==========================================

function getComicCard(
  $: cheerio.CheerioAPI,
  el: Element
) {
  const item = $(el);

  const link = item
    .find("a[href]")
    .filter((_, a) => {
      const href = $(a).attr("href") || "";

      return (
        href.startsWith("/komik/") ||
        href.startsWith("/manga/") ||
        href.startsWith("/manhwa/") ||
        href.startsWith("/manhua/")
      );
    })
    .first();

  const href = link.attr("href") || null;
  const chapter = item.find("[data-chapter-link]").first();
  const time = chapter.find("time").first();

  const title =
    item.find("h3.visit").first().text().trim() ||
    link.attr("title")?.replace(/^Baca Komik\s*/i, "").trim() ||
    link.text().trim();

  return {
    title,

    slug: href
      ? href.split("/").filter(Boolean).pop() || null
      : null,

    url: absoluteUrl(href),

    thumbnail: getImage($, link.get(0) || el),

    type:
      item.find('[data-cover-label="type"]').first().text().trim() ||
      null,

    episode: chapter.text().trim() || null,

    chapter_url: absoluteUrl(chapter.attr("href")),

    updated_at: time.attr("datetime") || null,

    updated_text: time.text().trim() || null,
  };
}

// ==========================================
// MAIN API
// ==========================================

export async function GET() {
  try {
    // FETCH KOMIKU
    const res = await fetch(BASE_URL, {
      headers: HEADERS,
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });

    if (!res.ok) {
      return createResponse(
        { source: BASE_URL },
        502,
        `Gagal mengambil halaman Komiku (HTTP ${res.status})`
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    // ==========================================
    // RANKING
    // ==========================================

    const rankingSection = $(
      'section[aria-labelledby="home-comics-luqwpy"]'
    );

    const ranking = rankingSection
      .find("ol > li")
      .map((_, el) => {
        const item = $(el);
        const link = item.find("a[href]").first();
        const chart = item.find("[data-chart-words]");
        const href = link.attr("href") || null;

        return {
          rank:
            Number(item.find("[data-chart-rank]").text().trim()) ||
            null,

          title: chart.find("h3").first().text().trim(),

          slug: href
            ? href.split("/").filter(Boolean).pop() || null
            : null,

          url: absoluteUrl(href),

          thumbnail: getImage($, link.get(0) || el),

          category: chart.find("p").first().text().trim() || null,

          statistics: chart.find("p").eq(1).text().trim() || null,
        };
      })
      .get()
      .filter((item) => item.title);

    // ==========================================
    // LATEST UPDATES
    // ==========================================

    const latestSection = $(
      'section[aria-labelledby="home-latest-updates"]'
    );

    const latestUpdates = latestSection
      .find("ul.home-shelf > li")
      .map((_, el) => getComicCard($, el))
      .get()
      .filter((item) => item.title);

    // ==========================================
    // NEW COMICS
    // ==========================================

    const newSection = $(
      'section[aria-labelledby="home-new-comics"]'
    );

    const newComics = newSection
      .find(".home-shelf > div")
      .map((_, el) => getComicCard($, el))
      .get()
      .filter((item) => item.title);

    // ==========================================
    // POPULAR BY GENRE
    // ==========================================

    const genreSection = $(
      'section[aria-labelledby="home-popular-by-genre"]'
    );

    const activeGenre =
      genreSection
        .find('[aria-pressed="true"]')
        .first()
        .text()
        .trim() || null;

    const popularByGenre = genreSection
      .find(".home-shelf > div")
      .map((_, el) => getComicCard($, el))
      .get()
      .filter((item) => item.title);

    // ==========================================
    // VALIDATION
    // ==========================================

    if (
      !ranking.length &&
      !latestUpdates.length &&
      !newComics.length &&
      !popularByGenre.length
    ) {
      return createResponse(
        { source: BASE_URL },
        502,
        "Data Komiku tidak ditemukan. Struktur HTML mungkin berubah atau request diblokir."
      );
    }

    // ==========================================
    // SUCCESS RESPONSE
    // ==========================================

    return createResponse({
      source: "Komiku",
      url: BASE_URL,

      ranking,

      latest_updates: latestUpdates,

      new_comics: newComics,

      popular_by_genre: {
        active_genre: activeGenre,
        list: popularByGenre,
      },

      count: {
        ranking: ranking.length,
        latest_updates: latestUpdates.length,
        new_comics: newComics.length,
        popular_by_genre: popularByGenre.length,

        total:
          ranking.length +
          latestUpdates.length +
          newComics.length +
          popularByGenre.length,
      },

      scraped_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[KaaLz Komiku API]", error);

    return createResponse(
      { source: BASE_URL },
      500,
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan internal."
    );
  }
}
