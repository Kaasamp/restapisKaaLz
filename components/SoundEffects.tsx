'use client';

import { useEffect, useRef, useState } from 'react';

const MEME_WORDS = ['BONK!', 'BRUH', 'SHEESH', 'NOICE', 'BAM!', 'CLICK!'];

interface ClickFx {
  id: number;
  x: number;
  y: number;
  word: string;
}

export default function SoundEffects() {
  const [enabled, setEnabled] = useState(true);
  const [effects, setEffects] = useState<ClickFx[]>([]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastScrollTimeRef = useRef(0);
  const fxIdRef = useRef(0);

  // Inisialisasi Web Audio API
  const getAudioCtx = () => {
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current?.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  };

  // Suara Scroll (bunyi tick halus ala HUD)
  const playScrollTick = () => {
    const ctx = getAudioCtx();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.04);

    gain.gain.setValueAtTime(0.03, ctx.currentTime); // volume pelan
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  };

  // Suara Fallback Klik (jika file MP3 meme belum dipasang)
  const playFallbackPop = () => {
    const ctx = getAudioCtx();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(680, ctx.currentTime + 0.09);

    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  };

  // Suara Klik Meme (prioritaskan MP3 di /public/sounds/meme-click.mp3)
  const playMemeSound = () => {
    const audio = new Audio('/sounds/meme-click.mp3');
    audio.volume = 0.45;
    audio.play().catch(() => {
      // Kalau file MP3 belum ada / gagal load, pakai suara pop sintetis
      playFallbackPop();
    });
  };

  useEffect(() => {
    if (!enabled) return;

    const onScroll = () => {
      const now = Date.now();
      // Cooldown 110ms biar suara scroll nggak nabrak/pecah
      if (now - lastScrollTimeRef.current < 110) return;
      lastScrollTimeRef.current = now;
      playScrollTick();
    };

    const onClick = (e: MouseEvent) => {
      // Jangan bunyi kalau user klik tombol Mute/Unmute sendiri
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-sfx-toggle]')) return;

      playMemeSound();

      // Buat efek ripple + teks meme di posisi klik
      const id = ++fxIdRef.current;
      const word = MEME_WORDS[Math.floor(Math.random() * MEME_WORDS.length)];
      setEffects((prev) => [...prev, { id, x: e.clientX, y: e.clientY, word }]);

      // Hapus efek setelah animasi selesai (650ms)
      setTimeout(() => {
        setEffects((prev) => prev.filter((item) => item.id !== id));
      }, 650);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('click', onClick);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('click', onClick);
    };
  }, [enabled]);

  return (
    <>
      <style>{`
        @keyframes sfxRipple {
          0% { transform: translate(-50%, -50%) scale(0.2); opacity: 0.9; }
          100% { transform: translate(-50%, -50%) scale(2.4); opacity: 0; }
        }
        @keyframes sfxWordPop {
          0% { transform: translate(-50%, -50%) scale(0.7); opacity: 1; }
          100% { transform: translate(-50%, -140%) scale(1.1); opacity: 0; }
        }
      `}</style>

      {/* Container Efek Klik */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 9999 }}>
        {effects.map((fx) => (
          <div key={fx.id}>
            {/* Lingkaran Ripple */}
            <span
              style={{
                position: 'fixed',
                left: fx.x,
                top: fx.y,
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                border: '2px solid #ff1f4b',
                boxShadow: '0 0 12px rgba(255, 31, 75, 0.7)',
                animation: 'sfxRipple 0.55s ease-out forwards',
              }}
            />
            {/* Teks Meme Pop */}
            <span
              style={{
                position: 'fixed',
                left: fx.x,
                top: fx.y - 12,
                color: '#ff1f4b',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontWeight: 900,
                fontSize: '12px',
                letterSpacing: '0.06em',
                textShadow: '0 0 8px rgba(0, 0, 0, 0.9)',
                animation: 'sfxWordPop 0.65s ease-out forwards',
              }}
            >
              {fx.word}
            </span>
          </div>
        ))}
      </div>

      {/* Tombol Toggle ON/OFF di pojok kanan bawah */}
      <button
        data-sfx-toggle="true"
        onClick={() => setEnabled((prev) => !prev)}
        style={{
          position: 'fixed',
          right: '20px',
          bottom: '20px',
          zIndex: 10000,
          backgroundColor: '#170d11',
          color: enabled ? '#fafafa' : '#71717a',
          border: `1px solid ${enabled ? 'rgba(255, 31, 75, 0.55)' : '#2e1a21'}`,
          borderRadius: '6px',
          padding: '8px 12px',
          fontSize: '11px',
          fontWeight: 700,
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          cursor: 'pointer',
          boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
        }}
      >
        SFX: {enabled ? 'ON 🔊' : 'OFF 🔇'}
      </button>
    </>
  );
}