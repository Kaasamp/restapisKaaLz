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

type ChapterPageImage = {
  page: number;
  url: string;
  width: number | null;
  height: number | null;
};

type ChapterNavLink = {
  slug: string | null;
  url: string | null;
};

type ChapterDetail = {
  id: number | string | null;
  title: string | null;
  comic_title: string | null;
  comic_slug: string | null;
  comic_url: string | null;
  number: string | number | null;
  slug: string;
  url: string;
  published_at: string | null;
  images: ChapterPageImage[];
  prev_chapter: ChapterNavLink | null;
  next_chapter: ChapterNavLink | null;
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

function sanitizeRedirectLocation(rawLocation: string): string {
  const trimmed = rawLocation.trim();
  const bracketIdx = trimmed.indexOf("](");
  return (bracketIdx >= 0 ? trimmed.slice(0, bracketIdx) : trimmed).trim();
}

function cleanTitle(value: string): string {
  return value
    .replace(/^Komik\s+/i, "")
    .replace(/\s+Bahasa Indonesia\s*-\s*Baca Online Gratis.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSlugFromInput(rawSlug: string, rawUrl: string): string | null {
  const cleanedSlug = rawSlug.trim().replace(/^\/+|\/+$/g, "");
  if (cleanedSlug) {
    const match = cleanedSlug.match(/^(?:manga|manhwa|manhua|komik)\/(.+)$/i);
    return match ? match[1].replace(/\/+$/, "") : cleanedSlug;
  }

  if (rawUrl.trim()) {
    try {
      const parsed = new URL(rawUrl.trim(), BASE_URL);
      const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
      if (!cleanPath) return null;
      const match = cleanPath.match(/^(?:manga|manhwa|manhua|komik)\/(.+)$/i);
      return match ? match[1] : cleanPath;
    } catch {
      return null;
    }
  }

  return null;
}

function extractImageUrl(img: unknown): {
  url: string | null;
  width: number | null;
  height: number | null;
} {
  if (typeof img === "string") {
    return { url: absoluteUrl(img), width: null, height: null };
  }
  if (!img || typeof img !== "object") {
    return { url: null, width: null, height: null };
  }

  const obj = img as {
    url?: unknown;
    src?: unknown;
    image?: unknown;
    path?: unknown;
    width?: unknown;
    height?: unknown;
    variants?: Record<string, unknown>;
  };

  const width = typeof obj.width === "number" ? obj.width : null;
  const height = typeof obj.height === "number" ? obj.height : null;

  for (const field of [obj.url, obj.src, obj.image, obj.path]) {
    if (typeof field === "string" && field.trim()) {
      return { url: absoluteUrl(field), width, height };
    }
  }

  if (obj.variants && typeof obj.variants === "object") {
    const preferredOrder = [
      "original",
      "w1200",
      "w1024",
      "w800",
      "w640",
      "w512",
    ];
    for (const key of preferredOrder) {
      const val = obj.variants[key];
      if (typeof val === "string") {
        return { url: absoluteUrl(val), width, height };
      }
    }
    for (const val of Object.values(obj.variants)) {
      if (typeof val === "string") {
        return { url: absoluteUrl(val), width, height };
      }
    }
  }

  return { url: null, width, height };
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

function buildChapterFullSlug(
  comicSlug: string | null,
  rawChapterSlug: string | null,
  fallbackSlug: string
): string {
  const baseSlug = rawChapterSlug?.trim() || fallbackSlug;
  if (!comicSlug) return baseSlug;
  if (baseSlug === comicSlug || baseSlug.startsWith(`${comicSlug}-`)) {
    return baseSlug;
  }
  return `${comicSlug}-${baseSlug}`;
}

function normalizeNavLink(
  val: unknown,
  comicSlug: string | null
): ChapterNavLink | null {
  if (!val) return null;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const parsed = new URL(trimmed);
      const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
      return {
        slug: cleanPath || null,
        url: parsed.href,
      };
    }
    const cleanPath = trimmed.replace(/^\/+|\/+$/g, "");
    const fullSlug = buildChapterFullSlug(comicSlug, cleanPath, cleanPath);
    return {
      slug: fullSlug || null,
      url: absoluteUrl(`/${fullSlug}`),
    };
  }
  if (typeof val === "object") {
    const obj = val as { slug?: unknown; url?: unknown; href?: unknown };
    const rawUrl =
      typeof obj.url === "string"
        ? obj.url
        : typeof obj.href === "string"
          ? obj.href
          : null;

    if (
      rawUrl &&
      (rawUrl.startsWith("http://") || rawUrl.startsWith("https://"))
    ) {
      const parsed = new URL(rawUrl);
      const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, "");
      const slug =
        typeof obj.slug === "string" && obj.slug
          ? buildChapterFullSlug(comicSlug, obj.slug, cleanPath)
          : cleanPath || null;
      return { slug, url: parsed.href };
    }

    const rawSlugVal =
      typeof obj.slug === "string" && obj.slug
        ? obj.slug.replace(/^\/+|\/+$/g, "")
        : rawUrl
          ? rawUrl.replace(/^\/+|\/+$/g, "")
          : null;

    if (!rawSlugVal) return null;
    const fullSlug = buildChapterFullSlug(comicSlug, rawSlugVal, rawSlugVal);
    return {
      slug: fullSlug,
      url: absoluteUrl(`/${fullSlug}`),
    };
  }
  return null;
}

function findChapterObject(
  root: Record<string, unknown>
): Record<string, unknown> | null {
  const keys = ["chapter", "data", "detail", "item"];
  for (const key of keys) {
    const candidate = root[key];
    if (
      candidate &&
      typeof candidate === "object" &&
      !Array.isArray(candidate)
    ) {
      const obj = candidate as Record<string, unknown>;
      if (
        Array.isArray(obj.images) ||
        Array.isArray(obj.pages) ||
        Array.isArray(obj.frames) ||
        Array.isArray(obj.chapter_frames) ||
        Array.isArray(obj.panels) ||
        typeof obj.number === "number" ||
        typeof obj.number === "string"
      ) {
        return obj;
      }
    }
  }

  if (
    Array.isArray(root.images) ||
    Array.isArray(root.pages) ||
    Array.isArray(root.frames) ||
    Array.isArray(root.chapter_frames)
  ) {
    return root;
  }

  return null;
}

function pickImagesArray(
  chapterObj: Record<string, unknown>,
  resolvedRoot: Record<string, unknown>
): unknown[] {
  const candidates = [
    chapterObj.images,
    chapterObj.pages,
    chapterObj.frames,
    chapterObj.chapter_frames,
    chapterObj.panels,
    chapterObj.media,
    chapterObj.files,
    resolvedRoot.images,
    resolvedRoot.pages,
    resolvedRoot.frames,
    resolvedRoot.chapter_frames,
  ];

  for (const cand of candidates) {
    if (Array.isArray(cand) && cand.length > 0) {
      return cand;
    }
  }

  return [];
}

function parseSvelteChapterPayload(
  payload: unknown,
  fallbackSlug: string
): ChapterDetail | null {
  if (!payload || typeof payload !== "object") return null;
  const nodes = (payload as { nodes?: SvelteNode[] }).nodes;
  if (!Array.isArray(nodes)) return null;

  for (const node of nodes) {
    if (!Array.isArray(node?.data) || node.data.length === 0) continue;
    const resolve = createResolver(node.data);
    const resolvedRoot = resolve(0) as Record<string, unknown> | null;
    if (!resolvedRoot || typeof resolvedRoot !== "object") continue;

    const chapterObj = findChapterObject(resolvedRoot);
    if (!chapterObj) continue;

    const rawImages = pickImagesArray(chapterObj, resolvedRoot);
    const images: ChapterPageImage[] = [];

    rawImages.forEach((entry, idx) => {
      const extracted = extractImageUrl(entry);
      if (!extracted.url) return;
      const pageNum =
        entry &&
        typeof entry === "object" &&
        typeof (entry as { page?: unknown }).page === "number"
          ? (entry as { page: number }).page
          : idx + 1;
      images.push({
        page: pageNum,
        url: extracted.url,
        width: extracted.width,
        height: extracted.height,
      });
    });

    const comicObj =
      chapterObj.comic && typeof chapterObj.comic === "object"
        ? (chapterObj.comic as Record<string, unknown>)
        : chapterObj.manga && typeof chapterObj.manga === "object"
          ? (chapterObj.manga as Record<string, unknown>)
          : resolvedRoot.comic && typeof resolvedRoot.comic === "object"
            ? (resolvedRoot.comic as Record<string, unknown>)
            : null;

    const comicSlug =
      comicObj && typeof comicObj.slug === "string" ? comicObj.slug : null;
    const comicTitle =
      comicObj && typeof comicObj.title === "string"
        ? cleanTitle(comicObj.title)
        : null;

    const number =
      typeof chapterObj.number === "number" ||
      typeof chapterObj.number === "string"
        ? chapterObj.number
        : null;

    const title =
      typeof chapterObj.title === "string" && chapterObj.title.trim()
        ? cleanTitle(chapterObj.title)
        : comicTitle && number !== null
          ? `${comicTitle} Chapter ${number}`
          : number !== null
            ? `Chapter ${number}`
            : null;

    const rawSlugField =
      typeof chapterObj.slug === "string" && chapterObj.slug
        ? chapterObj.slug
        : null;
    const slug = buildChapterFullSlug(comicSlug, rawSlugField, fallbackSlug);

    const chapterUrl =
      typeof chapterObj.url === "string" && chapterObj.url
        ? absoluteUrl(chapterObj.url)
        : absoluteUrl(`/${slug}`);

    return {
      id:
        typeof chapterObj.id === "number" || typeof chapterObj.id === "string"
          ? chapterObj.id
          : null,
      title,
      comic_title: comicTitle,
      comic_slug: comicSlug,
      comic_url: comicSlug ? absoluteUrl(`/manga/${comicSlug}`) : null,
      number,
      slug,
      url: chapterUrl ?? `${BASE_URL}${slug}`,
      published_at:
        typeof chapterObj.published_at === "string"
          ? chapterObj.published_at
          : null,
      images,
      prev_chapter: normalizeNavLink(
        chapterObj.prev_chapter ?? chapterObj.prev ?? resolvedRoot.prevChapter,
        comicSlug
      ),
      next_chapter: normalizeNavLink(
        chapterObj.next_chapter ?? chapterObj.next ?? resolvedRoot.nextChapter,
        comicSlug
      ),
    };
  }

  return null;
}

function parseHtmlChapterFallback(
  html: string,
  fallbackSlug: string
): ChapterDetail | null {
  const $ = cheerio.load(html);
  const rawTitle =
    $("h1").first().text().trim() ||
    $('meta[property="og:title"]').attr("content") ||
    $("title").text().trim() ||
    "";
  const title = cleanTitle(rawTitle);

  const images: ChapterPageImage[] = [];
  const seenUrls = new Set<string>();

  $("main img, article img, #Baca_Komik img, [class*='chapter'] img, img").each(
    (_, el) => {
      const img = $(el);
      const rawSrc =
        img.attr("src") ||
        img.attr("data-src") ||
        img.attr("data-lazy-src") ||
        null;
      const fullUrl = absoluteUrl(rawSrc);
      if (!fullUrl || seenUrls.has(fullUrl)) return;
      if (/\/pub\/site\//i.test(fullUrl)) return;

      seenUrls.add(fullUrl);
      const w = Number(img.attr("width"));
      const h = Number(img.attr("height"));
      images.push({
        page: images.length + 1,
        url: fullUrl,
        width: Number.isFinite(w) && w > 0 ? w : null,
        height: Number.isFinite(h) && h > 0 ? h : null,
      });
    }
  );

  if (!title && images.length === 0) return null;

  const numMatch = fallbackSlug.match(/chapter[-_\s]*([\d.]+)/i);
  const comicSlugMatch = fallbackSlug.match(/^(.+?)-chapter-[\d.]+$/i);
  const comicSlug = comicSlugMatch?.[1] ?? null;

  return {
    id: null,
    title: title || null,
    comic_title: null,
    comic_slug: comicSlug,
    comic_url: comicSlug ? absoluteUrl(`/manga/${comicSlug}`) : null,
    number: numMatch?.[1] ?? null,
    slug: fallbackSlug,
    url: absoluteUrl(`/${fallbackSlug}`) ?? `${BASE_URL}${fallbackSlug}`,
    published_at: null,
    images,
    prev_chapter: null,
    next_chapter: null,
  };
}

async function fetchWithSanitizedRedirects(
  startUrl: string,
  maxRedirects = 4
): Promise<{ res: Response; finalUrl: string; redirectChain: string[] }> {
  let currentUrl = startUrl;
  const redirectChain: string[] = [];

  for (let i = 0; i <= maxRedirects; i++) {
    const res = await fetch(currentUrl, {
      headers: HEADERS,
      signal: AbortSignal.timeout(20000),
      cache: "no-store",
      redirect: "manual",
    });

    if (res.status >= 300 && res.status < 400) {
      const rawLoc = res.headers.get("location");
      if (!rawLoc) {
        return { res, finalUrl: currentUrl, redirectChain };
      }
      const sanitizedLoc = sanitizeRedirectLocation(rawLoc);
      const nextUrl = new URL(sanitizedLoc, currentUrl).href;
      redirectChain.push(`${res.status}: ${currentUrl} -> ${nextUrl}`);
      currentUrl = nextUrl;
      continue;
    }

    return { res, finalUrl: currentUrl, redirectChain };
  }

  throw new Error(
    `Terlalu banyak redirect (${maxRedirects}) saat mengakses ${startUrl}.`
  );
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
        "Parameter `slug` atau `url` chapter wajib diisi."
      );
    }

    const encodedPath = slug
      .split("/")
      .map((part) => encodeURIComponent(part))
      .join("/");
    const basePath = `/${encodedPath}`;
    const dataUrl = new URL(`${basePath}/__data.json`, BASE_URL).href;
    const pageUrl = new URL(basePath, BASE_URL).href;

    const candidates = [dataUrl, pageUrl];
    let lastStatus: number | null = null;
    let lastHtml = "";
    let usedUrl = pageUrl;
    let lastRedirects: string[] = [];
    let jsonChapterFallback: ChapterDetail | null = null;

    for (const candidateUrl of candidates) {
      const { res, finalUrl, redirectChain } =
        await fetchWithSanitizedRedirects(candidateUrl);
      usedUrl = finalUrl;
      lastRedirects = redirectChain;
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
          if (json && typeof json === "object" && json.type === "redirect") {
            continue;
          }
          const parsed = parseSvelteChapterPayload(json, slug);
          if (parsed && parsed.images.length > 0) {
            return response({
              source: "Komiku",
              url: usedUrl,
              redirects: lastRedirects,
              chapter: parsed,
              images_count: parsed.images.length,
              scraped_at: new Date().toISOString(),
            });
          }
          if (parsed && !jsonChapterFallback) {
            jsonChapterFallback = parsed;
          }
        } catch {
          // Lanjut ke fallback HTML
        }
      }

      lastHtml = bodyText;
      const htmlChapter = parseHtmlChapterFallback(bodyText, slug);
      if (htmlChapter && htmlChapter.images.length > 0) {
        const mergedChapter: ChapterDetail = jsonChapterFallback
          ? {
              ...jsonChapterFallback,
              title: jsonChapterFallback.title ?? htmlChapter.title,
              images: htmlChapter.images,
              prev_chapter:
                jsonChapterFallback.prev_chapter ?? htmlChapter.prev_chapter,
              next_chapter:
                jsonChapterFallback.next_chapter ?? htmlChapter.next_chapter,
            }
          : htmlChapter;

        return response({
          source: "Komiku",
          url: usedUrl,
          redirects: lastRedirects,
          chapter: mergedChapter,
          images_count: mergedChapter.images.length,
          scraped_at: new Date().toISOString(),
        });
      }
    }

    if (jsonChapterFallback) {
      return response({
        source: "Komiku",
        url: usedUrl,
        redirects: lastRedirects,
        chapter: jsonChapterFallback,
        images_count: jsonChapterFallback.images.length,
        scraped_at: new Date().toISOString(),
      });
    }

    if (lastStatus && lastStatus >= 400) {
      return response(
        {
          source: usedUrl,
          slug,
          redirects: lastRedirects,
        },
        502,
        `Komiku merespons HTTP ${lastStatus}.`
      );
    }

    const $ = cheerio.load(lastHtml);
    return response(
      {
        source: usedUrl,
        slug,
        redirects: lastRedirects,
        diagnostics: {
          html_length: lastHtml.length,
          page_title: $("title").text().trim() || null,
          page_heading: $("h1").first().text().trim() || null,
          is_svelte_shell: lastHtml.includes("__sveltekit"),
        },
        chapter: null,
      },
      502,
      "Data chapter tidak ditemukan pada respons HTML maupun payload SvelteKit."
    );
  } catch (error) {
    console.error("[KaaLz Komiku Chapter]", error);
    return response(
      { source: BASE_URL },
      500,
      error instanceof Error ? error.message : "Terjadi kesalahan internal."
    );
  }
}