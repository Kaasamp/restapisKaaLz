'use client';

import { useState } from 'react';

export default function PhotoHdTool() {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourcePreview, setSourcePreview] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [scale, setScale] = useState<'2' | '4'>('2');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setErrorMsg(null);
    setResultUrl(null);
    setNote(null);
    setSourceFile(file);

    if (!file) {
      setSourcePreview(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setSourcePreview(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.readAsDataURL(file);
  };

  const handleUpscale = async () => {
    if (!sourceFile) {
      setErrorMsg('Pilih foto terlebih dahulu.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setNote(null);

    try {
      const formData = new FormData();
      formData.append('image', sourceFile);
      formData.append('scale', scale);

      const res = await fetch('/api/upscale', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || !data.imageUrl) {
        setErrorMsg(data.error || 'Gagal memproses HD foto.');
        return;
      }

      setResultUrl(data.imageUrl);
      if (typeof data.note === 'string') {
        setNote(data.note);
      }
    } catch {
      setErrorMsg('Koneksi ke server gagal saat memproses gambar.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-2xl rounded-lg border border-rose-500/35 bg-zinc-950/90 p-5 text-zinc-100 space-y-4 shadow-xl">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] text-rose-400">
            IMAGE TOOL // UPSCALER
          </p>
          <h2 className="text-base font-bold tracking-wide text-white">
            HD Photo Enhancer
          </h2>
        </div>

        <select
          value={scale}
          onChange={(e) => setScale(e.target.value as '2' | '4')}
          aria-label="Pilih skala HD"
          className="rounded border border-white/20 bg-zinc-900 px-3 py-1.5 font-mono text-xs text-zinc-100"
        >
          <option value="2">Scale 2x (HD)</option>
          <option value="4">Scale 4x (Ultra HD)</option>
        </select>
      </div>

      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="block w-full text-xs text-zinc-300 file:mr-3 file:rounded file:border-0 file:bg-rose-600 file:px-3 py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-rose-500"
      />

      <button
        type="button"
        onClick={handleUpscale}
        disabled={!sourceFile || loading}
        className="rounded border border-rose-400/50 bg-rose-600 px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? 'Processing HD...' : 'HD-in Foto'}
      </button>

      {errorMsg && <p className="text-xs text-rose-400">{errorMsg}</p>}
      {note && <p className="font-mono text-[11px] text-amber-300/90">{note}</p>}

      {(sourcePreview || resultUrl) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {sourcePreview && (
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] text-zinc-400">BEFORE</p>
              <img
                src={sourcePreview}
                alt="Foto sebelum diproses"
                className="w-full max-h-64 rounded border border-white/10 bg-black/60 object-contain"
              />
            </div>
          )}

          {resultUrl && (
            <div className="space-y-1.5">
              <p className="font-mono text-[11px] text-emerald-400">AFTER ({scale}x)</p>
              <img
                src={resultUrl}
                alt="Foto setelah diproses HD"
                className="w-full max-h-64 rounded border border-emerald-500/35 bg-black/60 object-contain"
              />
              <a
                href={resultUrl}
                download={`kaalz-hd-${scale}x-${sourceFile?.name || 'image.png'}`}
                className="inline-block rounded border border-white/20 px-3 py-1 font-mono text-xs text-zinc-100 hover:bg-white/10"
              >
                Download Hasil
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}