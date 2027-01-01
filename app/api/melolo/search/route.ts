
import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

const BASE_URL = "https://webdracin.com";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: BASE_URL,
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

function jsonResponse(
  status: "success" | "error",
  statusCode: number,
  message: string,
  data: any = {}
) {
  const result = {
    status,
    creator: "KaaLz",
    statusCode,
    statusMessage: status === "success" ? "OK" : "ERROR",
    message,
    ok: status === "success",
    data,
    source: "webdracin.com",
  };

  return new NextResponse(JSON.stringify(result, null, 2), {
    status: statusCode,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function absoluteUrl(url: string) {
  try {
    return new URL(url, BASE_URL).href;
  } catch {
    return url;
  }
}

function isMelolo(text: string) {
  return /melolo/i.test(text);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const query = searchParams.get("q")?.trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1));

    if (!query) {
      return jsonResponse("error", 400, "Parameter q wajib diisi.");
    }

    if (!Number.isInteger(page)) {
      return jsonResponse("error", 400, "Parameter page tidak valid.");
    }

    const searchUrl = new URL("/search", BASE_URL);
    searchUrl.searchParams.set("q", query);
    searchUrl.searchParams.set("sumber", "melolo");

    if (page > 1) {
      searchUrl.searchParams.set("page", String(page));
    }

    const res = await fetch(searchUrl.toString(), {
      headers: HEADERS,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });

    const html = await res.text();

    if (!res.ok) {
      return jsonResponse(
        "error",
        res.status,
        `WebDracin mengembalikan HTTP ${res.status}.`,
        {
          query,
          page,
          source_status: res.status,
          source_url: searchUrl.toString(),
        }
      );
    }

    const $ = cheerio.load(html);
    const results = new Map<string, any>();

    // Ambil hasil pencarian dari kartu drama
    $("a[href*='/drama/']").each((_, element) => {
      const anchor = $(element);
      const href = anchor.attr("href");

      if (!href) return;

      const url = absoluteUrl(href);
      const slug = url.split("/drama/")[1]?.split(/[?#]/)[0];

      if (!slug) return;

      // Cari elemen kartu yang memuat informasi drama
      let card = anchor;

      for (let i = 0; i < 5; i++) {
        const parent = card.parent();
        if (!parent.length) break;

        card = parent;

        if (card.find("img").length > 0) break;
      }

      const title =
        anchor.attr("title")?.trim() ||
        anchor.find("h1, h2, h3, h4").first().text().trim() ||
        card.find("h1, h2, h3, h4").first().text().trim() ||
        anchor.text().trim();

      const image = card.find("img").first();

      const thumbnail = absoluteUrl(
        image.attr("data-src") ||
          image.attr("data-lazy-src") ||
          image.attr("src") ||
          ""
      );

      const cardText = [
        slug,
        url,
        title,
        card.text(),
        anchor.attr("data-source"),
        card.attr("data-source"),
        card.attr("data-platform"),
        card.attr("data-sumber"),
      ]
        .filter(Boolean)
        .join(" ");

      // Hanya masukkan drama yang teridentifikasi sebagai Melolo
      if (!isMelolo(cardText)) return;

      if (!title) return;

      results.set(slug, {
        title,
        slug,
        url,
        thumbnail: thumbnail || null,
        source: "Melolo",
      });
    });

    // Ambil juga data Melolo dari payload Next.js
    const scripts = $("script").toArray();

    for (const script of scripts) {
      const content = $(script).html() || "";

      const matches = content.matchAll(
        /self\.__next_f\.push\(\[1,("(?:\\.|[^"\\])*")\]\)/g
      );

      for (const match of matches) {
        try {
          const payload = JSON.parse(match[1]);

          const objects = payload.matchAll(
            /\{[^{}]*"(?:title|name)"[^{}]*\}/g
          );

          for (const objectMatch of objects) {
            try {
              const item = JSON.parse(objectMatch[0]);

              const title = item.title || item.name;
              const slug =
                item.slug ||
                item.id?.toString().replace(/^melolo:/, "");

              const source = [
                item.source,
                item.platform,
                item.provider,
                item.sumber,
                item.id,
                slug,
              ]
                .filter(Boolean)
                .join(" ");

              if (!title || !slug || !isMelolo(source)) continue;

              const cover =
                item.cover ||
                item.thumbnail ||
                item.poster ||
                item.image ||
                null;

              results.set(slug, {
                title,
                slug,
                url: absoluteUrl(`/drama/${slug}`),
                thumbnail: cover ? absoluteUrl(cover) : null,
                source: "Melolo",
              });
            } catch {}
          }
        } catch {}
      }
    }

    const list = [...results.values()];

    if (list.length === 0) {
      return jsonResponse(
        "error",
        404,
        "Drama Melolo tidak ditemukan.",
        {
          query,
          page,
          count: 0,
          list: [],
          source_url: searchUrl.toString(),
        }
      );
    }

    return jsonResponse("success", 200, "", {
      query,
      source_filter: "Melolo",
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
