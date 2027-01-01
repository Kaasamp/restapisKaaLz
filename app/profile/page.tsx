'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { preloadVoices, speak } from '@/lib/voice';

const ACCENT = '#ff1f4b';
const ACCENT_SOFT = 'rgba(255, 31, 75, 0.12)';
const ACCENT_BORDER = 'rgba(255, 31, 75, 0.38)';

const JP_LABELS: Record<string, string> = {
  beranda: 'ホーム',
  'Anime API': 'アニメページ',
  'Drama API': 'ドラマページ',
  'Drama China': 'ドラマページ',
  'My Profile': 'プロフィールページ',
};

const ROLES = [
  'Developer & API Enthusiast',
  'Creator of KaaLz API',
  '17 y.o. IT Student',
  'Backend & Next.js Builder',
];

const SKILLS = [
  { name: 'Next.js / TypeScript', level: 90 },
  { name: 'REST API Architecture', level: 94 },
  { name: 'Node.js & Scraping', level: 88 },
  { name: 'UI / Interactive Design', level: 82 },
];

type LangKey = 'id' | 'en' | 'jp' | 'kr';

const ABOUT_CONTENT: Record<LangKey, { label: string; lines: string[]; quote: string }> = {
  id: {
    label: 'ID',
    lines: [
      'Halo! Aku KaaLz, seorang pelajar IT berumur 17 tahun sekaligus pembuat KaaLz API.',
      'Suka ngulik teknologi, membangun REST API yang cepat, dan terus belajar hal baru di dunia pemrograman.',
      'Terima kasih sudah berkunjung dan mendukung KaaLz API!',
    ],
    quote: '"Kecil di usia, besar di rasa ingin tahu. Mulai dari kode sederhana, bangun sesuatu yang berguna."',
  },
  en: {
    label: 'EN',
    lines: [
      "Hey! I'm KaaLz, a 17-year-old IT student and creator of KaaLz API.",
      'I spend my time exploring code, building fast REST APIs, and turning ideas into real projects.',
      'Thanks for being here and supporting KaaLz API!',
    ],
    quote: '"First, solve the problem. Then, write the code."',
  },
  jp: {
    label: 'JP',
    lines: [
      'こんにちは！KaaLz APIの開発者、17歳のIT学生のKaaLzです。',
      'コードを書いたり、高速なREST APIを作ったり、新しい技術を学ぶのが大好きです。',
      'KaaLz APIを訪れて応援してくれてありがとう！',
    ],
    quote: '「まず問題を解決し、それからコードを書け。」',
  },
  kr: {
    label: 'KR',
    lines: [
      '안녕하세요! 저는 KaaLz API를 만든 17살 IT 학생 KaaLz입니다.',
      '코딩을 탐구하고 빠른 REST API를 만들며, 아이디어를 실제 프로젝트로 구현하는 것을 좋아합니다.',
      '방문해 주시고 KaaLz API를 응원해 주셔서 감사합니다!',
    ],
    quote: '"먼저 문제를 해결하고, 그다음에 코드를 작성하라."',
  },
};

const SIDEBAR_LINKS = [
  { id: 'profile', label: 'My Profile', desc: 'Tentang developer & info akun', href: '/profile', external: false },
  { id: 'whatsapp', label: 'WhatsApp Channel', desc: 'Update endpoint & info terbaru', href: 'https://whatsapp.com/channel/GANTI_LINK_KAMU', external: true },
  { id: 'discord', label: 'Discord', desc: 'Gabung komunitas & tanya jawab', href: 'https://discord.gg/GANTI_LINK_KAMU', external: true },
  { id: 'support', label: 'Support KaaLz', desc: 'Dukung pengembangan KaaLz API', href: 'https://saweria.co/GANTI_LINK_KAMU', external: true },
];

const RULER_TICKS = Array.from({ length: 41 }, (_, i) => i);

type TabKey = 'about' | 'stack' | 'status';

function WhatsAppIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
    </svg>
  );
}

function DiscordIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18.5 6.5a15.5 15.5 0 0 0-3.8-1.2l-.2.4a13 13 0 0 0-5 0l-.2-.4a15.5 15.5 0 0 0-3.8 1.2C3 10.2 2.4 13.8 2.7 17.3a15.7 15.7 0 0 0 4.7 2.4l1-1.4a10.2 10.2 0 0 1-1.6-.8l.4-.3a11.3 11.3 0 0 0 9.6 0l.4.3a10.2 10.2 0 0 1-1.6.8l1 1.4a15.7 15.7 0 0 0 4.7-2.4c.4-4-.7-7.5-2.8-10.8z" />
      <circle cx="9.2" cy="13.2" r="1.1" fill="currentColor" />
      <circle cx="14.8" cy="13.2" r="1.1" fill="currentColor" />
    </svg>
  );
}

function SidebarIcon({ id, color }: { id: string; color: string }) {
  if (id === 'profile') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    );
  }
  if (id === 'whatsapp') return <WhatsAppIcon />;
  if (id === 'discord') return <DiscordIcon />;
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [scrollY, setScrollY] = useState(0);

  const [tab, setTab] = useState<TabKey>('about');
  const [lang, setLang] = useState<LangKey>('id');
  const [time, setTime] = useState('--:--:--');
  const [roleIdx, setRoleIdx] = useState(0);
  const [typedRole, setTypedRole] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);

  const activeAbout = ABOUT_CONTENT[lang];

  // Preload suara Bahasa Jepang agar langsung bunyi tanpa jeda
  useEffect(() => {
    preloadVoices(
      [
        'ページを移動します。',
        'ホームへ移動します。',
        'アニメページへ移動します。',
        'ドラマページへ移動します。',
        'プロフィールページへ移動します。',
        'プロフィールリンクをコピーしました！',
      ],
      'jp'
    );
  }, []);

  // Navigasi dengan suara Bahasa Jepang
  const navigateWithVoice = (href: string, label: string, delaySec = 2) => {
    setSidebarOpen(false);
    window.speechSynthesis?.cancel();
    setIsReading(false);
    const jpTarget = JP_LABELS[label];
    speak(jpTarget ? `${jpTarget}へ移動します。` : 'ページを移動します。');
    setTimeout(() => {
      router.push(href);
    }, delaySec * 1000);
  };

  const stopReading = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsReading(false);
  };

  const readAbout = () => {
    if (!('speechSynthesis' in window)) {
      setToast('BROWSER TIDAK MENDUKUNG TEXT TO SPEECH');
      setTimeout(() => setToast(null), 2500);
      return;
    }

    if (isReading) {
      stopReading();
      return;
    }

    const languageMap: Record<LangKey, string> = {
      id: 'id-ID',
      en: 'en-US',
      jp: 'ja-JP',
      kr: 'ko-KR',
    };

    const targetLang = languageMap[lang];

    const textToRead = [
      ...activeAbout.lines,
      activeAbout.quote,
    ].join('. ');

    const utterance = new SpeechSynthesisUtterance(textToRead);

    utterance.lang = targetLang;
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;

    const selectVoice = () => {
      const voices = window.speechSynthesis.getVoices();

      const selectedVoice =
        voices.find(
          (voice) => voice.lang.toLowerCase() === targetLang.toLowerCase()
        ) ||
        voices.find(
          (voice) => voice.lang.toLowerCase().startsWith(lang === 'jp' ? 'ja' : lang)
        );

      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
    };

    selectVoice();

    utterance.onstart = () => setIsReading(true);
    utterance.onend = () => setIsReading(false);
    utterance.onerror = () => setIsReading(false);

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setTime(
        now.toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const current = ROLES[roleIdx];
    const speed = isDeleting ? 35 : 70;
    const timer = setTimeout(() => {
      if (!isDeleting) {
        setTypedRole(current.slice(0, typedRole.length + 1));
        if (typedRole.length + 1 === current.length) {
          setTimeout(() => setIsDeleting(true), 1700);
        }
      } else {
        setTypedRole(current.slice(0, typedRole.length - 1));
        if (typedRole.length - 1 === 0) {
          setIsDeleting(false);
          setRoleIdx((prev) => (prev + 1) % ROLES.length);
        }
      }
    }, speed);
    return () => clearTimeout(timer);
  }, [typedRole, isDeleting, roleIdx]);

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    stopReading();
  }, [lang]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setToast('LINK PROFIL DISALIN!');
    speak('プロフィールリンクをコピーしました！');
    setTimeout(() => setToast(null), 1800);
  };

  const rulerOffset = -(scrollY * 0.25) % 240;

  return (
    <div
      onMouseMove={(e) => setMousePos({ x: e.clientX, y: e.clientY })}
      style={{
        minHeight: '100vh',
        backgroundColor: '#0f080b',
        color: '#f4f4f5',
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
        position: 'relative',
        overflowX: 'hidden',
        backgroundImage:
          'linear-gradient(to right, rgba(255, 31, 75, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 31, 75, 0.04) 1px, transparent 1px)',
        backgroundSize: '48px 48px',
      }}
    >
      {/* Overlay Gelap Sidebar */}
      <div
        onClick={() => setSidebarOpen(false)}
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.65)',
          backdropFilter: 'blur(3px)',
          zIndex: 40,
          opacity: sidebarOpen ? 1 : 0,
          pointerEvents: sidebarOpen ? 'auto' : 'none',
          transition: 'opacity 0.25s ease',
        }}
      />

      {/* Sidebar Drawer */}
      <aside
        aria-label="Sidebar Navigasi"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          bottom: 0,
          width: '280px',
          maxWidth: '85vw',
          backgroundColor: '#140a0e',
          borderRight: '1px solid #2e1a21',
          zIndex: 50,
          display: 'flex',
          flexDirection: 'column',
          transform: sidebarOpen ? 'translateX(0)' : 'translateX(-100%)',
          transition: 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid #2e1a21',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img
              src="/img/KaaLzLogo.png"
              alt="KaaLz API Logo"
              width={28}
              height={28}
              style={{ borderRadius: '6px', objectFit: 'cover', border: `1px solid ${ACCENT_BORDER}` }}
            />
            <span style={{ fontWeight: 800, fontSize: '15px', fontFamily: 'monospace', color: '#fafafa' }}>
              KaaLz API
            </span>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup sidebar"
            style={{
              backgroundColor: '#1f1116',
              color: '#a1a1aa',
              border: '1px solid #2e1a21',
              borderRadius: '4px',
              width: '28px',
              height: '28px',
              cursor: 'pointer',
              fontSize: '16px',
            }}
          >
            ×
          </button>
        </div>

        <div style={{ padding: '16px 14px', flex: 1 }}>
          <div style={{ fontSize: '10.5px', fontFamily: 'monospace', color: '#71717a', letterSpacing: '0.08em', padding: '0 8px 10px' }}>
            // MENU_UTAMA
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {SIDEBAR_LINKS.map((item) => {
              const content = (
                <>
                  <div
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '6px',
                      backgroundColor: '#1f1116',
                      border: '1px solid #2e1a21',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      color: item.id === 'support' || item.id === 'profile' ? ACCENT : '#f4f4f5',
                    }}
                  >
                    <SidebarIcon id={item.id} color={item.id === 'support' || item.id === 'profile' ? ACCENT : '#f4f4f5'} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                    <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#fafafa' }}>{item.label}</span>
                    <span style={{ fontSize: '11.5px', color: '#71717a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.desc}
                    </span>
                  </div>
                </>
              );
              return item.external ? (
                <a key={item.id} href={item.href} target="_blank" rel="noopener noreferrer" className="sidebar-item" onClick={() => setSidebarOpen(false)}>
                  {content}
                </a>
              ) : (
                <button
                  key={item.id}
                  type="button"
                  className="sidebar-item"
                  onClick={() => navigateWithVoice(item.href, item.label, 2)}
                  style={{ width: '100%', textAlign: 'left', backgroundColor: 'transparent', cursor: 'pointer' }}
                >
                  {content}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ padding: '12px 18px', borderTop: '1px solid #2e1a21', fontSize: '11px', fontFamily: 'monospace', color: '#71717a', display: 'flex', justifyContent: 'space-between' }}>
          <span>STATUS: ONLINE</span>
          <span style={{ color: ACCENT }}>v2.6</span>
        </div>
      </aside>

      {/* Penggaris Vertikal Kiri */}
      <div className="hud-ruler hud-ruler-left" aria-hidden="true">
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
            transform: `translateY(${rulerOffset}px)`,
            transition: 'transform 0.08s linear',
          }}
        >
          {RULER_TICKS.map((t) => (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  width: t % 5 === 0 ? '14px' : '7px',
                  height: '1px',
                  backgroundColor: t % 5 === 0 ? 'rgba(255, 31, 75, 0.65)' : 'rgba(255, 255, 255, 0.16)',
                }}
              />
              {t % 5 === 0 && (
                <span style={{ fontSize: '9px', color: '#a1a1aa', fontFamily: 'monospace' }}>
                  {String(t * 10 + Math.floor(scrollY / 10)).padStart(3, '0')}
                </span>
              )}
            </div>
          ))}
        </div>
        <div
          style={{
            position: 'fixed',
            left: 0,
            top: `${mousePos.y}px`,
            width: '22px',
            height: '2px',
            backgroundColor: ACCENT,
            transform: 'translateY(-1px)',
            transition: 'top 0.04s linear',
          }}
        />
      </div>

      {/* Penggaris Vertikal Kanan */}
      <div className="hud-ruler hud-ruler-right" aria-hidden="true">
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
            transform: `translateY(${rulerOffset}px)`,
            transition: 'transform 0.08s linear',
          }}
        >
          {RULER_TICKS.map((t) => (
            <div key={t} style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
              {t % 5 === 0 && (
                <span style={{ fontSize: '9px', color: '#a1a1aa', fontFamily: 'monospace' }}>
                  {String(t * 10 + Math.floor(scrollY / 10)).padStart(3, '0')}
                </span>
              )}
              <span
                style={{
                  width: t % 5 === 0 ? '14px' : '7px',
                  height: '1px',
                  backgroundColor: t % 5 === 0 ? 'rgba(255, 31, 75, 0.65)' : 'rgba(255, 255, 255, 0.16)',
                }}
              />
            </div>
          ))}
        </div>
        <div
          style={{
            position: 'fixed',
            right: 0,
            top: `${mousePos.y}px`,
            width: '22px',
            height: '2px',
            backgroundColor: ACCENT,
            transform: 'translateY(-1px)',
            transition: 'top 0.04s linear',
          }}
        />
      </div>

      {/* Sudut Siku Frame Layar */}
      <div className="visor-corner visor-tl" aria-hidden="true" />
      <div className="visor-corner visor-tr" aria-hidden="true" />
      <div className="visor-corner visor-bl" aria-hidden="true" />
      <div className="visor-corner visor-br" aria-hidden="true" />

      <style>{`
        @keyframes pulseDot {
          0% { box-shadow: 0 0 0 0 rgba(255, 31, 75, 0.75); }
          70% { box-shadow: 0 0 0 7px rgba(255, 31, 75, 0); }
          100% { box-shadow: 0 0 0 0 rgba(255, 31, 75, 0); }
        }
        @keyframes revealUp {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes scanLine {
          0% { top: -10%; opacity: 0; }
          15% { opacity: 0.55; }
          85% { opacity: 0.55; }
          100% { top: 110%; opacity: 0; }
        }
        @keyframes blink {
          0%, 49% { opacity: 1; }
          50%, 100% { opacity: 0; }
        }
        @keyframes fillBar {
          from { width: 0%; }
          to { width: var(--target); }
        }
        .sidebar-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px;
          border-radius: 6px;
          border: 1px solid transparent;
          text-decoration: none;
          transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
        }
        .sidebar-item:hover {
          background-color: #1f1116;
          border-color: ${ACCENT_BORDER};
          transform: translateX(3px);
        }
        .hud-ruler {
          position: fixed;
          top: 64px;
          bottom: 24px;
          width: 48px;
          overflow: hidden;
          pointer-events: none;
          z-index: 5;
        }
        .hud-ruler-left { left: 8px; }
        .hud-ruler-right { right: 8px; }
        @media (max-width: 1180px) {
          .hud-ruler { display: none; }
        }
        .visor-corner {
          position: fixed;
          width: 18px;
          height: 18px;
          pointer-events: none;
          z-index: 15;
          border-color: rgba(255, 31, 75, 0.55);
          border-style: solid;
          border-width: 0;
        }
        .visor-tl { top: 68px; left: 10px; border-top-width: 1.5px; border-left-width: 1.5px; }
        .visor-tr { top: 68px; right: 10px; border-top-width: 1.5px; border-right-width: 1.5px; }
        .visor-bl { bottom: 10px; left: 10px; border-bottom-width: 1.5px; border-left-width: 1.5px; }
        .visor-br { bottom: 10px; right: 10px; border-bottom-width: 1.5px; border-right-width: 1.5px; }
        .scan-bar {
          position: absolute;
          left: 0;
          right: 0;
          height: 1.5px;
          background: linear-gradient(90deg, transparent, ${ACCENT}, transparent);
          pointer-events: none;
          animation: scanLine 4.5s linear infinite;
        }
        .hud-bracket {
          position: absolute;
          width: 10px;
          height: 10px;
          border-color: ${ACCENT};
          border-style: solid;
          border-width: 0;
          pointer-events: none;
        }
        .live-dot {
          display: inline-block;
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: ${ACCENT};
          margin-right: 7px;
          animation: pulseDot 2s infinite;
        }
        .fade-up {
          opacity: 0;
          animation: revealUp 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .skill-fill {
          animation: fillBar 0.85s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .tab-btn {
          flex: 1;
          padding: 7px 12px;
          border-radius: 4px;
          border: 1px solid #2e1a21;
          background: #140a0e;
          color: #a1a1aa;
          font-size: 11.5px;
          font-weight: 700;
          font-family: monospace;
          cursor: pointer;
          transition: all 0.18s ease;
        }
        .tab-btn:hover { color: #fafafa; border-color: ${ACCENT_BORDER}; }
        .tab-btn-active { background: ${ACCENT_SOFT}; border-color: ${ACCENT}; color: #fafafa; }
        .lang-btn {
          padding: 3px 9px;
          border-radius: 3px;
          border: 1px solid #2e1a21;
          background: #0f080b;
          color: #a1a1aa;
          font-size: 10.5px;
          font-weight: 700;
          font-family: monospace;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .lang-btn:hover { color: #fafafa; border-color: ${ACCENT_BORDER}; }
        .lang-btn-active { background: ${ACCENT_SOFT}; border-color: ${ACCENT}; color: ${ACCENT}; }
        .social-btn {
          width: 36px;
          height: 36px;
          border-radius: 4px;
          background: #1f1116;
          border: 1px solid #2e1a21;
          color: #f4f4f5;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          transition: border-color 0.18s ease, color 0.18s ease, transform 0.18s ease;
        }
        .social-btn:hover {
          border-color: ${ACCENT};
          color: ${ACCENT};
          transform: translateY(-2px);
        }
      `}</style>

      {/* Top Navbar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          backgroundColor: 'rgba(15, 8, 11, 0.92)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid #2e1a21',
        }}
      >
        <div
          style={{
            maxWidth: '1080px',
            margin: '0 auto',
            padding: '12px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka sidebar"
              style={{
                backgroundColor: '#1f1116',
                border: '1px solid #2e1a21',
                borderRadius: '5px',
                width: '34px',
                height: '34px',
                display: 'inline-flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                cursor: 'pointer',
              }}
            >
              <span style={{ width: '16px', height: '1.5px', backgroundColor: '#fafafa' }} />
              <span style={{ width: '16px', height: '1.5px', backgroundColor: ACCENT }} />
              <span style={{ width: '16px', height: '1.5px', backgroundColor: '#fafafa' }} />
            </button>

            <button
              type="button"
              onClick={() => navigateWithVoice('/', 'beranda', 2)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                color: '#fafafa',
                fontWeight: 800,
                fontSize: '16px',
                letterSpacing: '0.03em',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              }}
            >
              <img
                src="/img/KaaLzLogo.png"
                alt="KaaLz API Logo"
                width={32}
                height={32}
                style={{ borderRadius: '6px', objectFit: 'cover', border: `1px solid ${ACCENT_BORDER}` }}
              />
              KaaLz API
            </button>
          </div>

          <nav style={{ display: 'flex', alignItems: 'center', gap: '20px', fontSize: '13px', fontFamily: 'monospace' }}>
            <button type="button" onClick={() => navigateWithVoice('/', 'beranda', 2)} style={navLinkBtnStyle}>
              HOME
            </button>
            <button type="button" onClick={() => navigateWithVoice('/anime', 'Anime API', 2)} style={navLinkBtnStyle}>
              ANIME
            </button>
            <button type="button" onClick={() => navigateWithVoice('/drama', 'Drama API', 2)} style={navLinkBtnStyle}>
              DRAMA
            </button>
            <span
              style={{
                fontSize: '11px',
                color: '#f4f4f5',
                backgroundColor: '#1f1116',
                border: `1px solid ${ACCENT_BORDER}`,
                padding: '4px 10px',
                borderRadius: '4px',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <span className="live-dot" />
              ONLINE
            </span>
          </nav>
        </div>
      </header>

      <main style={{ position: 'relative', zIndex: 1, maxWidth: '1080px', margin: '0 auto', padding: '22px 28px 64px' }}>
        {/* Telemetry Strip */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '11px',
            color: '#a1a1aa',
            borderBottom: '1px solid #2e1a21',
            paddingBottom: '10px',
            marginBottom: '48px',
            letterSpacing: '0.06em',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <span>SYS // KAALZ_PROFILE_HUD</span>
          <span>
            X:{String(mousePos.x).padStart(4, '0')} &nbsp;|&nbsp; Y:{String(mousePos.y).padStart(4, '0')} &nbsp;|&nbsp; SCR:{String(Math.round(scrollY)).padStart(4, '0')}
          </span>
          <span>{time} WIB</span>
        </div>

        {/* Profile Center Block */}
        <div
          className="fade-up"
          style={{
            maxWidth: '640px',
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '24px',
          }}
        >
          {/* Nama & Typewriter Role */}
          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                display: 'inline-block',
                fontSize: '11px',
                fontWeight: 700,
                fontFamily: 'monospace',
                color: ACCENT,
                backgroundColor: ACCENT_SOFT,
                border: `1px solid ${ACCENT_BORDER}`,
                padding: '4px 10px',
                borderRadius: '4px',
                marginBottom: '12px',
                letterSpacing: '0.06em',
              }}
            >
              CREATOR_PROFILE
            </div>

            <h1
              style={{
                margin: 0,
                fontSize: 'clamp(34px, 6vw, 48px)',
                fontWeight: 800,
                letterSpacing: '0.05em',
                color: '#fafafa',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              }}
            >
              KAA<span style={{ color: ACCENT }}>LZ</span>
            </h1>
            <p style={{ margin: '8px 0 0', fontSize: '14.5px', color: '#a1a1aa', minHeight: '1.5em' }}>
              {typedRole}
              <span
                style={{
                  display: 'inline-block',
                  width: '2.5px',
                  height: '1em',
                  backgroundColor: ACCENT,
                  marginLeft: '4px',
                  verticalAlign: '-0.12em',
                  animation: 'blink 0.85s step-end infinite',
                }}
              />
            </p>
          </div>

          {/* Kartu Profil HUD */}
          <section
            style={{
              width: '100%',
              backgroundColor: '#170d11',
              border: '1px solid #2e1a21',
              borderRadius: '6px',
              padding: '26px',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div className="scan-bar" />
            <span className="hud-bracket" style={{ top: 0, left: 0, borderTopWidth: '2px', borderLeftWidth: '2px' }} />
            <span className="hud-bracket" style={{ top: 0, right: 0, borderTopWidth: '2px', borderRightWidth: '2px' }} />
            <span className="hud-bracket" style={{ bottom: 0, left: 0, borderBottomWidth: '2px', borderLeftWidth: '2px' }} />
            <span className="hud-bracket" style={{ bottom: 0, right: 0, borderBottomWidth: '2px', borderRightWidth: '2px' }} />

            {/* Header Avatar + Tab */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', alignItems: 'center', marginBottom: '22px' }}>
              <img
                src="/img/KaaLzLogo.png"
                alt="Foto Profil KaaLz"
                width={86}
                height={86}
                style={{
                  borderRadius: '6px',
                  objectFit: 'cover',
                  border: `1.5px solid ${ACCENT}`,
                  flexShrink: 0,
                }}
              />

              <div style={{ flex: 1, minWidth: '200px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 800, color: '#fafafa', fontFamily: 'monospace' }}>
                    KaaLz
                  </h2>
                  <span
                    style={{
                      fontSize: '10px',
                      fontFamily: 'monospace',
                      fontWeight: 700,
                      color: ACCENT,
                      backgroundColor: ACCENT_SOFT,
                      border: `1px solid ${ACCENT_BORDER}`,
                      padding: '2px 7px',
                      borderRadius: '3px',
                    }}
                  >
                    FOUNDER
                  </span>
                </div>
                <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#a1a1aa' }}>
                  Maintainer of KaaLz API Gateway
                </p>

                <div style={{ display: 'flex', gap: '6px' }}>
                  <button onClick={() => setTab('about')} className={`tab-btn ${tab === 'about' ? 'tab-btn-active' : ''}`}>
                    ABOUT
                  </button>
                  <button onClick={() => { stopReading(); setTab('stack'); }} className={`tab-btn ${tab === 'stack' ? 'tab-btn-active' : ''}`}>
                    STACK
                  </button>
                  <button onClick={() => { stopReading(); setTab('status'); }} className={`tab-btn ${tab === 'status' ? 'tab-btn-active' : ''}`}>
                    STATUS
                  </button>
                </div>
              </div>
            </div>

            {/* Isi Tab */}
            <div style={{ minHeight: '155px' }}>
              {tab === 'about' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {/* Switcher Bahasa */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '10.5px', fontFamily: 'monospace', color: '#71717a', letterSpacing: '0.06em' }}>
                      // LANG: {lang.toUpperCase()}
                    </span>
                    <div style={{ display: 'flex', gap: '5px' }}>
                      {(['id', 'en', 'jp', 'kr'] as LangKey[]).map((key) => (
                        <button
                          key={key}
                          onClick={() => {
                            stopReading();
                            setLang(key);
                          }}
                          className={`lang-btn ${lang === key ? 'lang-btn-active' : ''}`}
                        >
                          {ABOUT_CONTENT[key].label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Tombol Text To Speech */}
                  <button
                    type="button"
                    onClick={readAbout}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '9px',
                      width: '100%',
                      padding: '11px 14px',
                      backgroundColor: isReading ? ACCENT_SOFT : '#1f1116',
                      color: isReading ? ACCENT : '#fafafa',
                      border: `1px solid ${isReading ? ACCENT : '#2e1a21'}`,
                      borderRadius: '5px',
                      fontSize: '11px',
                      fontWeight: 800,
                      fontFamily: 'monospace',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <span>{isReading ? '■' : '▶'}</span>
                    {isReading ? 'HENTIKAN SUARA' : 'DENGARKAN PROFIL'}
                    <span style={{ marginLeft: 'auto', opacity: 0.65 }}>
                      {lang.toUpperCase()}
                    </span>
                  </button>

                  {/* Teks About sesuai Bahasa */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '14px', lineHeight: 1.65, color: '#d4d4d8' }}>
                    {activeAbout.lines.map((line, i) => (
                      <p key={i} style={{ margin: 0 }}>
                        {line}
                      </p>
                    ))}
                    <p style={{ margin: '4px 0 0', color: '#a1a1aa', fontStyle: 'italic', fontSize: '13px' }}>
                      {activeAbout.quote}
                    </p>
                  </div>
                </div>
              )}

              {tab === 'stack' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {SKILLS.map((sk) => (
                    <div key={sk.name}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '5px', fontFamily: 'monospace' }}>
                        <span style={{ color: '#f4f4f5' }}>{sk.name}</span>
                        <span style={{ color: ACCENT }}>{sk.level}%</span>
                      </div>
                      <div style={{ height: '6px', backgroundColor: '#0f080b', borderRadius: '3px', overflow: 'hidden', border: '1px solid #2e1a21' }}>
                        <div
                          className="skill-fill"
                          style={{ '--target': `${sk.level}%`, height: '100%', backgroundColor: ACCENT } as React.CSSProperties}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {tab === 'status' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
                  <div style={miniStatBox}>
                    <span style={miniStatLabel}>ACTIVITY</span>
                    <strong style={{ fontSize: '13.5px', color: '#fafafa' }}>Building API</strong>
                  </div>
                  <div style={miniStatBox}>
                    <span style={miniStatLabel}>AVAILABILITY</span>
                    <strong style={{ fontSize: '13.5px', color: ACCENT }}>Open Collab</strong>
                  </div>
                  <div style={miniStatBox}>
                    <span style={miniStatLabel}>PROJECT</span>
                    <strong style={{ fontSize: '13.5px', color: '#fafafa' }}>KaaLz API v2.6</strong>
                  </div>
                  <div style={miniStatBox}>
                    <span style={miniStatLabel}>FORMAT</span>
                    <strong style={{ fontSize: '13.5px', color: '#fafafa' }}>JSON</strong>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Kartu: Sosmed & Copy Link */}
            <div
              style={{
                marginTop: '20px',
                paddingTop: '16px',
                borderTop: '1px solid #2e1a21',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', gap: '8px' }}>
                <a href="https://whatsapp.com/channel/GANTI_LINK_KAMU" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="social-btn">
                  <WhatsAppIcon />
                </a>
                <a href="https://tiktok.com/@GANTI_USERNAME_KAMU" target="_blank" rel="noopener noreferrer" aria-label="TikTok" className="social-btn">
                  <TikTokIcon />
                </a>
                <a href="https://discord.gg/GANTI_LINK_KAMU" target="_blank" rel="noopener noreferrer" aria-label="Discord" className="social-btn">
                  <DiscordIcon />
                </a>
              </div>

              <button
                onClick={handleCopyLink}
                style={{
                  backgroundColor: ACCENT,
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '8px 14px',
                  fontSize: '11.5px',
                  fontWeight: 800,
                  fontFamily: 'monospace',
                  cursor: 'pointer',
                }}
              >
                {toast ? 'COPIED!' : 'COPY PROFILE LINK'}
              </button>
            </div>
          </section>

          {/* Jam Digital HUD */}
          <div
            style={{
              backgroundColor: '#170d11',
              border: '1px solid #2e1a21',
              borderRadius: '4px',
              padding: '10px 24px',
              fontSize: '18px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: '#fafafa',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            }}
          >
            {time} <span style={{ color: ACCENT, fontSize: '12px' }}>WIB</span>
          </div>
        </div>
      </main>
    </div>
  );
}

const navLinkBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#a1a1aa',
  cursor: 'pointer',
  fontFamily: 'monospace',
  fontSize: '13px',
  padding: 0,
};

const miniStatBox: React.CSSProperties = {
  backgroundColor: '#0f080b',
  border: '1px solid #2e1a21',
  borderRadius: '4px',
  padding: '12px',
  display: 'flex',
  flexDirection: 'column',
  gap: '3px',
};

const miniStatLabel: React.CSSProperties = {
  fontSize: '10px',
  fontFamily: 'monospace',
  color: '#71717a',
  letterSpacing: '0.08em',
};