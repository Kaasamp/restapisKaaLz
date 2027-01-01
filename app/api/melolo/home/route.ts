
import { NextRequest, NextResponse } from "next/server";

const BASE_URL = "https://webdracin.com";
const SOURCE_URL = `${BASE_URL}/?sumber=melolo`;
const GRATIS_URL = `${BASE_URL}/melologratis`;

const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Referer: BASE_URL,
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
};

const PER_PAGE = 24;

type DramaItem = {
  id: number | string | null;
  title: string | null;
  slug: string | null;
  cover: string | null;
  synopsis: string | null;
  source?: string;
  [key: string]: unknown;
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

function extractNextPayload(html: string): string {
  const regex = /self\.__next_f\.push\(\[1,("(?:\\.|[^"\\])*")\]\)/g;

  let payload = "";
  let match: RegExpExecArray | null;

  while ((match = regex.exec(html)) !== null) {
    try {
      payload += JSON.parse(match[1]);
    } catch {
      // Lewati payload yang tidak valid
    }
  }

  return payload;
}

function extractBalancedJson(
  text: string,
  startIdx: number,
  openChar: "{" | "[",
  closeChar: "}" | "]"
): string | null {
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i];

    if (escape) {
      escape = false;
      continue;
    }

    if (ch === "\\") {
      escape = true;
      continue;
    }

    if (ch === '"') {
      inString = !inString;
      continue;
    }

    if (!inString) {
      if (ch === openChar) depth++;
      else if (ch === closeChar) {
        depth--;
        if (depth === 0) {
          return text.slice(startIdx, i + 1);
        }
      }
    }
  }

  return null;
}

function extractDramaArray(payload: string): DramaItem[] {
  const markers = [
    '{"latest":[',
    '{"items":[',
    '{"dramas":[',
    '{"data":[',
  ];

  for (const marker of markers) {
    const index = payload.indexOf(marker);
    if (index === -1) continue;

    const jsonString = extractBalancedJson(payload, index, "{", "}");
    if (!jsonString) continue;

    try {
      const parsed = JSON.parse(jsonString);
      const list =
        parsed.latest ||
        parsed.items ||
        parsed.dramas ||
        parsed.data;

      if (Array.isArray(list)) return list;
    } catch {
      // Coba marker berikutnya
    }
  }

  const fallback = payload.match(/\[\{"id":"melolo:/i);

  if (fallback?.index !== undefined) {
    const jsonString = extractBalancedJson(
      payload,
      fallback.index,
      "[",
      "]"
    );

    if (jsonString) {
      try {
        const parsed = JSON.parse(jsonString);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // Abaikan
      }
    }
  }

  return [];
}

function normalizeItems(items: DramaItem[]): DramaItem[] {
  return items.map((item) => {
    const titleSlug = String(item.title || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const idSlug = String(item.id || "").replace(":", "-");

    return {
      ...item,
      slug: item.slug || `${titleSlug}-${idSlug}`,
      cover:
        typeof item.cover === "string" && item.cover.startsWith("/")
          ? `${BASE_URL}${item.cover}`
          : item.cover,
    };
  });
}

async function fetchMeloloPage(url: string): Promise<DramaItem[]> {
  const res = await fetch(url, {
    headers: HEADERS,
    signal: AbortSignal.timeout(20000),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`WebDracin HTTP ${res.status}: ${url}`);
  }

  const html = await res.text();
  const payload = extractNextPayload(html);
  const items = extractDramaArray(payload);

  return normalizeItems(items);
}

async function fetchPage1(): Promise<DramaItem[]> {
  const items = await fetchMeloloPage(SOURCE_URL);

  return items.filter((item) => {
    const id = String(item.id || "").toLowerCase();
    const slug = String(item.slug || "").toLowerCase();
    const source = String(
      item.source || item.sumber || ""
    ).toLowerCase();

    return (
      id.includes("melolo") ||
      slug.includes("melolo") ||
      source === "melolo"
    );
  });
}

async function fetchAllGratis(): Promise<DramaItem[]> {
  return fetchMeloloPage(GRATIS_URL);
}

function uniqueItems(items: DramaItem[]): DramaItem[] {
  const seen = new Set<string>();

  return items.filter((item) => {
    const key = String(item.slug || item.id || item.title || "");
    if (!key || seen.has(key)) return false;

    seen.add(key);
    return true;
  });
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;

    const page = Math.max(
      1,
      Math.min(1000, Number(params.get("page")) || 1)
    );

    const search = (params.get("search") || "").trim().toLowerCase();

    let dramas: DramaItem[] = [];
    let totalPages: number | null = null;

    if (search) {
      const [page1, gratis] = await Promise.all([
        fetchPage1(),
        fetchAllGratis(),
      ]);

      dramas = uniqueItems([...page1, ...gratis]).filter((item) => {
        const title = String(item.title || "").toLowerCase();
        const synopsis = String(item.synopsis || "").toLowerCase();

        return (
          title.includes(search) ||
          synopsis.includes(search)
        );
      });

      totalPages = Math.ceil(dramas.length / PER_PAGE);

      const start = (page - 1) * PER_PAGE;
      dramas = dramas.slice(start, start + PER_PAGE);
    } else if (page === 1) {
      dramas = await fetchPage1();
    } else {
      const [page1, gratis] = await Promise.all([
        fetchPage1(),
        fetchAllGratis(),
      ]);

      const page1Keys = new Set(
        page1.map((item) => String(item.slug || item.id))
      );

      const remaining = uniqueItems(gratis).filter(
        (item) => !page1Keys.has(String(item.slug || item.id))
      );

      totalPages = 1 + Math.ceil(remaining.length / PER_PAGE);

      const start = (page - 2) * PER_PAGE;
      dramas = remaining.slice(start, start + PER_PAGE);
    }

    return response({
      source: "WebDracin",
      category: "Melolo",
      url: SOURCE_URL,
      pagination: {
        current_page: page,
        per_page: PER_PAGE,
        total_pages: totalPages,
        has_previous_page: page > 1,
        has_next_page:
          totalPages !== null ? page < totalPages : null,
      },
      search: search || null,
      dramas,
      count: dramas.length,
      scraped_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[KaaLz WebDracin Melolo]", error);

    return response(
      {
        source: SOURCE_URL,
        category: "Melolo",
        dramas: [],
        count: 0,
      },
      500,
      error instanceof Error
        ? error.message
        : "Terjadi kesalahan internal."
    );
  }
}
