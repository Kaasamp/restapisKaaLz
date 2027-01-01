
import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

const BASE_URL = "https://webdracin.com";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: BASE_URL,
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

function jsonResponse(
  status: "success" | "error",
  statusCode: number,
  message: string,
  data: any = {}
) {
  return new NextResponse(
    JSON.stringify(
      {
        status,
        creator: "KaaLz",
        statusCode,
        statusMessage: status === "success" ? "OK" : "ERROR",
        message,
        ok: status === "success",
        data,
        source: "webdracin.com",
      },
      null,
      2
    ),
    {
      status: statusCode,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    }
  );
}

function absoluteUrl(value: string) {
  try {
    return new URL(value, BASE_URL).href;
  } catch {
    return "";
  }
}

function cleanText(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function getSlug(url: string) {
  try {
    const pathname = new URL(url).pathname;
    const match = pathname.match(/\/drama\/([^/]+)/i);
    return match?.[1] || "";
  } catch {
    return "";
  }
}

function isDramaWave(slug: string, sourceText: string) {
  return /dramawave/i.test(`${slug} ${sourceText}`);
}

function getImage($: cheerio.CheerioAPI, container: any) {
  const image = container.find("img").first();

  const value =
    image.attr("data-src") ||
    image.attr("data-lazy-src") ||
    image.attr("data-original") ||
    image.attr("data-lazy") ||
    image.attr("src") ||
    "";

  return value ? absoluteUrl(value) : null;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const query = searchParams.get("q")?.trim();
    const page = Number(searchParams.get("page") || 1);

    if (!query) {
      return jsonResponse("error", 400, "Parameter q wajib diisi.");
    }

    if (!Number.isInteger(page) || page < 1) {
      return jsonResponse("error", 400, "Parameter page tidak valid.");
    }

    const searchUrl = new URL("/search", BASE_URL);
    searchUrl.searchParams.set("q", query);

    if (page > 1) {
      searchUrl.searchParams.set("page", String(page));
    }

    const res = await fetch(searchUrl.toString(), {
      headers: HEADERS,
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      return jsonResponse(
        "error",
        res.status,
        `WebDracin mengembalikan HTTP ${res.status}.`,
        {
          query,
          page,
          source_url: searchUrl.toString(),
        }
      );
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    const results = new Map<string, any>();

    // Ambil hasil dari elemen kartu drama.
    $("a[href]").each((_, element) => {
      const anchor = $(element);
      const href = anchor.attr("href") || "";

      if (!/\/drama\//i.test(href)) return;

      const url = absoluteUrl(href);
      if (!url) return;

      const slug = getSlug(url);
      if (!slug) return;

      const card = anchor.closest(
        "article, li, [class*='card'], [class*='item'], [class*='drama']"
      );

      const container = card.length ? card : anchor.parent();

      const image = container.find("img").first();

      const title = cleanText(
        anchor.attr("title") ||
          anchor.find("h1,h2,h3,h4").first().text() ||
          container.find("h1,h2,h3,h4").first().text() ||
          image.attr("alt") ||
          anchor.text()
      );

      const sourceText = [
        slug,
        url,
        title,
        container.text(),
        anchor.attr("data-source"),
        anchor.attr("data-platform"),
        anchor.attr("data-sumber"),
        container.attr("data-source"),
        container.attr("data-platform"),
        container.attr("data-sumber"),
      ]
        .filter(Boolean)
        .join(" ");

      if (!title || !isDramaWave(slug, sourceText)) return;

      results.set(slug, {
        title,
        slug,
        url,
        thumbnail: getImage($, container),
        source: "DramaWave",
      });
    });

    const list = [...results.values()];

    if (list.length === 0) {
      return jsonResponse(
        "error",
        404,
        "DramaWave tidak ditemukan pada hasil pencarian.",
        {
          query,
          page,
          count: 0,
          list: [],
          source_url: searchUrl.toString(),
        }
      );
    }

    return jsonResponse("success", 200, "Berhasil mengambil pencarian DramaWave.", {
      query,
      source_filter: "DramaWave",
      page,
      count: list.length,
      list,
    });
  } catch (error: any) {
    return jsonResponse(
      "error",
      500,
      error?.name === "TimeoutError"
        ? "Koneksi ke WebDracin timeout."
        : error?.message || "Terjadi kesalahan pada server."
    );
  }
}
