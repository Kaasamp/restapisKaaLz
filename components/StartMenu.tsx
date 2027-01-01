'use client';

import { useRouter } from 'next/navigation';
import { memo, useCallback, useEffect, useRef, useState } from 'react';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
const STORAGE_TRIGGER_LOADER_KEY = 'kaalz_run_loader_on_index';
const STORAGE_THEME_KEY = 'kaalz_theme';

const THEMES = [
  {
    id: 'crimson',
    name: 'Crimson',
    accent: '#ff1f4b',
    soft: 'rgba(255, 31, 75, 0.18)',
    border: 'rgba(255, 31, 75, 0.58)',
    glow: 'rgba(255, 31, 75, 0.55)',
  },
  {
    id: 'matrix',
    name: 'Matrix',
    accent: '#10b981',
    soft: 'rgba(16, 185, 129, 0.18)',
    border: 'rgba(16, 185, 129, 0.58)',
    glow: 'rgba(16, 185, 129, 0.55)',
  },
  {
    id: 'cyan',
    name: 'Cyber Cyan',
    accent: '#06b6d4',
    soft: 'rgba(6, 182, 212, 0.18)',
    border: 'rgba(6, 182, 212, 0.58)',
    glow: 'rgba(6, 182, 212, 0.55)',
  },
  {
    id: 'violet',
    name: 'Violet',
    accent: '#a855f7',
    soft: 'rgba(168, 85, 247, 0.18)',
    border: 'rgba(168, 85, 247, 0.58)',
    glow: 'rgba(168, 85, 247, 0.55)',
  },
] as const;

const EMBERS = [
  { left: '7%', bottom: '10%', delay: '0s', dur: '3.4s', size: 4 },
  { left: '16%', bottom: '25%', delay: '0.5s', dur: '4.1s', size: 3 },
  { left: '26%', bottom: '8%', delay: '1.0s', dur: '3.6s', size: 5 },
  { left: '38%', bottom: '18%', delay: '0.2s', dur: '4.3s', size: 3 },
  { left: '49%', bottom: '12%', delay: '1.4s', dur: '3.8s', size: 4 },
  { left: '61%', bottom: '26%', delay: '0.7s', dur: '4.0s', size: 3 },
  { left: '72%', bottom: '9%', delay: '1.2s', dur: '3.5s', size: 5 },
  { left: '83%', bottom: '22%', delay: '0.4s', dur: '4.2s', size: 3 },
  { left: '91%', bottom: '14%', delay: '0.9s', dur: '3.7s', size: 4 },
  { left: '96%', bottom: '28%', delay: '1.5s', dur: '4.4s', size: 3 },
];

const TICKER_TEXT =
  'KAALZ REST API GATEWAY // HTTP REST ENDPOINTS & JSON RESPONSES // LIVE API CONSOLE & DOCS // PRESS START TO LAUNCH LOADER // ';

function playTrekRekSfx(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const pulses = [
      { offset: 0, freq: 880, dur: 0.026, gain: 0.22 },
      { offset: 0.036, freq: 1180, dur: 0.028, gain: 0.24 },
    ];

    pulses.forEach((p) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(p.freq, now + p.offset);
      osc.frequency.exponentialRampToValueAtTime(p.freq * 0.75, now + p.offset + p.dur);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, now + p.offset);

      gain.gain.setValueAtTime(0.0001, now + p.offset);
      gain.gain.linearRampToValueAtTime(p.gain, now + p.offset + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.offset + p.dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + p.offset);
      osc.stop(now + p.offset + p.dur + 0.015);
    });
  } catch {
    // abaikan jika audio belum diizinkan browser
  }
}

function playSoftClickSfx(ctx: AudioContext | null) {
  if (!ctx) return;
  try {
    const now = ctx.currentTime;

    const thudOsc = ctx.createOscillator();
    const thudFilter = ctx.createBiquadFilter();
    const thudGain = ctx.createGain();

    thudOsc.type = 'sine';
    thudOsc.frequency.setValueAtTime(240, now);
    thudOsc.frequency.exponentialRampToValueAtTime(95, now + 0.11);

    thudFilter.type = 'lowpass';
    thudFilter.frequency.setValueAtTime(900, now);

    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.linearRampToValueAtTime(0.32, now + 0.008);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    thudOsc.connect(thudFilter);
    thudFilter.connect(thudGain);
    thudGain.connect(ctx.destination);
    thudOsc.start(now);
    thudOsc.stop(now + 0.13);

    const chimeOsc = ctx.createOscillator();
    const chimeFilter = ctx.createBiquadFilter();
    const chimeGain = ctx.createGain();

    chimeOsc.type = 'sine';
    chimeOsc.frequency.setValueAtTime(587.33, now + 0.025);
    chimeOsc.frequency.exponentialRampToValueAtTime(880, now + 0.15);

    chimeFilter.type = 'lowpass';
    chimeFilter.frequency.setValueAtTime(2200, now + 0.025);

    chimeGain.gain.setValueAtTime(0.0001, now + 0.025);
    chimeGain.gain.linearRampToValueAtTime(0.22, now + 0.038);
    chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    chimeOsc.connect(chimeFilter);
    chimeFilter.connect(chimeGain);
    chimeGain.connect(ctx.destination);
    chimeOsc.start(now + 0.025);
    chimeOsc.stop(now + 0.17);
  } catch {
    // abaikan jika audio belum diizinkan browser
  }
}

