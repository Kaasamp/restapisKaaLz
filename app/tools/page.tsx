'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { preloadVoices, speak } from '@/lib/voice';

const ACCENT = '#ff1f4b';
const ACCENT_BRIGHT = '#ff3b63';
const ACCENT_DARK = '#2a0810';
const ACCENT_SOFT = 'rgba(255, 31, 75, 0.16)';
const ACCENT_BORDER = 'rgba(255, 31, 75, 0.55)';

const JP_LABELS: Record<string, string> = {
  beranda: 'ホーム',
  'My Profile': 'プロフィールページ',
  Tools: 'ツールページ',
};

const SIDEBAR_LINKS = [
  { id: 'home', label: 'beranda', desc: 'Kembali ke beranda & API index', href: '/' },
  { id: 'profile', label: 'My Profile', desc: 'Tentang developer & info akun', href: '/profile' },
  { id: 'tools', label: 'Tools', desc: 'Pusat utilitas HD, JSON, Base64 & UUID', href: '/tools' },
  { id: 'photohd', label: 'Photo HD Tool', desc: 'Buka komponen HD Studio langsung', href: '/components/photohd' },
];

type ToolTab = 'json' | 'codec';

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export default function AppToolsPage() {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [scrollY, setScrollY] = useState(0);
  const [time, setTime] = useState('--:--:--');
  const [toast, setToast] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<ToolTab>('json');

  // --- State JSON Formatter ---
  const [jsonInput, setJsonInput] = useState<string>(
    '{"status":true,"gateway":"KaaLz API","theme":"red-hud","endpoints":["anime","drama"]}'
  );
  const [jsonStatus, setJsonStatus] = useState<string | null>(null);
  const [jsonIsError, setJsonIsError] = useState(false);

  // --- State Base64 & UUID ---
  const [textInput, setTextInput] = useState<string>('KaaLz API Gateway');
  const [codecOutput, setCodecOutput] = useState<string>('');
  const [uuidValue, setUuidValue] = useState<string>(() => generateUuidV4());

  const showToast = useCallback((msg: string, jpVoice?: string) => {
    setToast(msg);
    if (jpVoice) speak(jpVoice);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2000);
  }, []);

  useEffect(() => {
    preloadVoices(
      [
        'ページを移動します。',
        'ホームへ移動します。',
        'プロフィールページへ移動します。',
        'クリップボードにコピーしました。',
      ],
      'jp'
    );
  }, []);

  const navigateWithVoice = (href: string, label: string, delaySec = 1.2) => {
    setSidebarOpen(false);
    const jpTarget = JP_LABELS[label];
    speak(jpTarget ? `${jpTarget}へ移動します。` : 'ページを移動します。');
    setTimeout(() => {
      router.push(href);
    }, delaySec * 1000);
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

  const handleFormatJson = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      setJsonInput(JSON.stringify(parsed, null, 2));
      setJsonIsError(false);
      setJsonStatus('VALID JSON · FORMATTED');
      showToast('JSON DIFORMAT!');
    } catch (err) {
      setJsonIsError(true);
      setJsonStatus(err instanceof Error ? err.message : 'Invalid JSON');
    }
  };

  const handleMinifyJson = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      setJsonInput(JSON.stringify(parsed));
      setJsonIsError(false);
      setJsonStatus('VALID JSON · MINIFIED');
      showToast('JSON DIMINIFY!');
    } catch (err) {
      setJsonIsError(true);
      setJsonStatus(err instanceof Error ? err.message : 'Invalid JSON');
    }
  };

  const handleEncodeBase64 = () => {
    try {
      const bytes = new TextEncoder().encode(textInput);
      let bin = '';
      bytes.forEach((b) => {
        bin += String.fromCharCode(b);
      });
      setCodecOutput(btoa(bin));
      showToast('ENCODED BASE64!');
    } catch {
      setCodecOutput('Gagal encode Base64');
    }
  };

  const handleDecodeBase64 = () => {
    try {
      const bin = atob(textInput.trim());
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      setCodecOutput(new TextDecoder().decode(bytes));
      showToast('DECODED BASE64!');
    } catch {
      setCodecOutput('Input Base64 tidak valid');
    }
  };

  const handleCopyText = (val: string) => {
    if (!val) return;
    navigator.clipboard?.writeText(val);
    showToast('DISALIN!', 'クリップボードにコピーしました。');
  };

  return (
    <div
      onMouseMove={(e) => setMousePos({ x: e.clientX, y: e.clientY })}
      style={{
        minHeight: '100vh',
        backgroundColor: '#120508',
        color: '#ffe4ea',
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
        position: 'relative',
        overflowX: 'hidden',
        backgroundImage:
          'radial-gradient(circle at 50% 0%, rgba(255, 31, 75, 0.18), transparent 60%), linear-gradient(to right, rgba(255, 31, 75, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 31, 75, 0.08) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 48px 48px, 48px 48px',
      }}
    >
      {/* Overlay Gelap Sidebar */}
      <div
        onClick={() => setSidebarOpen(false)}
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(18, 2, 6, 0.72)',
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
          backgroundColor: '#18060b',
          borderRight: `1px solid ${ACCENT_BORDER}`,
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
            borderBottom: `1px solid ${ACCENT_BORDER}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img
              src="/img/KaaLzLogo.png"
              alt="KaaLz API Logo"
              width={28}
              height={28}
              style={{
                borderRadius: '6px',
                objectFit: 'cover',
                border: `1px solid ${ACCENT}`,
              }}
            />
            <span
              style={{
                fontWeight: 800,
                fontSize: '15px',
                fontFamily: 'monospace',
                color: '#ffccd6',
              }}
            >
              KaaLz API
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup sidebar"
            style={{
              backgroundColor: ACCENT_SOFT,
              color: ACCENT_BRIGHT,
              border: `1px solid ${ACCENT_BORDER}`,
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
          <div
            style={{
              fontSize: '10.5px',
              fontFamily: 'monospace',
              color: ACCENT_BRIGHT,
              letterSpacing: '0.08em',
              padding: '0 8px 10px',
            }}
          >
            // MENU_NAVIGASI
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {SIDEBAR_LINKS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="sidebar-item"
                onClick={() => navigateWithVoice(item.href, item.label, 1.2)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  backgroundColor: 'transparent',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '6px',
                    backgroundColor: ACCENT_SOFT,
                    border: `1px solid ${ACCENT_BORDER}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    color: ACCENT_BRIGHT,
                    fontFamily: 'monospace',
                    fontSize: '11px',
                    fontWeight: 800,
                  }}
                >
                  {item.id === 'tools' || item.id === 'photohd' ? 'HD' : '→'}
                </div>
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                    minWidth: 0,
                  }}
                >
                  <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#ffe4ea' }}>
                    {item.label}
                  </span>
                  <span
                    style={{
                      fontSize: '11.5px',
                      color: '#d48495',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {item.desc}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            padding: '12px 18px',
            borderTop: `1px solid ${ACCENT_BORDER}`,
            fontSize: '11px',
            fontFamily: 'monospace',
            color: '#d48495',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>APP/TOOLS: READY</span>
          <span style={{ color: ACCENT_BRIGHT }}>RED HUB</span>
        </div>
      </aside>

      {/* Sudut Siku Frame Layar */}
      <div className="visor-corner visor-tl" aria-hidden="true" />
      <div className="visor-corner visor-tr" aria-hidden="true" />
      <div className="visor-corner visor-bl" aria-hidden="true" />
      <div className="visor-corner visor-br" aria-hidden="true" />

      <style>{`
        @keyframes pulseDot {
          0% { box-shadow: 0 0 0 0 rgba(255, 31, 75, 0.85); }
          70% { box-shadow: 0 0 0 7px rgba(255, 31, 75, 0); }
          100% { box-shadow: 0 0 0 0 rgba(255, 31, 75, 0); }
        }
        @keyframes revealUp {
          from { opacity: 0; transform: translateY(14px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes scanLine {
          0% { top: -10%; opacity: 0; }
          15% { opacity: 0.75; }
          85% { opacity: 0.75; }
          100% { top: 110%; opacity: 0; }
        }
        .sidebar-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px;
          border-radius: 6px;
          border: 1px solid transparent;
          transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
        }
        .sidebar-item:hover {
          background-color: ${ACCENT_SOFT};
          border-color: ${ACCENT};
          transform: translateX(3px);
        }
        .red-card {
          position: relative;
          background: linear-gradient(160deg, #260910 0%, #19050a 100%);
          border: 1px solid ${ACCENT_BORDER};
          border-radius: 6px;
          padding: 16px 18px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          overflow: hidden;
          text-decoration: none;
          cursor: pointer;
          transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
        }
        .red-card:hover {
          transform: translateY(-2px);
          border-color: ${ACCENT};
          box-shadow: 0 0 24px rgba(255, 31, 75, 0.25);
        }
        .red-card-active {
          border-color: ${ACCENT};
          box-shadow: 0 0 24px rgba(255, 31, 75, 0.25);
        }
        .visor-corner {
          position: fixed;
          width: 18px;
          height: 18px;
          pointer-events: none;
          z-index: 15;
          border-color: ${ACCENT};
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
          background: linear-gradient(90deg, transparent, ${ACCENT_BRIGHT}, transparent);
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
          background: ${ACCENT_BRIGHT};
          margin-right: 7px;
          animation: pulseDot 2s infinite;
        }
        .fade-up {
          opacity: 0;
          animation: revealUp 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .tool-pill {
          flex: 1;
          min-width: 120px;
          padding: 9px 12px;
          border-radius: 4px;
          border: 1px solid ${ACCENT_BORDER};
          background: #1b060b;
          color: #f39fb0;
          font-size: 11.5px;
          font-weight: 700;
          font-family: monospace;
          cursor: pointer;
          transition: all 0.18s ease;
        }
        .tool-pill:hover {
          color: #ffe4ea;
          border-color: ${ACCENT};
        }
        .tool-pill-active {
          background: ${ACCENT};
          border-color: ${ACCENT_BRIGHT};
          color: #ffffff;
        }
      `}</style>

      {/* Top Navbar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          backgroundColor: 'rgba(20, 4, 8, 0.94)',
          backdropFilter: 'blur(10px)',
          borderBottom: `1px solid ${ACCENT_BORDER}`,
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
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka sidebar"
              style={{
                backgroundColor: ACCENT_SOFT,
                border: `1px solid ${ACCENT_BORDER}`,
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
              <span style={{ width: '16px', height: '1.5px', backgroundColor: '#ffccd6' }} />
              <span style={{ width: '16px', height: '1.5px', backgroundColor: ACCENT_BRIGHT }} />
              <span style={{ width: '16px', height: '1.5px', backgroundColor: '#ffccd6' }} />
            </button>

            <button
              type="button"
              onClick={() => navigateWithVoice('/', 'beranda', 1.2)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                color: '#ffccd6',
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
                style={{
                  borderRadius: '6px',
                  objectFit: 'cover',
                  border: `1px solid ${ACCENT}`,
                }}
              />
              KaaLz API
            </button>
          </div>

          <nav
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '20px',
              fontSize: '13px',
              fontFamily: 'monospace',
            }}
          >
            <button
              type="button"
              onClick={() => navigateWithVoice('/', 'beranda', 1.2)}
              style={navLinkBtnStyle}
            >
              HOME
            </button>
            <button
              type="button"
              onClick={() => navigateWithVoice('/profile', 'My Profile', 1.2)}
              style={navLinkBtnStyle}
            >
              PROFILE
            </button>
            <span
              style={{
                fontSize: '11px',
                color: '#ffffff',
                backgroundColor: ACCENT,
                border: `1px solid ${ACCENT_BRIGHT}`,
                padding: '4px 10px',
                borderRadius: '4px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <span className="live-dot" />
              APP/TOOLS
            </span>
          </nav>
        </div>
      </header>

      <main
        style={{
          position: 'relative',
          zIndex: 1,
          maxWidth: '1080px',
          margin: '0 auto',
          padding: '22px 28px 64px',
        }}
      >
        {/* Telemetry Strip */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '11px',
            color: '#f39fb0',
            borderBottom: `1px solid ${ACCENT_BORDER}`,
            paddingBottom: '10px',
            marginBottom: '32px',
            letterSpacing: '0.06em',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <span>SYS // APP_TOOLS_RED</span>
          <span>
            X:{String(mousePos.x).padStart(4, '0')} &nbsp;|&nbsp; Y:
            {String(mousePos.y).padStart(4, '0')} &nbsp;|&nbsp; SCR:
            {String(Math.round(scrollY)).padStart(4, '0')}
          </span>
          <span style={{ color: '#ffccd6' }}>{time} WIB</span>
        </div>

        <div
          className="fade-up"
          style={{
            maxWidth: '780px',
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <div
              style={{
                display: 'inline-block',
                fontSize: '11px',
                fontWeight: 700,
                fontFamily: 'monospace',
                color: '#ffccd6',
                backgroundColor: ACCENT_SOFT,
                border: `1px solid ${ACCENT}`,
                padding: '4px 10px',
                borderRadius: '4px',
                marginBottom: '10px',
                letterSpacing: '0.06em',
              }}
            >
              MULTI_UTILITY_SUITE
            </div>

            <h1
              style={{
                margin: 0,
                fontSize: 'clamp(30px, 5vw, 42px)',
                fontWeight: 800,
                letterSpacing: '0.05em',
                color: '#ffe4ea',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              }}
            >
              KAALZ <span style={{ color: ACCENT_BRIGHT }}>TOOLS</span>
            </h1>
            <p style={{ margin: '6px 0 0', fontSize: '13.5px', color: '#e595a6' }}>
              Klik card HD Studio untuk membuka components/photohd, atau pilih utilitas di bawah
            </p>
          </div>

          {/* 3 Card Utama Merah */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))',
              gap: '12px',
            }}
          >
            <Link href="/components/PhotoHdTool" className="red-card red-card-active">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ ...miniStatLabel, color: ACCENT_BRIGHT }}>01 // IMAGE</span>
                <span style={cardBadgeStyle}>→ PHOTOHD</span>
              </div>
              <strong style={{ fontSize: '14.5px', color: '#ffe4ea', fontFamily: 'monospace' }}>
                HD Studio
              </strong>
              <span style={{ fontSize: '11.5px', color: '#e595a6' }}>
                Buka components/PhotoHdTool (2x–4x)
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setActiveTool('json')}
              className={`red-card ${activeTool === 'json' ? 'red-card-active' : ''}`}
              style={{ textAlign: 'left' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ ...miniStatLabel, color: ACCENT_BRIGHT }}>02 // DATA</span>
                <span style={cardBadgeStyle}>{activeTool === 'json' ? 'ACTIVE' : 'TOOL'}</span>
              </div>
              <strong style={{ fontSize: '14.5px', color: '#ffe4ea', fontFamily: 'monospace' }}>
                JSON Formatter
              </strong>
              <span style={{ fontSize: '11.5px', color: '#e595a6' }}>
                Beautify, validate &amp; minify
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('codec')}
              className={`red-card ${activeTool === 'codec' ? 'red-card-active' : ''}`}
              style={{ textAlign: 'left' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ ...miniStatLabel, color: ACCENT_BRIGHT }}>03 // UTILITY</span>
                <span style={cardBadgeStyle}>{activeTool === 'codec' ? 'ACTIVE' : 'TOOL'}</span>
              </div>
              <strong style={{ fontSize: '14.5px', color: '#ffe4ea', fontFamily: 'monospace' }}>
                Base64 &amp; UUID
              </strong>
              <span style={{ fontSize: '11.5px', color: '#e595a6' }}>
                Encode/decode &amp; generator
              </span>
            </button>
          </div>

          {/* Panel Tool Aktif */}
          <section
            style={{
              width: '100%',
              background: 'linear-gradient(180deg, #23070e 0%, #170409 100%)',
              border: `1px solid ${ACCENT}`,
              borderRadius: '6px',
              padding: '24px',
              position: 'relative',
              overflow: 'hidden',
              boxShadow: '0 0 32px rgba(255, 31, 75, 0.16)',
            }}
          >
            <div className="scan-bar" />
            <span
              className="hud-bracket"
              style={{ top: 0, left: 0, borderTopWidth: '2px', borderLeftWidth: '2px' }}
            />
            <span
              className="hud-bracket"
              style={{ top: 0, right: 0, borderTopWidth: '2px', borderRightWidth: '2px' }}
            />
            <span
              className="hud-bracket"
              style={{ bottom: 0, left: 0, borderBottomWidth: '2px', borderLeftWidth: '2px' }}
            />
            <span
              className="hud-bracket"
              style={{ bottom: 0, right: 0, borderBottomWidth: '2px', borderRightWidth: '2px' }}
            />

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '20px' }}>
              <Link
                href="/components/photohd"
                className="tool-pill"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textDecoration: 'none',
                  backgroundColor: ACCENT_SOFT,
                  borderColor: ACCENT,
                  color: '#ffe4ea',
                }}
              >
                HD STUDIO →
              </Link>
              <button
                type="button"
                onClick={() => setActiveTool('json')}
                className={`tool-pill ${activeTool === 'json' ? 'tool-pill-active' : ''}`}
              >
                JSON FORMATTER
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('codec')}
                className={`tool-pill ${activeTool === 'codec' ? 'tool-pill-active' : ''}`}
              >
                BASE64 &amp; UUID
              </button>
            </div>

            {activeTool === 'json' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <textarea
                  rows={8}
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  spellCheck={false}
                  style={{
                    width: '100%',
                    backgroundColor: '#120307',
                    color: '#ffe4ea',
                    border: `1px solid ${ACCENT_BORDER}`,
                    borderRadius: '5px',
                    padding: '12px',
                    fontFamily: 'monospace',
                    fontSize: '12px',
                    resize: 'vertical',
                  }}
                />
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={handleFormatJson} style={primaryActionBtn}>
                    BEAUTIFY JSON
                  </button>
                  <button type="button" onClick={handleMinifyJson} style={secondaryActionBtn}>
                    MINIFY
                  </button>
                  <button type="button" onClick={() => handleCopyText(jsonInput)} style={secondaryActionBtn}>
                    COPY
                  </button>
                </div>
                {jsonStatus && (
                  <div
                    style={{
                      fontSize: '11.5px',
                      fontFamily: 'monospace',
                      color: jsonIsError ? ACCENT_BRIGHT : '#ff9eb2',
                    }}
                  >
                    {jsonStatus}
                  </div>
                )}
              </div>
            )}

            {activeTool === 'codec' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={miniStatBox}>
                  <span style={miniStatLabel}>BASE64 INPUT</span>
                  <input
                    type="text"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    style={{
                      marginTop: '6px',
                      padding: '8px 10px',
                      borderRadius: '4px',
                      border: `1px solid ${ACCENT_BORDER}`,
                      backgroundColor: '#1b050b',
                      color: '#ffe4ea',
                      fontFamily: 'monospace',
                      fontSize: '12px',
                    }}
                  />
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                    <button type="button" onClick={handleEncodeBase64} style={primaryActionBtn}>
                      ENCODE
                    </button>
                    <button type="button" onClick={handleDecodeBase64} style={secondaryActionBtn}>
                      DECODE
                    </button>
                  </div>
                  {codecOutput && (
                    <div
                      style={{
                        marginTop: '8px',
                        padding: '8px 10px',
                        borderRadius: '4px',
                        backgroundColor: '#1b050b',
                        border: `1px solid ${ACCENT_BORDER}`,
                        fontFamily: 'monospace',
                        fontSize: '12px',
                        color: '#ffccd6',
                        wordBreak: 'break-all',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <span>{codecOutput}</span>
                      <button type="button" onClick={() => handleCopyText(codecOutput)} style={secondaryActionBtn}>
                        COPY
                      </button>
                    </div>
                  )}
                </div>

                <div style={miniStatBox}>
                  <span style={miniStatLabel}>UUID v4 GENERATOR</span>
                  <div
                    style={{
                      marginTop: '6px',
                      display: 'flex',
                      gap: '8px',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <code style={{ fontSize: '12.5px', color: ACCENT_BRIGHT }}>{uuidValue}</code>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => setUuidValue(generateUuidV4())}
                        style={secondaryActionBtn}
                      >
                        REGENERATE
                      </button>
                      <button type="button" onClick={() => handleCopyText(uuidValue)} style={secondaryActionBtn}>
                        COPY
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Jam Digital HUD Merah */}
          <div
            style={{
              alignSelf: 'center',
              backgroundColor: ACCENT_DARK,
              border: `1px solid ${ACCENT}`,
              borderRadius: '4px',
              padding: '10px 24px',
              fontSize: '18px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              color: '#ffe4ea',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            }}
          >
            {time} <span style={{ color: ACCENT_BRIGHT, fontSize: '12px' }}>WIB</span>
          </div>
        </div>
      </main>

      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: '22px',
            right: '22px',
            zIndex: 60,
            backgroundColor: ACCENT_DARK,
            border: `1px solid ${ACCENT_BRIGHT}`,
            color: '#ffe4ea',
            padding: '10px 16px',
            borderRadius: '5px',
            fontFamily: 'monospace',
            fontSize: '12px',
            fontWeight: 700,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}

const navLinkBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#f39fb0',
  cursor: 'pointer',
  fontFamily: 'monospace',
  fontSize: '13px',
  padding: 0,
};

const cardBadgeStyle: React.CSSProperties = {
  fontSize: '10px',
  fontFamily: 'monospace',
  fontWeight: 700,
  color: '#ffffff',
  backgroundColor: ACCENT,
  border: `1px solid ${ACCENT_BRIGHT}`,
  padding: '2px 7px',
  borderRadius: '3px',
};

const miniStatBox: React.CSSProperties = {
  backgroundColor: '#120307',
  border: `1px solid ${ACCENT_BORDER}`,
  borderRadius: '4px',
  padding: '12px',
  display: 'flex',
  flexDirection: 'column',
  gap: '4px',
};

const miniStatLabel: React.CSSProperties = {
  fontSize: '10px',
  fontFamily: 'monospace',
  color: '#f39fb0',
  letterSpacing: '0.08em',
};

const primaryActionBtn: React.CSSProperties = {
  backgroundColor: ACCENT,
  color: '#ffffff',
  border: `1px solid ${ACCENT_BRIGHT}`,
  borderRadius: '4px',
  padding: '8px 14px',
  fontSize: '11.5px',
  fontWeight: 800,
  fontFamily: 'monospace',
  cursor: 'pointer',
};

const secondaryActionBtn: React.CSSProperties = {
  backgroundColor: ACCENT_SOFT,
  color: '#ffccd6',
  border: `1px solid ${ACCENT_BORDER}`,
  borderRadius: '4px',
  padding: '8px 12px',
  fontSize: '11px',
  fontWeight: 700,
  fontFamily: 'monospace',
  cursor: 'pointer',
};