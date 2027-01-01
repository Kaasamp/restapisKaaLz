
import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

const BASE_URL = "https://webdracin.com";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: BASE_URL,
};

function response(
  data: Record<string, unknown>,
  statusCode = 200,
  message = ""
) {
  return new NextResponse(
    JSON.stringify({
      status: statusCode === 200 ? "success" : "error",
      creator: "KaaLz",
      statusCode,
      statusMessage: statusCode === 200 ? "OK" : "ERROR",
      message,
      ok: statusCode === 200,
      data,
    }, null, 2),
    {
      status: statusCode,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    }
  );
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) =>
      String.fromCharCode(Number(code))
    )
    .trim();
}

function absoluteUrl(url?: string | null): string | null {
  if (!url) return null;

  try {
    return new URL(url, BASE_URL).href;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const slug = request.nextUrl.searchParams.get("slug");

    if (!slug) {
      return response({}, 400, "Parameter slug wajib diisi.");
    }

    const sourceUrl = `${BASE_URL}/drama/${encodeURIComponent(slug)}`;

    const res = await fetch(sourceUrl, {
      headers: HEADERS,
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
    });

    if (!res.ok) {
      return response(
        { source_url: sourceUrl },
        502,
        `WebDracin merespons HTTP ${res.status}.`
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);

    const title = decodeHtml(
      $('meta[property="og:title"]').attr("content") ||
      $("h1").first().text() ||
      $("title").text()
    ).replace(/\s*[-—|]\s*WebDracin.*$/i, "").trim();

    const synopsis = decodeHtml(
      $('meta[property="og:description"]').attr("content") ||
      $('meta[name="description"]').attr("content") ||
      $(".synopsis").text() ||
      ""
    );

    const cover = absoluteUrl(
      $('meta[property="og:image"]').attr("content") ||
      $("main img").first().attr("src") ||
      null
    );

    const pageText = $("body").text();

    const episodeMatch = pageText.match(/(\d+)\s+episode/i);
    const episodesCount = episodeMatch
      ? Number(episodeMatch[1])
      : 0;

    const genres: string[] = [];

    $("a").each((_, el) => {
      const text = $(el).text().trim();

      if (
        text &&
        $(el).attr("href")?.includes("genre")
      ) {
        genres.push(text);
      }
    });

    const watchLink =
      $("a").filter((_, el) =>
        /tonton sekarang/i.test($(el).text())
      ).first().attr("href") || null;

    const watchUrl = absoluteUrl(watchLink);

    const episodes = Array.from(
      { length: episodesCount },
      (_, index) => ({
        number: index + 1,
        title: `Episode ${index + 1}`,
        url: `/api/drama/dramawave/watch?slug=${encodeURIComponent(slug)}&ep=${index + 1}`,
        source_url: watchUrl,
      })
    );

    return response({
      source: "WebDracin",
      platform: "DramaWave",
      slug,
      title,
      cover,
      synopsis,
      genres: [...new Set(genres)],
      episodes_count: episodesCount,
      watch_url: watchUrl,
      episodes,
      source_url: sourceUrl,
      scraped_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[KaaLz DramaWave Detail]", error);

    return response(
      {},
      500,
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan internal."
    );
  }
}