const StartBackdropVideo = memo(function StartBackdropVideo() {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    videoRef.current?.play().catch(() => {});
  }, []);

  return (
    <video
      ref={videoRef}
      src="/video/VideoStart.mp4"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        objectPosition: 'center',
        backgroundColor: '#090708',
        filter: 'grayscale(0.22) brightness(0.46) contrast(1.15) saturate(1.18)',
        pointerEvents: 'none',
      }}
    />
  );
});

interface StartMenuProps {
  targetRoute?: string;
}

export default function StartMenu({ targetRoute = '/' }: StartMenuProps) {
  const router = useRouter();
  const [visible, setVisible] = useState(true);
  const [themeId, setThemeId] = useState<string>('crimson');
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [clockText, setClockText] = useState<string>('00:00:00');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const ACCENT = theme.accent;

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

  const playStartBgm = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = 0.35;
    el.play().catch(() => {});
  }, []);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
      if (savedTheme && THEMES.some((t) => t.id === savedTheme)) {
        setThemeId(savedTheme);
      }
    } catch {
      // abaikan jika storage tidak tersedia
    }

    const t0 = performance.now();
    fetch('/api/status')
      .then(() => setPingMs(Math.round(performance.now() - t0)))
      .catch(() => setPingMs(null));

    const updateClock = () => {
      const now = new Date();
      setClockText(now.toTimeString().slice(0, 8));
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);

    playStartBgm();

    const unlockAudio = () => {
      ensureAudioContext();
      if (audioRef.current && audioRef.current.paused) {
        playStartBgm();
      }
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });

    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [ensureAudioContext, playStartBgm]);

  const handleSelectTheme = (id: string) => {
    setThemeId(id);
    playStartBgm();
    playTrekRekSfx(ensureAudioContext());
    try {
      localStorage.setItem(STORAGE_THEME_KEY, id);
    } catch {
      // abaikan
    }
  };

  const handleHoverStart = () => {
    playStartBgm();
    playTrekRekSfx(ensureAudioContext());
  };

  const handleStart = useCallback(() => {
    playSoftClickSfx(ensureAudioContext());
    if (audioRef.current) {
      audioRef.current.pause();
    }
    try {
      sessionStorage.setItem(STORAGE_TRIGGER_LOADER_KEY, '1');
      window.dispatchEvent(new Event('kaalz:start-loader'));
    } catch {
      // abaikan
    }
    setVisible(false);
    if (window.location.pathname !== targetRoute) {
      router.push(targetRoute);
    }
  }, [ensureAudioContext, router, targetRoute]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, handleStart]);

  if (!visible) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        backgroundColor: '#090708',
        color: '#f4f4f5',
        overflow: 'hidden',
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
      }}
    >
      <style>{`
        @keyframes smScan {
          0% { top: 4%; opacity: 0; }
          15% { opacity: 0.65; }
          85% { opacity: 0.65; }
          100% { top: 92%; opacity: 0; }
        }
        @keyframes smEmber {
          0% { transform: translate(0, 0) scale(0.8) rotate(0deg); opacity: 0; }
          20% { opacity: 0.95; }
          100% { transform: translate(48px, -340px) scale(1.3) rotate(200deg); opacity: 0; }
        }
        @keyframes smTicker {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        @keyframes smPulse {
          0%, 100% { opacity: 0.5; }
          50% { opacity: 1; }
        }
        @keyframes smSpinSlow {
          to { transform: rotate(360deg); }
        }
        .sm-start-btn:hover {
          filter: brightness(1.12);
          transform: translateX(5px);
        }
      `}</style>

      <audio ref={audioRef} src="/sounds/start.mp3" autoPlay loop preload="auto" />

      <StartBackdropVideo />

      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `linear-gradient(90deg, rgba(9,7,8,0.92) 0%, rgba(9,7,8,0.64) 52%, rgba(9,7,8,0.34) 100%), radial-gradient(circle at 72% 45%, transparent 25%, rgba(9,7,8,0.8) 100%), repeating-linear-gradient(to bottom, rgba(255,255,255,0.02) 0px, rgba(255,255,255,0.02) 1px, transparent 1px, transparent 4px), linear-gradient(to right, ${theme.soft} 1px, transparent 1px), linear-gradient(to bottom, ${theme.soft} 1px, transparent 1px)`,
          backgroundSize: 'auto, auto, auto, 48px 48px, 48px 48px',
          pointerEvents: 'none',
        }}
      />

      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          height: '1.5px',
          zIndex: 3,
          background: `linear-gradient(90deg, transparent, ${ACCENT}, transparent)`,
          boxShadow: `0 0 18px ${theme.glow}`,
          animation: 'smScan 3.2s linear infinite',
          pointerEvents: 'none',
        }}
      />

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
            zIndex: 3,
            backgroundColor: i % 2 === 0 ? ACCENT : '#ffffff',
            boxShadow: `0 0 10px ${theme.glow}`,
            transform: 'rotate(45deg)',
            animation: `smEmber ${e.dur} linear ${e.delay} infinite`,
            pointerEvents: 'none',
          }}
        />
      ))}

      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: '14px',
          left: '14px',
          width: '22px',
          height: '22px',
          borderTop: `2px solid ${ACCENT}`,
          borderLeft: `2px solid ${ACCENT}`,
          zIndex: 5,
          pointerEvents: 'none',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: '14px',
          right: '14px',
          width: '22px',
          height: '22px',
          borderTop: `2px solid ${ACCENT}`,
          borderRight: `2px solid ${ACCENT}`,
          zIndex: 5,
          pointerEvents: 'none',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          bottom: '44px',
          left: '14px',
          width: '22px',
          height: '22px',
          borderBottom: `2px solid ${ACCENT}`,
          borderLeft: `2px solid ${ACCENT}`,
          zIndex: 5,
          pointerEvents: 'none',
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          bottom: '44px',
          right: '14px',
          width: '22px',
          height: '22px',
          borderBottom: `2px solid ${ACCENT}`,
          borderRight: `2px solid ${ACCENT}`,
          zIndex: 5,
          pointerEvents: 'none',
        }}
      />

      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          left: '20px',
          top: '50%',
          transform: 'translateY(-50%)',
          writingMode: 'vertical-rl',
          fontFamily: MONO,
          fontSize: '10.5px',
          letterSpacing: '0.32em',
          color: theme.border,
          zIndex: 4,
          pointerEvents: 'none',
        }}
      >
        REST API // JSON GATEWAY
      </div>
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          right: '20px',
          top: '50%',
          transform: 'translateY(-50%)',
          writingMode: 'vertical-rl',
          fontFamily: MONO,
          fontSize: '10.5px',
          letterSpacing: '0.32em',
          color: theme.border,
          zIndex: 4,
          pointerEvents: 'none',
        }}
      >
        HTTP APIS // ENDPOINT HUB
      </div>

      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: '14px',
          border: `1px solid ${theme.border}`,
          pointerEvents: 'none',
          zIndex: 4,
        }}
      />
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: '14px',
          bottom: '14px',
          left: '40px',
          width: '1px',
          backgroundColor: theme.border,
          pointerEvents: 'none',
          zIndex: 4,
        }}
      />

      <div
        style={{
          position: 'fixed',
          top: '24px',
          left: '54px',
          right: '36px',
          zIndex: 10,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '5px 12px',
            backgroundColor: 'rgba(9,7,8,0.8)',
            border: `1px solid ${theme.border}`,
            fontFamily: MONO,
            fontSize: '10px',
            letterSpacing: '0.14em',
            backdropFilter: 'blur(6px)',
          }}
        >
          <span
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '999px',
              backgroundColor: ACCENT,
              boxShadow: `0 0 10px ${theme.glow}`,
              animation: 'smPulse 1.8s infinite',
            }}
          />
          <span>REST API / APIS</span>
          <span style={{ color: '#71717a' }}>|</span>
          <span style={{ color: ACCENT }}>
            {pingMs !== null ? `PING ${pingMs}ms` : 'API READY'}
          </span>
          <span style={{ color: '#71717a' }}>|</span>
          <span>{clockText}</span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '6px 10px',
            backgroundColor: 'rgba(9,7,8,0.8)',
            border: '1px solid rgba(255,255,255,0.14)',
            backdropFilter: 'blur(6px)',
          }}
        >
          <span
            style={{
              fontFamily: MONO,
              fontSize: '10px',
              color: '#a1a1aa',
              letterSpacing: '0.1em',
            }}
          >
            ACCENT
          </span>
          {THEMES.map((t) => {
            const active = t.id === themeId;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTheme(t.id)}
                title={t.name}
                aria-label={`Tema ${t.name}`}
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '2px',
                  backgroundColor: t.accent,
                  border: active
                    ? '1.5px solid #ffffff'
                    : '1px solid rgba(255,255,255,0.25)',
                  cursor: 'pointer',
                }}
              />
            );
          })}
        </div>
      </div>

      <div
        style={{
          position: 'relative',
          zIndex: 8,
          maxWidth: '520px',
          padding: '84px 36px 48px 62px',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        <div>
          <div
            style={{
              fontFamily: MONO,
              fontSize: '10.5px',
              letterSpacing: '0.24em',
              color: ACCENT,
              marginBottom: '8px',
              fontWeight: 700,
            }}
          >
            REST API GATEWAY // ENDPOINT PORTAL
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ position: 'relative', width: '48px', height: '48px', flexShrink: 0 }}>
              <svg
                viewBox="0 0 64 64"
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: '-6px',
                  width: '60px',
                  height: '60px',
                  animation: 'smSpinSlow 12s linear infinite',
                }}
              >
                <circle
                  cx="32"
                  cy="32"
                  r="28"
                  fill="none"
                  stroke={ACCENT}
                  strokeWidth="1.2"
                  strokeDasharray="5 5"
                />
              </svg>
              <img
                src="/img/KaaLzLogo.png"
                alt="KaaLz API"
                width={48}
                height={48}
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: '6px',
                  objectFit: 'cover',
                  border: `1px solid ${ACCENT}`,
                  boxShadow: `0 0 18px ${theme.glow}`,
                }}
              />
            </div>

            <h1
              style={{
                margin: 0,
                fontFamily: MONO,
                fontSize: 'clamp(28px, 4vw, 36px)',
                fontWeight: 900,
                letterSpacing: '0.16em',
                lineHeight: 1.05,
                color: '#ffffff',
                textShadow: '0 2px 18px rgba(0,0,0,0.85)',
              }}
            >
              KAALZ API
            </h1>
          </div>

          <p
            style={{
              margin: '10px 0 0',
              fontSize: '12.5px',
              lineHeight: 1.5,
              color: 'rgba(244,244,245,0.82)',
            }}
          >
            Web REST API &amp; APIs explorer untuk menguji endpoint HTTP dan melihat respon JSON secara langsung.
          </p>

          <div
            style={{
              marginTop: '12px',
              height: '2px',
              width: '280px',
              background: `linear-gradient(90deg, ${ACCENT}, rgba(255,255,255,0.22), transparent)`,
            }}
          />
        </div>

        <button
          type="button"
          onMouseEnter={handleHoverStart}
          onClick={handleStart}
          className="sm-start-btn"
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '14px 18px',
            textAlign: 'left',
            cursor: 'pointer',
            backgroundColor: theme.soft,
            borderTop: `1px solid ${theme.border}`,
            borderRight: `1px solid ${theme.border}`,
            borderBottom: `1px solid ${theme.border}`,
            borderLeft: `4px solid ${ACCENT}`,
            color: '#ffffff',
            boxShadow: `0 0 28px ${theme.glow}`,
            transition: 'all 0.16s ease',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '16.5px',
              fontWeight: 800,
              letterSpacing: '0.04em',
            }}
          >
            <span style={{ color: ACCENT, fontFamily: MONO }}>▶</span>
            Start System
          </span>
          <span
            style={{
              fontFamily: MONO,
              fontSize: '10.5px',
              letterSpacing: '0.12em',
              color: ACCENT,
              fontWeight: 800,
            }}
          >
            LOADING → INDEX
          </span>
        </button>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            paddingLeft: '12px',
            borderLeft: `1px solid ${theme.border}`,
            fontFamily: MONO,
            fontSize: '10.5px',
            color: '#a1a1aa',
          }}
        >
          <span>
            <strong style={{ color: '#ffffff' }}>WEB TYPE:</strong> REST API / APIS GATEWAY (GET · JSON · ENDPOINTS)
          </span>
          <span>
            <strong style={{ color: ACCENT }}>Enter / Klik</strong> untuk menjalankan loading screen
          </span>
        </div>
      </div>

      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          bottom: '14px',
          left: '14px',
          right: '14px',
          height: '26px',
          backgroundColor: 'rgba(9,7,8,0.88)',
          borderTop: `1px solid ${theme.border}`,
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
            fontFamily: MONO,
            fontSize: '10px',
            letterSpacing: '0.16em',
            color: ACCENT,
            animation: 'smTicker 18s linear infinite',
          }}
        >
          {TICKER_TEXT + TICKER_TEXT}
        </div>
      </div>
    </div>
  );
}