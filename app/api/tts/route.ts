import { NextRequest, NextResponse } from 'next/server';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const serverAudioCache = new Map<string, Buffer>();

export async function GET(req: NextRequest) {
  const text = req.nextUrl.searchParams.get('text')?.trim();
  const lang = req.nextUrl.searchParams.get('lang') === 'id' ? 'id' : 'jp';

  if (!text) {
    return NextResponse.json({ error: 'Text required' }, { status: 400 });
  }

  const cacheKey = `${lang}:${text}`;
  const cached = serverAudioCache.get(cacheKey);
  if (cached) {
    return new NextResponse(new Uint8Array(cached), {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  }

  try {
    const tts = new MsEdgeTTS();
    const voice = lang === 'id' ? 'id-ID-GadisNeural' : 'ja-JP-NanamiNeural';

    await tts.setMetadata(
      voice,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );

    const { audioStream } = tts.toStream(text);
    const chunks: Buffer[] = [];

    for await (const chunk of audioStream) {
      chunks.push(Buffer.from(chunk));
    }

    const audioBuffer = Buffer.concat(chunks);
    serverAudioCache.set(cacheKey, audioBuffer);

    return new NextResponse(new Uint8Array(audioBuffer), {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  } catch (err) {
    console.error('[TTS API Error]:', err);
    return NextResponse.json(
      { error: 'Gagal membuat suara' },
      { status: 500 }
    );
  }
}