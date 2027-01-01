import { NextRequest, NextResponse } from 'next/server';

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('image');
    const scale = String(formData.get('scale') ?? '2');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'File gambar wajib dikirim (field: image).' },
        { status: 400 }
      );
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json(
        { error: 'Format file harus berupa gambar.' },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: 'Ukuran gambar maksimal 10 MB.' },
        { status: 400 }
      );
    }

    // Sambungkan bagian ini ke endpoint API upscaler pilihanmu:
    // const apiUrl = process.env.UPSCALER_API_URL;
    // const apiKey = process.env.UPSCALER_API_KEY;
    // if (apiUrl && apiKey) {
    //   const upstreamForm = new FormData();
    //   upstreamForm.append('image', file);
    //   upstreamForm.append('scale', scale);
    //   const upstreamRes = await fetch(apiUrl, {
    //     method: 'POST',
    //     headers: { Authorization: `Bearer ${apiKey}` },
    //     body: upstreamForm,
    //   });
    //   ...
    // }

    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');

    return NextResponse.json({
      ok: true,
      scale: scale === '4' ? 4 : 2,
      imageUrl: `data:${file.type};base64,${base64}`,
      note: 'Placeholder aktif: hubungkan ke API upscaler di app/api/upscale/route.ts untuk hasil HD asli.',
    });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi kesalahan saat memproses gambar.' },
      { status: 500 }
    );
  }
}