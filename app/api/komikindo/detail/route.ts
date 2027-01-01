import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

const BASE_URL = "https://komikindo.to/";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: BASE_URL,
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
  const match = value.replace(/,/g, ".").match(/\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function parseDetail(html: string, url: string) {
  const $ = cheerio.load(html);

  const title =
    cleanText($("h1").first().text()) ||
    cleanText($('meta[property="og:title"]').attr("content")) ||
    null;

  const thumbnail =
    absoluteUrl(
      $(".cover-frame img, .poster img, .thumb img, main img").first().attr("src")
    ) ||
    absoluteUrl($('meta[property="og:image"]').attr("content")) ||
    null;

  const synopsis =
    cleanText($(".synopsis, .sinopsis, [itemprop='description']").first().text()) ||
    cleanText($('meta[property="og:description"]').attr("content")) ||
    cleanText($('meta[name="description"]').attr("content")) ||
    null;

  // Ambil daftar genre
  const genres: string[] = [];
  $('a[href*="genre="]').each((_, el) => {
    const g = cleanText($(el).text());
    if (g && g.length < 35 && !genres.includes(g)) {
      genres.push(g);
    }
  });

  // Ambil info metadata (dt/dd dengan pemisah koma untuk Genre)
  const info: Record<string, string> = {};
  $("dl").each((_, dl) => {
    $(dl)
      .find("dt")
      .each((_, dt) => {
        const key = cleanText($(dt).text()).replace(/:$/, "");
        const dd = $(dt).next("dd");
        const links = dd.find("a");

        const val =
          key === "Genre" && links.length > 0
            ? links
                .map((_, a) => cleanText($(a).text()))
                .get()
                .filter(Boolean)
                .join(", ")
            : cleanText(dd.text());

        if (key && val) info[key] = val;
      });
  });

  $("tr").each((_, tr) => {
    const tds = $(tr).find("th, td");
    if (tds.length >= 2) {
      const key = cleanText($(tds[0]).text()).replace(/:$/, "");
      const val = cleanText($(tds[1]).text());
      if (key && val && !info[key]) info[key] = val;
    }
  });

  const bodyText = cleanText($("main").text() || $("body").text());

  const typeMatch = bodyText.match(/\b(Manga|Manhwa|Manhua)\b/i);
  const type = info["Jenis"] || info["Tipe"] || info["Type"] || typeMatch?.[1] || null;

  const statusMatch = bodyText.match(/\b(Ongoing|Tamat|Completed|Hiatus)\b/i);
  const status = info["Status"] || statusMatch?.[1] || null;

  // Ambil rating dari <div><strong>7,66 <svg>...</svg></strong><span>Rating / 10</span></div>
  let rating: number | null = null;
  const ratingSpan = $("span")
    .filter((_, el) => /rating\s*\/\s*10/i.test(cleanText($(el).text())))
    .first();

  if (ratingSpan.length) {
    const ratingStrongText = cleanText(
      ratingSpan.parent().find("strong").first().text()
    );
    rating = toNumber(ratingStrongText);
  }

  // Fallback jika halaman memakai selector lain
  if (rating === null) {
    const fallbackRating =
      cleanText($("[itemprop='ratingValue'], .rating, .score").first().text()) ||
      info["Rating"] ||
      null;
    rating = fallbackRating ? toNumber(fallbackRating) : null;
  }

  // Link tombol Mulai Baca (mengarah ke domain baca)
  const readLink = $("a[href]")
    .filter((_, el) => /mulai baca|baca komik/i.test(cleanText($(el).text())))
    .first()
    .attr("href");
  const read_url = absoluteUrl(readLink);

  // Komik terkait / rekomendasi jika ada
  const related: Array<{
    title: string;
    slug: string | null;
    url: string;
    thumbnail: string | null;
  }> = [];
  const seen = new Set<string>();

  $("a.bookcard, a.rank-entry").each((_, el) => {
    const card = $(el);
    const rUrl = absoluteUrl(card.attr("href"));
    if (!rUrl || rUrl === url || !rUrl.includes("/komik/") || seen.has(rUrl)) {
      return;
    }
    const rTitle = cleanText(card.find("h3, h4").first().text());
    if (!rTitle) return;

    seen.add(rUrl);
    related.push({
      title: rTitle,
      slug: getSlug(rUrl),
      url: rUrl,
      thumbnail: absoluteUrl(card.find("img").first().attr("src")),
    });
  });

  return {
    title,
    slug: getSlug(url),
    url,
    thumbnail,
    type,
    status,
    rating,
    synopsis,
    genres,
    info,
    read_url,
    related,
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
      targetUrl = absoluteUrl(rawUrl);
    } else if (rawSlug) {
      targetUrl = `${BASE_URL}komik/${rawSlug}/`;
    }

    if (!targetUrl) {
      return response(
        {},
        400,
        "Parameter 'slug' atau 'url' wajib diisi. Contoh: ?slug=isekai-nonbiri-nouka"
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
    const detail = parseDetail(html, res.url || targetUrl);

    return response({
      source: "KomikIndo",
      ...detail,
      scraped_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[KaaLz KomikIndo Detail]", error);

    return response(
      {},
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan internal."
    );
  }
}