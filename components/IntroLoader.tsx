'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';

const BOOT_LOGS = [
  'KERNEL :: Mounting KaaLz Gateway v4.1...',
  'CRYPTO :: Verifying SSL handshake... OK',
  'NET    :: Resolving upstream nodes (9/9)...',
  'MODULE :: Loading Anime, Drama & Melolo API',
  'MODULE :: Loading Komik, Donghua & Novel API',
  'CACHE  :: Warming JSON response engine...',
  'SYSTEM :: Synchronization 100% — Ready.',
];

const EMBERS = [
  { left: '5%', bottom: '8%', delay: '0s', dur: '3.4s', size: 4 },
  { left: '12%', bottom: '24%', delay: '0.5s', dur: '4.1s', size: 3 },
  { left: '22%', bottom: '6%', delay: '1.0s', dur: '3.6s', size: 5 },
  { left: '31%', bottom: '18%', delay: '0.2s', dur: '4.3s', size: 3 },
  { left: '44%', bottom: '10%', delay: '1.4s', dur: '3.8s', size: 4 },
  { left: '56%', bottom: '14%', delay: '0.7s', dur: '4.0s', size: 3 },
  { left: '67%', bottom: '8%', delay: '1.2s', dur: '3.5s', size: 5 },
  { left: '78%', bottom: '22%', delay: '0.4s', dur: '4.2s', size: 3 },
  { left: '88%', bottom: '10%', delay: '0.9s', dur: '3.7s', size: 4 },
  { left: '95%', bottom: '26%', delay: '1.6s', dur: '4.4s', size: 3 },
];

const TICKER_TEXT =
  'カアルズ・システム起動中 // KAALZ API GATEWAY v4.1 // 接続完了・データ同期 // ANIME • DRAMA • MELOLO • KOMIK • DONGHUA • NOVEL // ';

function playBootTickSfx(ctx: AudioContext | null, stepIndex: number) {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    const baseFreq = 460 + (stepIndex % 5) * 85;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.15, now + 0.032);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  } catch {
    // abaikan jika audio belum diizinkan browser
  }
}

function playUiActionSfx(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.07);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  } catch {
    // abaikan
  }
}

function playCompleteChimeSfx(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const tones = [
      { offset: 0, freq: 523.25, dur: 0.09, gain: 0.16 },
      { offset: 0.065, freq: 659.25, dur: 0.11, gain: 0.18 },
      { offset: 0.13, freq: 783.99, dur: 0.18, gain: 0.2 },
    ];

    tones.forEach((t) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(t.freq, now + t.offset);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, now + t.offset);

      gain.gain.setValueAtTime(0.0001, now + t.offset);
      gain.gain.linearRampToValueAtTime(t.gain, now + t.offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t.offset + t.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t.offset);
      osc.stop(now + t.offset + t.dur + 0.02);
    });
  } catch {
    // abaikan
  }
}

// Dipisah pakai memo supaya <video> TIDAK ikut re-render saat progress berubah
const BgVideo = memo(function BgVideo() {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    videoRef.current?.play().catch(() => {});
  }, []);

  return (
    <video
      ref={videoRef}
      src="/video/VideoLoading.mp4"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      onEnded={(e) => {
        const v = e.currentTarget;
        v.currentTime = 0;
        v.play().catch(() => {});
      }}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        objectPosition: 'center',
        backgroundColor: '#090407',
        filter: 'brightness(0.46) contrast(1.16) saturate(1.22)',
        pointerEvents: 'none',
      }}
    />
  );
});

