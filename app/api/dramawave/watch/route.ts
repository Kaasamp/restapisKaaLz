
import { NextRequest, NextResponse } from "next/server";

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

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const slug = searchParams.get("slug");
    const ep = searchParams.get("ep") || "1";

    if (!slug) {
      return jsonResponse("error", 400, "Parameter slug wajib diisi.");
    }

    if (!/^\d+$/.test(ep) || Number(ep) < 1) {
      return jsonResponse("error", 400, "Parameter ep tidak valid.");
    }

    const pageUrl = `${BASE_URL}/watch/${encodeURIComponent(slug)}`;

    const res = await fetch(pageUrl, {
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
          source: "DramaWave",
          source_status: res.status,
          source_url: pageUrl,
          episode: Number(ep),
        }
      );
    }

    if (
      /404\s*not found|page not found|internal server error|access denied/i.test(
        html
      )
    ) {
      return jsonResponse(
        "error",
        502,
        "WebDracin mengembalikan halaman error.",
        {
          source: "DramaWave",
          source_status: res.status,
          source_url: pageUrl,
          episode: Number(ep),
        }
      );
    }

    const videoSources = new Set<string>();

    const patterns = [
      /https?:\\?\/\\?\/[^"'\\\s<>]+\.m3u8[^"'\\\s<>]*/gi,
      /https?:\\?\/\\?\/[^"'\\\s<>]+\.mp4[^"'\\\s<>]*/gi,
      /https?:\\?\/\\?\/[^"'\\\s<>]+\.mpd[^"'\\\s<>]*/gi,
    ];

    for (const pattern of patterns) {
      const matches = html.match(pattern) || [];

      for (const match of matches) {
        videoSources.add(match.replace(/\\\//g, "/"));
      }
    }

    const sources = [...videoSources];

    if (sources.length === 0) {
      return jsonResponse(
        "error",
        502,
        "URL video tidak ditemukan dari WebDracin.",
        {
          source: "DramaWave",
          source_status: res.status,
          source_url: pageUrl,
          episode: Number(ep),
        }
      );
    }

    return jsonResponse(
      "success",
      200,
      "Berhasil mengambil data watch.",
      {
        source: "DramaWave",
        slug,
        episode: Number(ep),
        page_url: pageUrl,
        sources,
        total_sources: sources.length,
        scraped_at: new Date().toISOString(),
      }
    );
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
