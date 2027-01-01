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

type ChapterItem = {
  title: string;
  number: string | null;
  slug: string | null;
  url: string;
  date: string | null;
};

type ExternalLink = {
  name: string;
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

function toNumber(value?: string | null): number | null {
  if (!value) return null;
  const match = value.replace(/,/g, ".").match(/\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function extractChapterNumber(text: string): string | null {
  const match = text.match(/(?:chapter|ch\.?)\s*(\d+(?:\.\d+)?)/i);
  return match ? match[1] : null;
}

function parseChapters(html: string, url: string) {
  const $ = cheerio.load(html);

  const rawTitle =
    cleanText($("h1").first().text()) ||
    cleanText($('meta[property="og:title"]').attr("content")) ||
    null;

  const title = rawTitle ? rawTitle.replace(/^Komik\s+/i, "") : null;

  const synopsis =
    cleanText($('#sinopsis p[itemprop="description"]').first().text()) ||
    cleanText($("#sinopsis p").first().text()) ||
    cleanText($('meta[property="og:description"]').attr("content")) ||
    null;

  const ratingText = cleanText($(".ks-kicker strong").first().text()) || null;
  const rating = toNumber(ratingText);

  const genres: string[] = [];
  $(".ks-genres a").each((_, el) => {
    const g = cleanText($(el).text());
    if (g && !genres.includes(g)) genres.push(g);
  });

  // Ambil metadata detail dari #ks-info .ks-facts
  const info: Record<string, string> = {};
  const external_links: Record<string, ExternalLink[]> = {};

  $("#ks-info .ks-facts > span").each((_, el) => {
    const span = $(el);
    const label = cleanText(span.find("b").first().text()).replace(/:$/, "");
    if (!label) return;

    const informan = span.find(".informan");
    if (informan.length > 0) {
      const links: ExternalLink[] = [];
      informan.find(".person").each((_, person) => {
        const a = $(person).find(".name a[href]").first();
        const name = cleanText(a.text());
        const href = absoluteUrl(a.attr("href"));
        if (name && href) {
          links.push({ name, url: href });
        }
      });
      if (links.length > 0) {
        external_links[label] = links;
      }
      return;
    }

    const clone = span.clone();
    clone.find("b").first().remove();
    const value = cleanText(clone.text());
    if (value) {
      info[label] = value;
    }
  });

  const updated = cleanText($("#ks-info .ks-date").first().text()) || null;

  const chapters: ChapterItem[] = [];
  const seen = new Set<string>();

  $("#chapter_list ul li").each((_, el) => {
    const node = $(el);
    const a = node.find(".lchx a[href], a[href]").first();
    const chUrl = absoluteUrl(a.attr("href"));

    if (!chUrl || seen.has(chUrl)) return;

    const rawChTitle =
      cleanText(a.clone().find("small").remove().end().text()) ||
      cleanText(node.find(".lchx").first().text());

    if (
      !rawChTitle ||
      !/chapter|ch\.?|prolog|oneshot|extra|bonus|omake|side\s*story/i.test(
        rawChTitle
      )
    ) {
      return;
    }

    const date = cleanText(node.find(".dt").first().text()) || null;

    seen.add(chUrl);
    chapters.push({
      title: rawChTitle,
      number: extractChapterNumber(rawChTitle),
      slug: getSlug(chUrl),
      url: chUrl,
      date,
    });
  });

  return {
    title,
    slug: getSlug(url),
    url,
    rating,
    genres,
    synopsis,
    info,
    external_links,
    updated,
    count: chapters.length,
    chapters,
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
      targetUrl = `${READ_BASE_URL}komik/${rawSlug}/`;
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
    const data = parseChapters(html, res.url || targetUrl);

    return response({
      source: "KomikIndo",
      ...data,
      scraped_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[KaaLz KomikIndo Chapters]", error);

    return response(
      {},
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan internal."
    );
  }
}