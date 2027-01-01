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

type SvelteNode = {
  type?: string;
  data?: unknown[];
};

type RankedComic = {
  rank: number;
  id: number | string | null;
  title: string | null;
  slug: string | null;
  url: string | null;
  thumbnail: string | null;
  type: string | null;
  status: string | null;
  genres: string[];
  latest_chapter: string | null;
  views: number | string | null;
  views_total: number | string | null;
  rating_avg: number | string | null;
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

function extractComicListFromObject(root: Record<string, unknown>): unknown[] {
  const candidates: unknown[] = [];

  if (Array.isArray(root.ranks)) candidates.push(...root.ranks);
  if (Array.isArray(root.ranking)) candidates.push(...root.ranking);
  if (Array.isArray(root.items)) candidates.push(...root.items);

  for (const val of Object.values(root)) {
    if (val && typeof val === "object" && !Array.isArray(val)) {
      const sub = val as Record<string, unknown>;
      if (Array.isArray(sub.items)) candidates.push(...sub.items);
      if (Array.isArray(sub.list)) candidates.push(...sub.list);
    }
  }

  return candidates;
}

function parseSvelteRankingPayload(payload: unknown): {
  comics: RankedComic[];
  period: string | null;
} | null {
  if (!payload || typeof payload !== "object") return null;
  const nodes = (payload as { nodes?: SvelteNode[] }).nodes;
  if (!Array.isArray(nodes)) return null;

  for (const node of nodes) {
    if (!Array.isArray(node?.data) || node.data.length === 0) continue;
    const resolve = createResolver(node.data);
    const resolvedRoot = resolve(0);
    if (!resolvedRoot || typeof resolvedRoot !== "object") continue;

    const rootObj = resolvedRoot as Record<string, unknown>;
    const rankingObj =
      rootObj.ranking && typeof rootObj.ranking === "object"
        ? (rootObj.ranking as Record<string, unknown>)
        : rootObj;

    const rawList = Array.isArray(rankingObj.items)
      ? rankingObj.items
      : extractComicListFromObject(rankingObj);

    if (!Array.isArray(rawList) || rawList.length === 0) continue;

    const comics: RankedComic[] = [];
    for (const entry of rawList) {
      if (!entry || typeof entry !== "object") continue;
      const wrapper = entry as Record<string, unknown>;
      const comicObj =
        wrapper.comic && typeof wrapper.comic === "object"
          ? (wrapper.comic as Record<string, unknown>)
          : wrapper;

      const slug =
        typeof comicObj.slug === "string" ? comicObj.slug : null;
      const rawTitle =
        typeof comicObj.title === "string" ? comicObj.title : null;
      const title = rawTitle ? cleanTitle(rawTitle) : null;
      if (!title && !slug) continue;

      const genres = Array.isArray(comicObj.genres)
        ? (comicObj.genres as Array<{ name?: string }>)
            .map((g) => g?.name)
            .filter((g): g is string => Boolean(g))
        : [];
      const typeObj = comicObj.type as { name?: string } | undefined;
      const statusObj = comicObj.status as { name?: string } | undefined;
      const latestObj = comicObj.latest_chapter as
        | { number?: number | string }
        | undefined;
      const statsObj = comicObj.stats as
        | { views_total?: number | string; rating_avg?: number | string }
        | undefined;

      const rankVal =
        typeof wrapper.rank === "number"
          ? wrapper.rank
          : typeof comicObj.rank === "number"
            ? comicObj.rank
            : comics.length + 1;

      const periodViews =
        wrapper.views !== undefined && wrapper.views !== null
          ? (wrapper.views as number | string)
          : null;

      comics.push({
        rank: rankVal,
        id:
          typeof comicObj.id === "number" || typeof comicObj.id === "string"
            ? comicObj.id
            : null,
        title,
        slug,
        url: slug ? absoluteUrl(`/manga/${slug}`) : null,
        thumbnail:
          typeof comicObj.thumbnail === "string"
            ? absoluteUrl(comicObj.thumbnail)
            : null,
        type: typeObj?.name ?? null,
        status: statusObj?.name ?? null,
        genres,
        latest_chapter:
          latestObj?.number !== undefined && latestObj?.number !== null
            ? `Ch. ${latestObj.number}`
            : null,
        views: periodViews,
        views_total: statsObj?.views_total ?? periodViews,
        rating_avg: statsObj?.rating_avg ?? null,
      });
    }

    if (comics.length > 0) {
      return {
        comics,
        period:
          typeof rankingObj.period === "string" ? rankingObj.period : null,
      };
    }
  }

  return null;
}

function parseHtmlRankingFallback(html: string): RankedComic[] {
  const $ = cheerio.load(html);
  const comics: RankedComic[] = [];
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

    seen.add(url);
    comics.push({
      rank: comics.length + 1,
      id: null,
      title,
      slug: slugMatch[1],
      url,
      thumbnail: absoluteUrl(src),
      type: typeMatch?.[1] ?? null,
      status: null,
      genres: [],
      latest_chapter: chapterMatch?.[0] ?? null,
      views: null,
      views_total: null,
      rating_avg: null,
    });
  });

  return comics;
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const period = (params.get("period") || "").trim();
    const sort = (params.get("sort") || "").trim();
    const type = (params.get("type") || "").trim();
    const genre = (params.get("genre") || "").trim();

    const basePath = period
      ? `/ranking/${encodeURIComponent(period)}`
      : "/ranking";

    const dataUrl = new URL(`${basePath}/__data.json`, BASE_URL);
    const pageUrl = new URL(basePath, BASE_URL);

    for (const target of [dataUrl, pageUrl]) {
      if (sort) target.searchParams.set("sort", sort);
      if (type) target.searchParams.set("type", type);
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
          const parsed = parseSvelteRankingPayload(json);
          if (parsed && parsed.comics.length > 0) {
            return response({
              source: "Komiku",
              url: usedUrl,
              period: parsed.period || period || "default",
              sort: sort || "default",
              type: type || null,
              genre: genre || null,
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
      const htmlComics = parseHtmlRankingFallback(bodyText);
      if (htmlComics.length > 0) {
        return response({
          source: "Komiku",
          url: usedUrl,
          period: period || "default",
          sort: sort || "default",
          type: type || null,
          genre: genre || null,
          comics: htmlComics,
          count: htmlComics.length,
          scraped_at: new Date().toISOString(),
        });
      }
    }

    if (lastStatus && lastStatus >= 400) {
      return response(
        { source: usedUrl, period: period || null, sort: sort || null },
        502,
        `Komiku merespons HTTP ${lastStatus}.`
      );
    }

    const $ = cheerio.load(lastHtml);
    return response(
      {
        source: usedUrl,
        period: period || null,
        sort: sort || null,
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
      "Data peringkat tidak ditemukan pada respons HTML maupun payload SvelteKit."
    );
  } catch (error) {
    console.error("[KaaLz Komiku Ranking]", error);
    return response(
      { source: BASE_URL + "ranking" },
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan internal."
    );
  }
}