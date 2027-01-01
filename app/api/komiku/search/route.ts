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

const SEARCH_PATH = "/search";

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
    const preferredOrder = [
      "w640",
      "w601",
      "w600",
      "w512",
      "w509",
      "w320",
      "w295",
      "w282",
      "w180",
    ];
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

function mapComicEntry(entry: Record<string, unknown>): ComicItem | null {
  const comicObj =
    entry.comic && typeof entry.comic === "object"
      ? (entry.comic as Record<string, unknown>)
      : entry;

  const slug = typeof comicObj.slug === "string" ? comicObj.slug : null;
  const rawTitle = typeof comicObj.title === "string" ? comicObj.title : null;
  const title = rawTitle ? cleanTitle(rawTitle) : null;
  if (!title && !slug) return null;

  const genres = Array.isArray(comicObj.genres)
    ? (comicObj.genres as Array<{ name?: string }>)
        .map((g) => g?.name)
        .filter((g): g is string => Boolean(g))
    : [];
  const typeObj = comicObj.type as { name?: string } | undefined;
  const statusObj = comicObj.status as { name?: string } | undefined;
  const latestObj = comicObj.latest_chapter as
    | { number?: number | string; published_at?: string }
    | undefined;

  const url = slug ? absoluteUrl(`/manga/${slug}`) : null;
  if (!title || !url) return null;

  return {
    id:
      typeof comicObj.id === "number" || typeof comicObj.id === "string"
        ? comicObj.id
        : null,
    title,
    slug,
    url,
    thumbnail: extractThumbnailUrl(comicObj.thumbnail),
    type: typeObj?.name ?? null,
    status: statusObj?.name ?? null,
    genres,
    latest_chapter:
      latestObj?.number !== undefined && latestObj?.number !== null
        ? `Ch. ${latestObj.number}`
        : null,
    updated_at:
      latestObj?.published_at ??
      (typeof comicObj.published_at === "string"
        ? comicObj.published_at
        : null),
    updated_text: null,
  };
}

function findCollectionObject(
  root: Record<string, unknown>
): Record<string, unknown> | null {
  const priorityKeys = ["search", "results", "listing", "index", "data"];
  for (const key of priorityKeys) {
    const val = root[key];
    if (val && typeof val === "object" && !Array.isArray(val)) {
      const obj = val as Record<string, unknown>;
      if (Array.isArray(obj.items) || Array.isArray(obj.results)) {
        return obj;
      }
    }
  }

  if (Array.isArray(root.items) || Array.isArray(root.results)) {
    return root;
  }

  for (const val of Object.values(root)) {
    if (val && typeof val === "object" && !Array.isArray(val)) {
      const obj = val as Record<string, unknown>;
      if (Array.isArray(obj.items) || Array.isArray(obj.results)) {
        return obj;
      }
    }
  }

  return null;
}

function parseSvelteSearchPayload(payload: unknown): {
  comics: ComicItem[];
  page: number | null;
  perPage: number | null;
  totalComics: number | null;
  totalPages: number | null;
} | null {
  if (!payload || typeof payload !== "object") return null;
  const nodes = (payload as { nodes?: SvelteNode[] }).nodes;
  if (!Array.isArray(nodes)) return null;

  for (const node of nodes) {
    if (!Array.isArray(node?.data) || node.data.length === 0) continue;
    const resolve = createResolver(node.data);
    const resolvedRoot = resolve(0) as Record<string, unknown> | null;
    if (!resolvedRoot || typeof resolvedRoot !== "object") continue;

    const collection = findCollectionObject(resolvedRoot);
    if (!collection) continue;

    const rawItems = Array.isArray(collection.items)
      ? collection.items
      : Array.isArray(collection.results)
        ? collection.results
        : null;
    if (!rawItems) continue;

    const comics: ComicItem[] = [];
    for (const entry of rawItems) {
      if (!entry || typeof entry !== "object") continue;
      const mapped = mapComicEntry(entry as Record<string, unknown>);
      if (mapped) comics.push(mapped);
    }

    if (comics.length > 0) {
      const page =
        typeof collection.page === "number" ? collection.page : null;
      const perPage =
        typeof collection.per_page === "number" ? collection.per_page : null;
      const totalComics =
        typeof collection.total === "number" ? collection.total : null;
      const totalPages =
        totalComics && perPage
          ? Math.max(1, Math.ceil(totalComics / perPage))
          : null;

      return { comics, page, perPage, totalComics, totalPages };
    }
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
    const q = (params.get("q") || "").trim();
    const page = Math.max(1, Math.min(1000, Number(params.get("page")) || 1));
    const type = (params.get("type") || "").trim();
    const status = (params.get("status") || "").trim();
    const genre = (params.get("genre") || "").trim();

    if (!q) {
      return response(
        { query: null, page },
        400,
        "Parameter query `q` wajib diisi."
      );
    }

    const dataUrl = new URL(`${SEARCH_PATH}/__data.json`, BASE_URL);
    const pageUrl = new URL(SEARCH_PATH, BASE_URL);

    for (const target of [dataUrl, pageUrl]) {
      target.searchParams.set("q", q);
      if (page > 1) target.searchParams.set("page", String(page));
      if (type) target.searchParams.set("type", type);
      if (status) target.searchParams.set("status", status);
      if (genre) target.searchParams.set("genre", genre);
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
          const parsed = parseSvelteSearchPayload(json);
          if (parsed && parsed.comics.length > 0) {
            const currentPage = parsed.page ?? page;
            const totalPages = parsed.totalPages;

            return response({
              source: "Komiku",
              url: usedUrl,
              query: q,
              filters: {
                type: type || null,
                status: status || null,
                genre: genre || null,
              },
              pagination: {
                current_page: currentPage,
                requested_page: page,
                per_page: parsed.perPage,
                total_pages: totalPages,
                total_comics: parsed.totalComics,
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
          query: q,
          filters: {
            type: type || null,
            status: status || null,
            genre: genre || null,
          },
          pagination: {
            current_page: page,
            requested_page: page,
            per_page: null,
            total_pages: null,
            total_comics: null,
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
        { source: usedUrl, query: q, page },
        502,
        `Komiku merespons HTTP ${lastStatus}.`
      );
    }

    const $ = cheerio.load(lastHtml);
    return response(
      {
        source: usedUrl,
        query: q,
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
      "Data hasil pencarian tidak ditemukan pada respons HTML maupun payload SvelteKit."
    );
  } catch (error) {
    console.error("[KaaLz Komiku Search]", error);
    return response(
      { source: BASE_URL + "search" },
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan internal."
    );
  }
}