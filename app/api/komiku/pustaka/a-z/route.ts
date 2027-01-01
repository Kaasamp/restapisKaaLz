import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

const BASE_URL = "https://komiku.to/";

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: BASE_URL,
  Accept:
    "application/json, text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

const AZ_PATH = "/pustaka/a-z";

type SvelteNode = {
  type?: string;
  data?: unknown[];
};

type ComicItem = {
  id: number | string | null;
  title: string | null;
  slug: string | null;
  url: string | null;
  thumbnail: string | null;
  type: string | null;
  status: string | null;
  genres: string[];
  latest_chapter: string | null;
  updated_at: string | null;
  updated_text: string | null;
};

type LetterItem = {
  key: string;
  count: number;
};

function response(
  data: Record<string, unknown>,
  statusCode = 200,
  message = ""
) {
  const result = {
    status: statusCode === 200 ? "success" : "error",
    creator: "KaaLz",
    statusCode,
    statusMessage: statusCode === 200 ? "OK" : "ERROR",
    message,
    ok: statusCode === 200,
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

function absoluteUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url, BASE_URL).href;
  } catch {
    return null;
  }
}

function cleanTitle(value: string): string {
  return value
    .replace(/^Komik\s+/i, "")
    .replace(/\s+Bahasa Indonesia\s*-\s*Baca Online Gratis.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractThumbnailUrl(thumb: unknown): string | null {
  if (typeof thumb === "string") return absoluteUrl(thumb);
  if (!thumb || typeof thumb !== "object") return null;

  const obj = thumb as {
    url?: string;
    src?: string;
    variants?: Record<string, unknown>;
  };

  if (typeof obj.url === "string") return absoluteUrl(obj.url);
  if (typeof obj.src === "string") return absoluteUrl(obj.src);

  if (obj.variants && typeof obj.variants === "object") {
    const preferredOrder = ["w640", "w601", "w600", "w512", "w509", "w320", "w295", "w282", "w180"];
    for (const key of preferredOrder) {
      const val = obj.variants[key];
      if (typeof val === "string") return absoluteUrl(val);
    }
    for (const val of Object.values(obj.variants)) {
      if (typeof val === "string") return absoluteUrl(val);
    }
  }

  return null;
}

function createResolver(arr: unknown[]) {
  const cache = new Map<number, unknown>();

  function resolve(idx: unknown, seen = new Set<number>()): unknown {
    if (typeof idx !== "number") return idx;
    if (cache.has(idx)) return cache.get(idx);
    if (seen.has(idx)) return null;

    const raw = arr[idx];
    if (raw === null || raw === undefined || typeof raw !== "object") {
      return raw;
    }

    const nextSeen = new Set(seen);
    nextSeen.add(idx);

    if (Array.isArray(raw)) {
      const out = raw.map((item) => resolve(item, nextSeen));
      cache.set(idx, out);
      return out;
    }

    const obj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      obj[k] = resolve(v, nextSeen);
    }
    cache.set(idx, obj);
    return obj;
  }

  return resolve;
}

function parseSvelteAzPayload(payload: unknown): {
  comics: ComicItem[];
  page: number | null;
  perPage: number | null;
  totalComics: number | null;
  totalAll: number | null;
  totalPages: number | null;
  letters: LetterItem[];
} | null {
  if (!payload || typeof payload !== "object") return null;
  const nodes = (payload as { nodes?: SvelteNode[] }).nodes;
  if (!Array.isArray(nodes)) return null;

  for (const node of nodes) {
    if (!Array.isArray(node?.data) || node.data.length === 0) continue;
    const resolve = createResolver(node.data);
    const resolvedRoot = resolve(0) as Record<string, unknown> | null;
    if (!resolvedRoot || typeof resolvedRoot !== "object") continue;

    const indexObj =
      resolvedRoot.index && typeof resolvedRoot.index === "object"
        ? (resolvedRoot.index as Record<string, unknown>)
        : resolvedRoot.listing && typeof resolvedRoot.listing === "object"
          ? (resolvedRoot.listing as Record<string, unknown>)
          : null;

    if (!indexObj || !Array.isArray(indexObj.items)) continue;

    const comics: ComicItem[] = (indexObj.items as Array<Record<string, unknown>>)
      .map((comic) => {
        const slug = typeof comic.slug === "string" ? comic.slug : null;
        const rawTitle = typeof comic.title === "string" ? comic.title : null;
        const title = rawTitle ? cleanTitle(rawTitle) : null;
        const genres = Array.isArray(comic.genres)
          ? (comic.genres as Array<{ name?: string }>)
              .map((g) => g?.name)
              .filter((g): g is string => Boolean(g))
          : [];
        const typeObj = comic.type as { name?: string } | undefined;
        const statusObj = comic.status as { name?: string } | undefined;
        const latestObj = comic.latest_chapter as
          | { number?: number | string; published_at?: string }
          | undefined;

        return {
          id:
            typeof comic.id === "number" || typeof comic.id === "string"
              ? comic.id
              : null,
          title,
          slug,
          url: slug ? absoluteUrl(`/manga/${slug}`) : null,
          thumbnail: extractThumbnailUrl(comic.thumbnail),
          type: typeObj?.name ?? null,
          status: statusObj?.name ?? null,
          genres,
          latest_chapter:
            latestObj?.number !== undefined && latestObj?.number !== null
              ? `Ch. ${latestObj.number}`
              : null,
          updated_at:
            latestObj?.published_at ??
            (typeof comic.published_at === "string" ? comic.published_at : null),
          updated_text: null,
        };
      })
      .filter((item) => Boolean(item.title && item.url));

    const letters: LetterItem[] = Array.isArray(indexObj.letters)
      ? (indexObj.letters as Array<{ key?: unknown; count?: unknown }>)
          .filter(
            (l): l is { key: string; count: number } =>
              typeof l?.key === "string" && typeof l?.count === "number"
          )
          .map((l) => ({ key: l.key, count: l.count }))
      : [];

    const page = typeof indexObj.page === "number" ? indexObj.page : null;
    const perPage =
      typeof indexObj.per_page === "number" ? indexObj.per_page : null;
    const totalComics =
      typeof indexObj.total === "number" ? indexObj.total : null;
    const totalAll =
      typeof indexObj.total_all === "number" ? indexObj.total_all : totalComics;
    const totalPages =
      totalComics && perPage
        ? Math.max(1, Math.ceil(totalComics / perPage))
        : null;

    return {
      comics,
      page,
      perPage,
      totalComics,
      totalAll,
      totalPages,
      letters,
    };
  }

  return null;
}

function parseHtmlFallback(html: string): ComicItem[] {
  const $ = cheerio.load(html);
  const comics: ComicItem[] = [];
  const seen = new Set<string>();

  $("a[href]").each((_, el) => {
    const anchor = $(el);
    const url = absoluteUrl(anchor.attr("href"));
    if (!url) return;

    const pathname = new URL(url).pathname;
    const slugMatch = pathname.match(
      /^\/(?:manga|manhwa|manhua|komik)\/([^/]+)\/?$/i
    );
    if (!slugMatch || seen.has(url)) return;

    const container = anchor.closest("li, article").first().length
      ? anchor.closest("li, article").first()
      : anchor.parent().parent();
    const img = container.find("img").first();
    const src =
      img.attr("src") ||
      img.attr("data-src") ||
      img.attr("data-lazy-src") ||
      null;
    const title = cleanTitle(
      anchor.attr("title") ||
        img.attr("alt") ||
        container.find("h2, h3, h4").first().text() ||
        anchor.text() ||
        ""
    );
    if (!title) return;

    const cardText = container.text().replace(/\s+/g, " ").trim();
    const typeMatch = cardText.match(/\b(Manhwa|Manhua|Manga|Komik)\b/i);
    const chapterMatch = cardText.match(/(?:Chapter|Ch\.?)\s*[\d.]+/i);
    const timeEl = container.find("time").first();

    seen.add(url);
    comics.push({
      id: null,
      title,
      slug: slugMatch[1],
      url,
      thumbnail: absoluteUrl(src),
      type: typeMatch?.[1] ?? null,
      status: null,
      genres: [],
      latest_chapter: chapterMatch?.[0] ?? null,
      updated_at: timeEl.attr("datetime") ?? null,
      updated_text: timeEl.text().trim() || null,
    });
  });

  return comics;
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const page = Math.max(1, Math.min(1000, Number(params.get("page")) || 1));
    const letter = (params.get("letter") || "").trim();
    const genre = (params.get("genre") || "").trim();
    const status = (params.get("status") || "").trim();
    const type = (params.get("type") || "").trim();
    const q = (params.get("q") || "").trim();

    const dataUrl = new URL(`${AZ_PATH}/__data.json`, BASE_URL);
    const pageUrl = new URL(AZ_PATH, BASE_URL);

    for (const target of [dataUrl, pageUrl]) {
      if (page > 1) target.searchParams.set("page", String(page));
      if (letter) target.searchParams.set("letter", letter);
      if (genre) target.searchParams.set("genre", genre);
      if (status) target.searchParams.set("status", status);
      if (type) target.searchParams.set("type", type);
      if (q) target.searchParams.set("q", q);
    }

    const candidates = [dataUrl, pageUrl];
    let lastStatus: number | null = null;
    let lastHtml = "";
    let usedUrl = pageUrl.href;

    for (const urlObj of candidates) {
      usedUrl = urlObj.href;
      const res = await fetch(urlObj.href, {
        headers: HEADERS,
        signal: AbortSignal.timeout(20000),
        cache: "no-store",
      });

      lastStatus = res.status;
      if (!res.ok) continue;

      const bodyText = await res.text();
      const contentType = res.headers.get("content-type") || "";

      if (
        contentType.includes("application/json") ||
        bodyText.trim().startsWith("{")
      ) {
        try {
          const json = JSON.parse(bodyText);
          const parsed = parseSvelteAzPayload(json);
          if (parsed && parsed.comics.length > 0) {
            const currentPage = parsed.page ?? page;
            const totalPages = parsed.totalPages;

            return response({
              source: "Komiku",
              url: usedUrl,
              category: "a-z",
              category_name: "Daftar Komik A-Z",
              filters: {
                letter: letter || null,
                genre: genre || null,
                status: status || null,
                type: type || null,
                q: q || null,
              },
              letters: parsed.letters,
              pagination: {
                current_page: currentPage,
                requested_page: page,
                per_page: parsed.perPage,
                total_pages: totalPages,
                total_comics: parsed.totalComics,
                total_all: parsed.totalAll,
                has_next_page:
                  totalPages !== null ? currentPage < totalPages : null,
                has_previous_page: currentPage > 1,
              },
              comics: parsed.comics,
              count: parsed.comics.length,
              scraped_at: new Date().toISOString(),
            });
          }
        } catch {
          // Lanjut ke fallback HTML
        }
      }

      lastHtml = bodyText;
      const htmlComics = parseHtmlFallback(bodyText);
      if (htmlComics.length > 0) {
        return response({
          source: "Komiku",
          url: usedUrl,
          category: "a-z",
          category_name: "Daftar Komik A-Z",
          filters: {
            letter: letter || null,
            genre: genre || null,
            status: status || null,
            type: type || null,
            q: q || null,
          },
          letters: [],
          pagination: {
            current_page: page,
            requested_page: page,
            per_page: null,
            total_pages: null,
            total_comics: null,
            total_all: null,
            has_next_page: null,
            has_previous_page: page > 1,
          },
          comics: htmlComics,
          count: htmlComics.length,
          scraped_at: new Date().toISOString(),
        });
      }
    }

    if (lastStatus && lastStatus >= 400) {
      return response(
        { source: usedUrl, category: "a-z", page },
        502,
        `Komiku merespons HTTP ${lastStatus}.`
      );
    }

    const $ = cheerio.load(lastHtml);
    return response(
      {
        source: usedUrl,
        category: "a-z",
        page,
        diagnostics: {
          html_length: lastHtml.length,
          page_title: $("title").text().trim() || null,
          page_heading: $("h1").first().text().trim() || null,
          is_svelte_shell: lastHtml.includes("__sveltekit"),
        },
        comics: [],
        count: 0,
      },
      502,
      "Data daftar A-Z tidak ditemukan pada respons HTML maupun payload SvelteKit."
    );
  } catch (error) {
    console.error("[KaaLz Komiku Pustaka A-Z]", error);
    return response(
      { source: BASE_URL + "pustaka/a-z" },
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan internal."
    );
  }
}