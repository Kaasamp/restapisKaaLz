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

type ChapterItem = {
  id: number | string | null;
  number: string | number | null;
  title: string | null;
  slug: string | null;
  url: string | null;
  published_at: string | null;
  is_premium: boolean | null;
};

type ComicDetail = {
  id: number | string | null;
  title: string | null;
  alternative_title: string | null;
  slug: string | null;
  url: string | null;
  thumbnail: string | null;
  synopsis: string | null;
  type: string | null;
  status: string | null;
  author: string | null;
  artist: string | null;
  genres: string[];
  stats: {
    views_total: number | string | null;
    rating_avg: number | string | null;
    chapter_count: number | string | null;
    bookmarks_count: number | string | null;
  };
  latest_chapter: string | null;
  chapters: ChapterItem[];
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

function cleanSynopsis(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function extractSlugFromInput(rawSlug: string, rawUrl: string): string | null {
  const cleanedSlug = rawSlug.trim().replace(/^\/+|\/+$/g, "");
  if (cleanedSlug) {
    const match = cleanedSlug.match(/^(?:manga|manhwa|manhua|komik)\/(.+)$/i);
    return match ? match[1] : cleanedSlug;
  }

  if (rawUrl.trim()) {
    try {
      const parsed = new URL(rawUrl.trim(), BASE_URL);
      const match = parsed.pathname.match(
        /^\/(?:manga|manhwa|manhua|komik)\/([^/]+)\/?$/i
      );
      if (match) return match[1];
    } catch {
      return null;
    }
  }

  return null;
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

function extractName(val: unknown): string | null {
  if (typeof val === "string") return val.trim() || null;
  if (val && typeof val === "object") {
    const obj = val as { name?: unknown; title?: unknown; label?: unknown };
    if (typeof obj.name === "string") return obj.name.trim() || null;
    if (typeof obj.title === "string") return obj.title.trim() || null;
    if (typeof obj.label === "string") return obj.label.trim() || null;
  }
  return null;
}

function mapChaptersList(
  rawChapters: unknown,
  comicSlug: string | null
): ChapterItem[] {
  if (!Array.isArray(rawChapters)) return [];

  const chapters: ChapterItem[] = [];
  for (const item of rawChapters) {
    if (!item || typeof item !== "object") continue;
    const ch = item as Record<string, unknown>;
    const chSlug = typeof ch.slug === "string" ? ch.slug : null;
    const num =
      typeof ch.number === "number" || typeof ch.number === "string"
        ? ch.number
        : null;
    const title =
      typeof ch.title === "string" && ch.title.trim()
        ? ch.title.trim()
        : num !== null
          ? `Chapter ${num}`
          : null;

    let chUrl = typeof ch.url === "string" ? absoluteUrl(ch.url) : null;
    if (!chUrl && comicSlug && chSlug) {
      chUrl = absoluteUrl(`/manga/${comicSlug}/${chSlug}`);
    } else if (!chUrl && comicSlug && num !== null) {
      chUrl = absoluteUrl(`/manga/${comicSlug}/chapter-${num}`);
    }

    if (!title && !chSlug && num === null) continue;

    chapters.push({
      id:
        typeof ch.id === "number" || typeof ch.id === "string" ? ch.id : null,
      number: num,
      title,
      slug: chSlug,
      url: chUrl,
      published_at:
        typeof ch.published_at === "string" ? ch.published_at : null,
      is_premium: typeof ch.is_premium === "boolean" ? ch.is_premium : null,
    });
  }

  return chapters;
}

function findComicObject(
  root: Record<string, unknown>
): Record<string, unknown> | null {
  const keys = ["comic", "manga", "detail", "item", "data"];
  for (const key of keys) {
    const candidate = root[key];
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      const obj = candidate as Record<string, unknown>;
      if (typeof obj.title === "string" || typeof obj.slug === "string") {
        return obj;
      }
    }
  }

  if (typeof root.title === "string" || typeof root.slug === "string") {
    return root;
  }

  for (const val of Object.values(root)) {
    if (val && typeof val === "object" && !Array.isArray(val)) {
      const obj = val as Record<string, unknown>;
      if (typeof obj.title === "string" && typeof obj.slug === "string") {
        return obj;
      }
    }
  }

  return null;
}

function parseSvelteDetailPayload(
  payload: unknown,
  fallbackSlug: string
): ComicDetail | null {
  if (!payload || typeof payload !== "object") return null;
  const nodes = (payload as { nodes?: SvelteNode[] }).nodes;
  if (!Array.isArray(nodes)) return null;

  for (const node of nodes) {
    if (!Array.isArray(node?.data) || node.data.length === 0) continue;
    const resolve = createResolver(node.data);
    const resolvedRoot = resolve(0) as Record<string, unknown> | null;
    if (!resolvedRoot || typeof resolvedRoot !== "object") continue;

    const comicObj = findComicObject(resolvedRoot);
    if (!comicObj) continue;

    const slug =
      typeof comicObj.slug === "string" && comicObj.slug
        ? comicObj.slug
        : fallbackSlug;
    const rawTitle =
      typeof comicObj.title === "string" ? comicObj.title : null;
    const title = rawTitle ? cleanTitle(rawTitle) : null;
    if (!title && !slug) continue;

    const altTitleRaw =
      comicObj.alternative_title ?? comicObj.alt_title ?? comicObj.subtitle;
    const alternativeTitle =
      typeof altTitleRaw === "string" && altTitleRaw.trim()
        ? cleanTitle(altTitleRaw)
        : null;

    const synopsisRaw =
      comicObj.synopsis ?? comicObj.description ?? comicObj.summary;
    const synopsis =
      typeof synopsisRaw === "string" && synopsisRaw.trim()
        ? cleanSynopsis(synopsisRaw)
        : null;

    const genres = Array.isArray(comicObj.genres)
      ? (comicObj.genres as unknown[])
          .map((g) => extractName(g))
          .filter((g): g is string => Boolean(g))
      : [];

    const authorsArr = Array.isArray(comicObj.authors)
      ? (comicObj.authors as unknown[])
          .map((a) => extractName(a))
          .filter((a): a is string => Boolean(a))
      : [];
    const author =
      extractName(comicObj.author) ||
      (authorsArr.length > 0 ? authorsArr.join(", ") : null);

    const artistsArr = Array.isArray(comicObj.artists)
      ? (comicObj.artists as unknown[])
          .map((a) => extractName(a))
          .filter((a): a is string => Boolean(a))
      : [];
    const artist =
      extractName(comicObj.artist) ||
      (artistsArr.length > 0 ? artistsArr.join(", ") : null);

    const statsObj =
      comicObj.stats && typeof comicObj.stats === "object"
        ? (comicObj.stats as Record<string, unknown>)
        : {};

    const rawChapters =
      resolvedRoot.chapters ?? comicObj.chapters ?? comicObj.chapter_list ?? [];
    const chapters = mapChaptersList(rawChapters, slug);

    const latestObj =
      comicObj.latest_chapter && typeof comicObj.latest_chapter === "object"
        ? (comicObj.latest_chapter as { number?: number | string })
        : null;

    const latestChapter =
      latestObj?.number !== undefined && latestObj?.number !== null
        ? `Ch. ${latestObj.number}`
        : chapters.length > 0 && chapters[0].number !== null
          ? `Ch. ${chapters[0].number}`
          : null;

    return {
      id:
        typeof comicObj.id === "number" || typeof comicObj.id === "string"
          ? comicObj.id
          : null,
      title,
      alternative_title: alternativeTitle,
      slug,
      url: absoluteUrl(`/manga/${slug}`),
      thumbnail: extractThumbnailUrl(
        comicObj.thumbnail ?? comicObj.cover ?? comicObj.image
      ),
      synopsis,
      type: extractName(comicObj.type),
      status: extractName(comicObj.status),
      author,
      artist,
      genres,
      stats: {
        views_total:
          (statsObj.views_total as number | string | undefined) ?? null,
        rating_avg:
          (statsObj.rating_avg as number | string | undefined) ?? null,
        chapter_count:
          (statsObj.chapter_count as number | string | undefined) ??
          (chapters.length > 0 ? chapters.length : null),
        bookmarks_count:
          (statsObj.bookmarks_count as number | string | undefined) ?? null,
      },
      latest_chapter: latestChapter,
      chapters,
    };
  }

  return null;
}

function parseHtmlDetailFallback(
  html: string,
  fallbackSlug: string
): ComicDetail | null {
  const $ = cheerio.load(html);
  const rawTitle =
    $("h1").first().text().trim() ||
    $('meta[property="og:title"]').attr("content") ||
    $("title").text().trim() ||
    "";
  const title = cleanTitle(rawTitle);
  if (!title) return null;

  const synopsisRaw =
    $('meta[name="description"]').attr("content") ||
    $('meta[property="og:description"]').attr("content") ||
    $('[class*="synopsis"], [class*="description"], [id*="synopsis"]')
      .first()
      .text()
      .trim() ||
    "";

  const ogImage =
    $('meta[property="og:image"]').attr("content") ||
    $("main img, article img, img").first().attr("src") ||
    null;

  const genres: string[] = [];
  const seenGenres = new Set<string>();
  $('a[href*="/genre/"], a[href*="/taxonomy/genre/"]').each((_, el) => {
    const name = $(el).text().trim();
    if (name && !seenGenres.has(name.toLowerCase())) {
      seenGenres.add(name.toLowerCase());
      genres.push(name);
    }
  });

  const chapters: ChapterItem[] = [];
  const seenChapterUrls = new Set<string>();
  $("a[href]").each((_, el) => {
    const anchor = $(el);
    const href = anchor.attr("href");
    const fullUrl = absoluteUrl(href);
    if (!fullUrl || seenChapterUrls.has(fullUrl)) return;

    const pathname = new URL(fullUrl).pathname;
    if (
      pathname.includes(`/manga/${fallbackSlug}/`) ||
      /chapter[-_\s]*[\d.]+/i.test(pathname)
    ) {
      const text = anchor.text().replace(/\s+/g, " ").trim();
      const numMatch =
        pathname.match(/chapter[-_\s]*([\d.]+)/i) ||
        text.match(/(?:Chapter|Ch\.?)\s*([\d.]+)/i);
      seenChapterUrls.add(fullUrl);
      chapters.push({
        id: null,
        number: numMatch?.[1] ?? null,
        title: text || (numMatch?.[1] ? `Chapter ${numMatch[1]}` : null),
        slug: pathname.split("/").filter(Boolean).pop() ?? null,
        url: fullUrl,
        published_at: null,
        is_premium: null,
      });
    }
  });

  return {
    id: null,
    title,
    alternative_title: null,
    slug: fallbackSlug,
    url: absoluteUrl(`/manga/${fallbackSlug}`),
    thumbnail: absoluteUrl(ogImage),
    synopsis: synopsisRaw ? cleanSynopsis(synopsisRaw) : null,
    type: null,
    status: null,
    author: null,
    artist: null,
    genres,
    stats: {
      views_total: null,
      rating_avg: null,
      chapter_count: chapters.length > 0 ? chapters.length : null,
      bookmarks_count: null,
    },
    latest_chapter:
      chapters.length > 0 && chapters[0].number !== null
        ? `Ch. ${chapters[0].number}`
        : null,
    chapters,
  };
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const rawSlug = params.get("slug") || "";
    const rawUrl = params.get("url") || "";
    const slug = extractSlugFromInput(rawSlug, rawUrl);

    if (!slug) {
      return response(
        { slug: null, url: rawUrl || null },
        400,
        "Parameter `slug` atau `url` komik wajib diisi."
      );
    }

    const basePath = `/manga/${encodeURIComponent(slug)}`;
    const dataUrl = new URL(`${basePath}/__data.json`, BASE_URL);
    const pageUrl = new URL(basePath, BASE_URL);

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
          const parsed = parseSvelteDetailPayload(json, slug);
          if (parsed) {
            return response({
              source: "Komiku",
              url: usedUrl,
              comic: parsed,
              chapters_count: parsed.chapters.length,
              scraped_at: new Date().toISOString(),
            });
          }
        } catch {
          // Lanjut ke fallback HTML
        }
      }

      lastHtml = bodyText;
      const htmlDetail = parseHtmlDetailFallback(bodyText, slug);
      if (htmlDetail) {
        return response({
          source: "Komiku",
          url: usedUrl,
          comic: htmlDetail,
          chapters_count: htmlDetail.chapters.length,
          scraped_at: new Date().toISOString(),
        });
      }
    }

    if (lastStatus && lastStatus >= 400) {
      return response(
        { source: usedUrl, slug },
        502,
        `Komiku merespons HTTP ${lastStatus}.`
      );
    }

    const $ = cheerio.load(lastHtml);
    return response(
      {
        source: usedUrl,
        slug,
        diagnostics: {
          html_length: lastHtml.length,
          page_title: $("title").text().trim() || null,
          page_heading: $("h1").first().text().trim() || null,
          is_svelte_shell: lastHtml.includes("__sveltekit"),
        },
        comic: null,
      },
      502,
      "Detail komik tidak ditemukan pada respons HTML maupun payload SvelteKit."
    );
  } catch (error) {
    console.error("[KaaLz Komiku Detail]", error);
    return response(
      { source: BASE_URL + "manga" },
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan internal."
    );
  }
}