export default function IntroLoader() {
  const [progress, setProgress] = useState(0);
  const [flash, setFlash] = useState(false);
  const [split, setSplit] = useState(false);
  const [done, setDone] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastLogRef = useRef<number>(-1);
  const completedSfxRef = useRef<boolean>(false);

  const ensureAudioContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  useEffect(() => {
    const unlockOnInteract = () => {
      ensureAudioContext();
    };
    window.addEventListener('pointerdown', unlockOnInteract, { once: true });
    window.addEventListener('keydown', unlockOnInteract, { once: true });

    // 1% setiap 40ms => sekitar 4 detik sampai 100%
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          if (!completedSfxRef.current) {
            completedSfxRef.current = true;
            playCompleteChimeSfx(audioCtxRef.current);
          }
          setFlash(true);
          setTimeout(() => setFlash(false), 180);
          setTimeout(() => setSplit(true), 260);
          setTimeout(() => setDone(true), 900);
          return 100;
        }
        return prev + 1;
      });
    }, 40);

    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', unlockOnInteract);
      window.removeEventListener('keydown', unlockOnInteract);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [ensureAudioContext]);

  const currentLogIndex = Math.min(
    BOOT_LOGS.length - 1,
    Math.floor((progress / 100) * BOOT_LOGS.length)
  );

  useEffect(() => {
    if (done) return;
    if (currentLogIndex !== lastLogRef.current) {
      lastLogRef.current = currentLogIndex;
      if (audioCtxRef.current && audioCtxRef.current.state === 'running') {
        playBootTickSfx(audioCtxRef.current, currentLogIndex);
      }
    }
  }, [currentLogIndex, done]);

  const toggleAudio = () => {
    const ctx = ensureAudioContext();
    playUiActionSfx(ctx);
    const audio = audioRef.current;
    if (!audio) return;
    if (audioOn) {
      audio.pause();
      setAudioOn(false);
    } else {
      audio.volume = 0.45;
      audio
        .play()
        .then(() => setAudioOn(true))
        .catch(() => {});
    }
  };

  const handleSkip = () => {
    const ctx = ensureAudioContext();
    playUiActionSfx(ctx);
    setProgress(100);
    setSplit(true);
    setTimeout(() => setDone(true), 620);
  };

  if (done) return null;

  const activeSegments = Math.round((progress / 100) * 28);

  return (
    <>
      <style>{`
        @keyframes kSpin { to { transform: rotate(360deg); } }
        @keyframes kSpinRev { to { transform: rotate(-360deg); } }
        @keyframes kPulse {
          0%, 100% { transform: scale(0.92); opacity: 0.42; }
          50% { transform: scale(1.2); opacity: 0.92; }
        }
        @keyframes kScan {
          0% { top: -6%; opacity: 0; }
          15% { opacity: 0.85; }
          85% { opacity: 0.85; }
          100% { top: 106%; opacity: 0; }
        }
        @keyframes kEmber {
          0% { transform: translate(0, 0) scale(0.8) rotate(0deg); opacity: 0; }
          20% { opacity: 0.95; }
          100% { transform: translate(55px, -360px) scale(1.35) rotate(220deg); opacity: 0; }
        }
        @keyframes kSlash {
          0%, 62% { transform: translateX(-180%) skewX(-28deg); opacity: 0; }
          74% { opacity: 0.95; }
          100% { transform: translateX(240%) skewX(-28deg); opacity: 0; }
        }
        @keyframes kGlitch1 {
          0%, 84%, 100% { clip-path: inset(0 0 0 0); transform: translate(0); }
          87% { clip-path: inset(16% 0 54% 0); transform: translate(-4px, 1px); }
          91% { clip-path: inset(60% 0 10% 0); transform: translate(4px, -1px); }
          95% { clip-path: inset(32% 0 38% 0); transform: translate(-2px, 0); }
        }
        @keyframes kWave {
          0%, 100% { transform: scaleY(0.22); }
          50% { transform: scaleY(1); }
        }
        @keyframes kBlink {
          0%, 49% { opacity: 1; }
          50%, 100% { opacity: 0; }
        }
        @keyframes kSpeedPulse {
          0%, 100% { opacity: 0.16; }
          50% { opacity: 0.36; }
        }
        @keyframes kTicker {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
      `}</style>

      {/* Audio musik */}
      <audio ref={audioRef} src="/audio/intro.mp3" loop preload="auto" />

      {/* Impact Flash singkat saat 100% */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 10000,
          backgroundColor: '#ff1f4b',
          opacity: flash ? 0.38 : 0,
          transition: 'opacity 0.18s ease-out',
          pointerEvents: 'none',
        }}
      />

      {/* Tirai Atas & Bawah saat keluar */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: '50vh',
          zIndex: 9998,
          backgroundColor: '#090407',
          borderBottom: split ? '2px solid #ff1f4b' : 'none',
          transform: split ? 'translateY(-100%)' : 'translateY(0)',
          transition: 'transform 0.62s cubic-bezier(0.77, 0, 0.175, 1)',
          pointerEvents: 'none',
        }}
      />
      <div
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          height: '50vh',
          zIndex: 9998,
          backgroundColor: '#090407',
          borderTop: split ? '2px solid #ff1f4b' : 'none',
          transform: split ? 'translateY(100%)' : 'translateY(0)',
          transition: 'transform 0.62s cubic-bezier(0.77, 0, 0.175, 1)',
          pointerEvents: 'none',
        }}
      />

      {/* Konten Utama */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '46px 24px 56px',
          overflow: 'hidden',
          opacity: split ? 0 : 1,
          transition: 'opacity 0.35s ease',
          pointerEvents: split ? 'none' : 'auto',
          backgroundColor: '#090407',
        }}
      >
        {/* Background Video Stabil & Looping */}
        <BgVideo />

        {/* Overlay Dark Vignette + Garis CRT halus */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'radial-gradient(circle at center, rgba(15,8,11,0.12) 0%, rgba(9,4,7,0.86) 100%), repeating-linear-gradient(to bottom, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 1px, transparent 1px, transparent 4px)',
            pointerEvents: 'none',
          }}
        />

        {/* Manga Speed Lines di Pinggir */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,31,75,0.16) 0deg 1.4deg, transparent 1.4deg 12deg)',
            WebkitMaskImage:
              'radial-gradient(circle at center, transparent 38%, black 100%)',
            maskImage:
              'radial-gradient(circle at center, transparent 38%, black 100%)',
            animation: 'kSpeedPulse 2.4s ease-in-out infinite',
            pointerEvents: 'none',
          }}
        />

        {/* Spark / Ember Cahaya Melayang Diagonal */}
        {EMBERS.map((e, i) => (
          <span
            key={i}
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: e.left,
              bottom: e.bottom,
              width: `${e.size}px`,
              height: `${e.size}px`,
              backgroundColor: i % 2 === 0 ? '#ff1f4b' : '#ffffff',
              boxShadow: '0 0 12px #ff1f4b',
              transform: 'rotate(45deg)',
              animation: `kEmber ${e.dur} linear ${e.delay} infinite`,
              pointerEvents: 'none',
            }}
          />
        ))}

        {/* Letterbox Sinematik Atas */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '28px',
            backgroundColor: '#090407',
            borderBottom: '1px solid rgba(255,31,75,0.45)',
            zIndex: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 18px',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '9.5px',
            letterSpacing: '0.18em',
            color: 'rgba(255,255,255,0.5)',
            pointerEvents: 'none',
          }}
        >
          <span>■ REC // 00:0{(progress * 0.04).toFixed(1)}s</span>
          <span>KAALZ_GATEWAY // 60FPS</span>
        </div>

        {/* Letterbox Sinematik Bawah dengan Running Ticker Tape */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: '28px',
            backgroundColor: '#090407',
            borderTop: '1px solid rgba(255,31,75,0.45)',
            zIndex: 6,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              whiteSpace: 'nowrap',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '10px',
              letterSpacing: '0.16em',
              color: 'rgba(255,31,75,0.85)',
              animation: 'kTicker 18s linear infinite',
            }}
          >
            {TICKER_TEXT + TICKER_TEXT}
          </div>
        </div>

        {/* Teks Vertikal Gaya Anime di Kiri & Kanan */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '20px',
            top: '50%',
            transform: 'translateY(-50%)',
            writingMode: 'vertical-rl',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '12px',
            letterSpacing: '0.36em',
            color: 'rgba(255, 31, 75, 0.65)',
            textShadow: '0 0 12px rgba(255,31,75,0.45)',
            pointerEvents: 'none',
          }}
        >
          カアルズ・システム起動
        </div>
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: '20px',
            top: '50%',
            transform: 'translateY(-50%)',
            writingMode: 'vertical-rl',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '11px',
            letterSpacing: '0.32em',
            color: 'rgba(250, 250, 250, 0.42)',
            pointerEvents: 'none',
          }}
        >
          NODE_SYNC // PROTOCOL v4.1
        </div>

        {/* Garis Laser Scan */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            height: '2px',
            background:
              'linear-gradient(90deg, transparent, rgba(255,31,75,0.9), transparent)',
            boxShadow: '0 0 22px rgba(255,31,75,0.8)',
            animation: 'kScan 2.4s linear infinite',
            pointerEvents: 'none',
          }}
        />

        {/* Top Bar: Status Kiri & Tombol Kanan */}
        <div
          style={{
            position: 'relative',
            zIndex: 10,
            width: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: 'rgba(14,7,10,0.8)',
              border: '1px solid rgba(255,31,75,0.5)',
              clipPath: 'polygon(0 0, 100% 0, 92% 100%, 0 100%)',
              padding: '6px 20px 6px 12px',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '10.5px',
              letterSpacing: '0.14em',
              color: '#fafafa',
              backdropFilter: 'blur(6px)',
            }}
          >
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '999px',
                backgroundColor: '#ff1f4b',
                boxShadow: '0 0 10px #ff1f4b',
              }}
            />
            SYNC_RATE :: {String(progress).padStart(3, '0')}%
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={toggleAudio}
              style={{
                backgroundColor: audioOn
                  ? 'rgba(255,31,75,0.3)'
                  : 'rgba(14,7,10,0.82)',
                color: '#fafafa',
                border: `1px solid ${audioOn ? '#ff1f4b' : 'rgba(255,31,75,0.5)'}`,
                clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
                padding: '6px 16px',
                fontSize: '10.5px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontWeight: 700,
                cursor: 'pointer',
                backdropFilter: 'blur(6px)',
              }}
            >
              {audioOn ? '🔊 BGM: ON' : '🔇 BGM: OFF'}
            </button>

            <button
              type="button"
              onClick={handleSkip}
              style={{
                backgroundColor: 'rgba(14,7,10,0.82)',
                color: '#d4d4d8',
                border: '1px solid rgba(255,255,255,0.25)',
                clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)',
                padding: '6px 16px',
                fontSize: '10.5px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontWeight: 700,
                cursor: 'pointer',
                backdropFilter: 'blur(6px)',
              }}
            >
              SKIP ⏭
            </button>
          </div>
        </div>

        {/* Tengah: Magic-Tech Circle + Orbit Ring + Logo + Title Card */}
        <div
          style={{
            position: 'relative',
            zIndex: 5,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '176px',
              height: '176px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Magic-Tech SVG Ring Berputar */}
            <svg
              viewBox="0 0 200 200"
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                animation: 'kSpin 14s linear infinite',
                opacity: 0.72,
              }}
            >
              <circle
                cx="100"
                cy="100"
                r="92"
                fill="none"
                stroke="#ff1f4b"
                strokeWidth="1"
                strokeDasharray="6 6"
              />
              <polygon
                points="100,14 176,144 24,144"
                fill="none"
                stroke="rgba(255,31,75,0.55)"
                strokeWidth="1"
              />
              <polygon
                points="100,186 24,56 176,56"
                fill="none"
                stroke="rgba(255,255,255,0.3)"
                strokeWidth="1"
              />
            </svg>

            {/* Glow Pulse */}
            <div
              style={{
                position: 'absolute',
                inset: '30px',
                borderRadius: '999px',
                background:
                  'radial-gradient(circle, rgba(255,31,75,0.5) 0%, transparent 70%)',
                animation: 'kPulse 1.6s ease-in-out infinite',
              }}
            />

            {/* Orbit Ring Dalam */}
            <div
              style={{
                position: 'absolute',
                inset: '26px',
                borderRadius: '999px',
                border: '2px solid rgba(255,31,75,0.18)',
                borderTopColor: '#ff1f4b',
                borderBottomColor: '#ff1f4b',
                animation: 'kSpin 2.1s linear infinite',
              }}
            />
            <div
              style={{
                position: 'absolute',
                inset: '38px',
                borderRadius: '999px',
                border: '1.5px dashed rgba(255,255,255,0.38)',
                animation: 'kSpinRev 3.2s linear infinite',
              }}
            />

            {/* Logo dengan Slash Cahaya */}
            <div
              style={{
                position: 'relative',
                width: '72px',
                height: '72px',
                borderRadius: '14px',
                overflow: 'hidden',
                border: '1.5px solid rgba(255,31,75,0.9)',
                boxShadow: '0 0 34px rgba(255,31,75,0.55)',
              }}
            >
              <img
                src="/img/KaaLzLogo.png"
                alt="KaaLz API"
                width={72}
                height={72}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'linear-gradient(90deg, transparent, rgba(255,255,255,0.8), transparent)',
                  animation: 'kSlash 2.6s ease-in-out infinite',
                }}
              />
            </div>
          </div>

          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                position: 'relative',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '28px',
                fontWeight: 900,
                letterSpacing: '0.28em',
                color: '#fafafa',
                textShadow: '0 0 26px rgba(255,31,75,0.7)',
              }}
            >
              <span style={{ position: 'relative', zIndex: 2 }}>KAALZ API</span>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  color: '#ff1f4b',
                  animation: 'kGlitch1 2.2s infinite',
                  zIndex: 1,
                }}
              >
                KAALZ API
              </span>
            </div>
            <div
              style={{
                marginTop: '4px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '10.5px',
                letterSpacing: '0.3em',
                color: 'rgba(255,255,255,0.72)',
              }}
            >
              ゲートウェイ起動中 // NOW LOADING
            </div>
          </div>
        </div>

        {/* Bawah: Panel Loading Gaya Sci-Fi Anime */}
        <div
          style={{
            position: 'relative',
            zIndex: 5,
            width: '430px',
            maxWidth: '92vw',
            backgroundColor: 'rgba(14, 7, 10, 0.84)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(255,31,75,0.5)',
            clipPath:
              'polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px)',
            padding: '14px 20px',
            boxShadow: '0 16px 44px rgba(0,0,0,0.7)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '10.5px',
            }}
          >
            <span
              style={{
                color: '#fafafa',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              <span style={{ color: '#ff1f4b', marginRight: '6px' }}>◆</span>
              {BOOT_LOGS[currentLogIndex]}
              <span
                style={{
                  display: 'inline-block',
                  width: '5px',
                  height: '10px',
                  backgroundColor: '#ff1f4b',
                  marginLeft: '4px',
                  verticalAlign: '-1px',
                  animation: 'kBlink 0.7s step-end infinite',
                }}
              />
            </span>
            <span
              style={{
                color: '#ff1f4b',
                fontWeight: 900,
                fontSize: '13px',
                flexShrink: 0,
              }}
            >
              {String(progress).padStart(3, '0')}%
            </span>
          </div>

          {/* Segmented Bar Miring ala Game Anime */}
          <div style={{ display: 'flex', gap: '3px', padding: '0 2px' }}>
            {Array.from({ length: 28 }).map((_, i) => {
              const active = i < activeSegments;
              return (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    height: '8px',
                    transform: 'skewX(-24deg)',
                    backgroundColor: active
                      ? '#ff1f4b'
                      : 'rgba(31,17,22,0.9)',
                    boxShadow: active
                      ? '0 0 10px rgba(255,31,75,0.8)'
                      : 'none',
                    transition: 'background-color 0.08s ease',
                  }}
                />
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '9.5px',
              letterSpacing: '0.14em',
              color: '#a1a1aa',
            }}
          >
            <span>EP.01 // GATEWAY_AWAKENING</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '3px', height: '12px' }}>
              {Array.from({ length: 12 }).map((_, i) => (
                <span
                  key={i}
                  style={{
                    width: '2.5px',
                    height: '100%',
                    borderRadius: '1px',
                    backgroundColor: i % 2 === 0 ? '#ff1f4b' : '#fb7185',
                    opacity: audioOn ? 1 : 0.48,
                    animation: `kWave ${0.48 + (i % 4) * 0.16}s ease-in-out ${i * 0.04}s infinite`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}