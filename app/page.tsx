'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { preloadVoices, speak } from '@/lib/voice';

const WA_NUMBER = '6283114538179';

const JP_LABELS: Record<string, string> = {
  'Anime API': 'アニメページ',
  'Drama China': 'ドラマページ',
  'Komik API': 'コミックページ',
  'Donghua API': 'ドンファページ',
  'Novel API': 'ノベルページ',
  'My Profile': 'プロフィールページ',
  'Admin Panel': '管理ページ',
  Tools: 'ツールページ',
};

const THEMES = [
  {
    id: 'crimson',
    name: 'Crimson',
    accent: '#ff1f4b',
    hover: '#e11d48',
    soft: 'rgba(255, 31, 75, 0.12)',
    border: 'rgba(255, 31, 75, 0.38)',
  },
  {
    id: 'matrix',
    name: 'Matrix',
    accent: '#10b981',
    hover: '#059669',
    soft: 'rgba(16, 185, 129, 0.12)',
    border: 'rgba(16, 185, 129, 0.38)',
  },
  {
    id: 'cyan',
    name: 'Cyber Cyan',
    accent: '#06b6d4',
    hover: '#0891b2',
    soft: 'rgba(6, 182, 212, 0.12)',
    border: 'rgba(6, 182, 212, 0.38)',
  },
  {
    id: 'violet',
    name: 'Violet',
    accent: '#a855f7',
    hover: '#9333ea',
    soft: 'rgba(168, 85, 247, 0.12)',
    border: 'rgba(168, 85, 247, 0.38)',
  },
] as const;

const TYPING_WORDS = [
  'Data Hiburan.',
  'Drama China.',
  'Anime & Donghua.',
  'Komik & Novel.',
];

const PRESET_ENDPOINTS = [
  { label: 'Index Melolo', url: '/api/melolo?page=1' },
  { label: 'Cari Melolo', url: '/api/melolo?q=cinta' },
  { label: 'Anime Ongoing', url: '/api/nontonanimeid/ongoing?page=1' },
  { label: 'Cari Anime', url: '/api/nontonanimeid/search?q=black+clover' },
  { label: 'Anime Detail', url: '/api/nontonanimeid/anime/majo-no-tabitabi' },
  { label: 'Cek Status', url: '/api/status' },
];

const MUSIC_TRACKS = [
  {
    id: 'ZRtdQ81jPUQ',
    title: 'Idol',
    artist: 'YOASOBI · Oshi no Ko OP',
    duration: '03:45',
  },
  {
    id: 'x8VYWazR5mE',
    title: 'Racing Into The Night (Yoru ni Kakeru)',
    artist: 'YOASOBI',
    duration: '04:21',
  },
  {
    id: 'mLW35YMzELE',
    title: 'Bling-Bang-Bang-Born',
    artist: 'Creepy Nuts · Mashle S2 OP',
    duration: '02:48',
  },
  {
    id: 'dFlDRhvM4L0',
    title: 'KICK BACK',
    artist: 'Kenshi Yonezu · Chainsaw Man OP',
    duration: '03:13',
  },
  {
    id: 'bzk8l5p0bQ8',
    title: 'Suzume (feat. Toaka)',
    artist: 'RADWIMPS',
    duration: '03:58',
  },
  {
    id: 'v2S5fD5H9rE',
    title: 'Unravel',
    artist: 'TK from Ling tosite sigure · Tokyo Ghoul OP',
    duration: '04:00',
  },
];

const CATEGORIES = [
  {
    title: 'Drama China',
    href: '/drama',
    desc: 'Katalog drama, pencarian judul, daftar episode, dan link streaming.',
    tag: 'AKTIF',
    keywords: 'drama melolo dramawave nonton streaming episode',
  },
  {
    title: 'Anime API',
    href: '/anime',
    desc: 'Multi-provider anime lengkap dari index hingga episode terbaru.',
    tag: 'MULTI-SOURCE',
    keywords: 'anime nontonanimeid otakudesu samehadaku episode sub indo',
  },
  {
    title: 'Komik API',
    href: '/komik',
    desc: 'Daftar manga, manhwa, dan chapter terbaru.',
    tag: 'DOCS',
    keywords: 'komik komikindo komiku manga manhwa chapter baca',
  },
  {
    title: 'Donghua API',
    href: '/donghua',
    desc: 'Katalog donghua beserta detail dan link nonton.',
    tag: 'DOCS',
    keywords: 'donghua anichin donghive china anime 3d',
  },
  {
    title: 'Novel API',
    href: '/novel',
    desc: 'Pencarian dan indeks novel terstruktur dalam JSON.',
    tag: 'DOCS',
    keywords: 'novel light novel baca',
  },
];

const MY_PROJECTS = [
  {
    title: 'KaaLz API Gateway',
    desc: 'REST API cepat untuk data anime, drama, melolo, komik, donghua, dan novel dalam format JSON.',
    status: 'LIVE',
    tech: ['Next.js', 'TypeScript', 'REST API'],
    href: '/drama',
    external: false,
  },
  {
    title: 'Picter Anime',
    desc: 'Situs Nonton Anime, Banyak fitur dan salah satu nya ada asisten AI.',
    status: 'ACTIVE',
    tech: ['PHP'],
    href: 'https://ourjourney-nara.my.id/',
    external: true,
  },
];

const SIDEBAR_LINKS = [
  {
    id: 'profile',
    label: 'My Profile',
    desc: 'Tentang developer & info akun',
    href: '/profile',
    external: false,
  },
  {
    id: 'tools',
    label: 'Tools',
    desc: 'HD Studio, JSON Formatter, Base64 & UUID',
    href: '/tools',
    external: false,
  },
  {
    id: 'projects',
    label: 'My Projects',
    desc: 'Lihat semua karya & project',
    href: '#projects',
    external: false,
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp Channel',
    desc: 'Update endpoint & info terbaru',
    href: 'https://whatsapp.com/channel/GANTI_LINK_KAMU',
    external: true,
  },
  {
    id: 'discord',
    label: 'Discord',
    desc: 'Gabung komunitas & tanya jawab',
    href: 'https://discord.gg/9ZtSM43Zf',
    external: true,
  },
  {
    id: 'support',
    label: 'Support KaaLz',
    desc: 'Dukung pengembangan KaaLz API',
    href: 'https://saweria.co/GANTI_LINK_KAMU',
    external: true,
  },
];

interface HistoryItem {
  url: string;
  code: number;
  ms: number;
  ok: boolean;
}

interface HealthItem {
  id: string;
  name: string;
  url: string;
  status: 'ONLINE' | 'SLOW' | 'DOWN';
  httpCode: number;
  ms: number;
}

type SnippetTab = 'json' | 'curl' | 'fetch' | 'axios' | 'python' | 'php' | 'go';
type ToastType = 'ok' | 'err' | 'info';

const RULER_TICKS = Array.from({ length: 41 }, (_, i) => i);
const HEALTH_BAR_SLOTS = Array.from({ length: 16 }, (_, i) => i);

function playMechClick(freq = 620) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.4, ctx.currentTime + 0.035);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.04);
  } catch {
    // abaikan jika audio diblokir browser
  }
}

function escapeHtml(str: string) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function highlightJson(json: string, accent: string) {
  const escaped = escapeHtml(json);
  return escaped.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      if (/^"/.test(match)) {
        if (/:$/.test(match)) {
          return `<span style="color:${accent};font-weight:600">${match}</span>`;
        }
        return `<span style="color:#4ade80">${match}</span>`;
      }
      if (/true|false/.test(match)) {
        return `<span style="color:#38bdf8;font-weight:600">${match}</span>`;
      }
      if (/null/.test(match)) {
        return `<span style="color:#a1a1aa">${match}</span>`;
      }
      return `<span style="color:#fbbf24">${match}</span>`;
    }
  );
}

function computeSimpleDiff(prevText: string, currText: string) {
  const prevLines = new Set(prevText.split('\n'));
  const currLines = new Set(currText.split('\n'));
  const added: string[] = [];
  const removed: string[] = [];

  currText.split('\n').forEach((line) => {
    const t = line.trim();
    if (t && !prevLines.has(line)) added.push(line);
  });
  prevText.split('\n').forEach((line) => {
    const t = line.trim();
    if (t && !currLines.has(line)) removed.push(line);
  });

  return { added, removed };
}

function generateTsInterface(jsonStr: string, name = 'ApiResponse'): string {
  try {
    const obj = JSON.parse(jsonStr);
    const toType = (val: unknown): string => {
      if (val === null) return 'null';
      if (Array.isArray(val)) {
        return val.length > 0 ? `${toType(val[0])}[]` : 'unknown[]';
      }
      if (typeof val === 'object') {
        const entries = Object.entries(val as Record<string, unknown>).map(
          ([k, v]) => `  ${k}: ${toType(v)};`
        );
        return `{\n${entries.join('\n')}\n}`;
      }
      return typeof val;
    };
    return `export interface ${name} ${toType(obj)}`;
  } catch {
    return '// Response bukan JSON valid';
  }
}

function downloadPostmanCollection(origin: string, presets: { label: string; url: string }[]) {
  const collection = {
    info: {
      name: 'KaaLz API Collection',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: presets.map((p) => ({
      name: p.label,
      request: {
        method: 'GET',
        url: { raw: `${origin}${p.url}` },
      },
    })),
  };
  const blob = new Blob([JSON.stringify(collection, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'kaalz-api.postman_collection.json';
  a.click();
}

function BatteryIcon({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="16" height="10" rx="2" ry="2" />
      <line x1="22" y1="11" x2="22" y2="13" />
      <line x1="6" y1="10" x2="6" y2="14" />
      <line x1="10" y1="10" x2="10" y2="14" />
    </svg>
  );
}

function ClockIcon({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function ServerIcon({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
      <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
      <line x1="6" y1="6" x2="6.01" y2="6" />
      <line x1="6" y1="18" x2="6.01" y2="18" />
    </svg>
  );
}

function ActivityIcon({ color }: { color: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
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
  if (id === 'tools') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
      </svg>
    );
  }
  if (id === 'projects') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
      </svg>
    );
  }
  if (id === 'whatsapp') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      </svg>
    );
  }
  if (id === 'discord') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18.5 6.5a15.5 15.5 0 0 0-3.8-1.2l-.2.4a13 13 0 0 0-5 0l-.2-.4a15.5 15.5 0 0 0-3.8 1.2C3 10.2 2.4 13.8 2.7 17.3a15.7 15.7 0 0 0 4.7 2.4l1-1.4a10.2 10.2 0 0 1-1.6-.8l.4-.3a11.3 11.3 0 0 0 9.6 0l.4.3a10.2 10.2 0 0 1-1.6.8l1 1.4a15.7 15.7 0 0 0 4.7-2.4c.4-4-.7-7.5-2.8-10.8z" />
        <circle cx="9.2" cy="13.2" r="1.1" fill={color} />
        <circle cx="14.8" cy="13.2" r="1.1" fill={color} />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
    </svg>
  );
}

export default function Home() {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [themeId, setThemeId] = useState<string>('crimson');
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [jsonExpanded, setJsonExpanded] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [curlModalOpen, setCurlModalOpen] = useState(false);
  const [curlInput, setCurlInput] = useState('');
  const [diffOpen, setDiffOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [compactMode, setCompactMode] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: ToastType; id: number } | null>(null);
  const [showWhitelistTip, setShowWhitelistTip] = useState(true);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [scrollY, setScrollY] = useState(0);
  const [scrollMax, setScrollMax] = useState(1);

  // Scratchpad & Pomodoro di Sidebar
  const [scratchpad, setScratchpad] = useState('');
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  const [wordIndex, setWordIndex] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const [endpoint, setEndpoint] = useState('/api/status');
  const [prevResponseText, setPrevResponseText] = useState('');
  const [responseText, setResponseText] = useState(
    '{\n  "info": "Klik tombol SEND untuk mengetes API langsung."\n}'
  );
  const [isMinified, setIsMinified] = useState(false);
  const [responseSize, setResponseSize] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<SnippetTab>('json');
  const [jsonSearch, setJsonSearch] = useState('');
  const [statusInfo, setStatusInfo] = useState<{ code: number; ms: number; ok: boolean } | null>(null);
  const [benchResult, setBenchResult] = useState<{ avg: number; min: number; max: number } | null>(null);
  const [benchLoading, setBenchLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [searchCat, setSearchCat] = useState('');
  const [serverPing, setServerPing] = useState<number | null>(null);

  // Live Provider Health Check
  const [healthList, setHealthList] = useState<HealthItem[]>([]);
  const [healthLoading, setHealthLoading] = useState(false);

  // State Music Player (YouTube IFrame API)
  const [trackIndex, setTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ytInput, setYtInput] = useState('');
  const [customTrack, setCustomTrack] = useState<{ id: string; title: string; artist: string; duration: string } | null>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const mouseRafRef = useRef<number | null>(null);
  const latestMouseRef = useRef({ x: 0, y: 0 });
  const ytPlayerRef = useRef<{
    loadVideoById?: (id: string) => void;
    cueVideoById?: (id: string) => void;
    playVideo?: () => void;
    pauseVideo?: () => void;
    seekTo?: (sec: number, allowSeekAhead: boolean) => void;
    getCurrentTime?: () => number;
    getDuration?: () => number;
  } | null>(null);

  const [time, setTime] = useState('--:--:--');
  const [dateStr, setDateStr] = useState('...');
  const [battery, setBattery] = useState<string>('...');
  const [isCharging, setIsCharging] = useState<boolean>(false);
  const [hideIp, setHideIp] = useState<boolean>(false);
  const [sysInfo, setSysInfo] = useState({
    ip: '...',
    city: 'Memuat...',
    os: '...',
    browser: '...',
    visitor: 0,
    endpoint: 0,
    request: 0,
    runOn: '...',
    whitelisted: false,
    rateLimitRemaining: null as number | null,
  });
  const [uptimeSec, setUptimeSec] = useState<number>(0);

  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const ACCENT = theme.accent;
  const ACCENT_HOVER = theme.hover;
  const ACCENT_SOFT = theme.soft;
  const ACCENT_BORDER = theme.border;

  const activeTrack = customTrack ?? MUSIC_TRACKS[trackIndex];
  const isBookmarked = bookmarks.includes(endpoint.trim());

  const showToast = (msg: string, type: ToastType = 'info') => {
    setToast({ msg, type, id: Date.now() });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    preloadVoices(
      [
        'リクエストを処理しています。少々お待ちください。',
        'リクエストが完了しました！',
        'リクエストに失敗しました。',
        'サーバーに接続できませんでした。',
        '集中タイマーが終了しました。少し休憩しましょう。',
        'ページを移動します。',
        'アニメページへ移動します。',
        'ドラマページへ移動します。',
        'コミックページへ移動します。',
        'ドンファページへ移動します。',
        'ノベルページへ移動します。',
        'プロフィールページへ移動します。',
        '管理ページへ移動します。',
        'ツールページへ移動します。',
      ],
      'jp'
    );
  }, []);

  useEffect(() => {
    if (!pomoRunning) return;
    const id = setInterval(() => {
      setPomoSec((prev) => {
        if (prev <= 1) {
          setPomoRunning(false);
          showToast('Waktu fokus 25 menit selesai!', 'ok');
          speak('集中タイマーが終了しました。少し休憩しましょう。');
          return 25 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [pomoRunning]);

  const formatPomo = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('kaalz_theme');
      if (savedTheme && THEMES.some((t) => t.id === savedTheme)) {
        setThemeId(savedTheme);
      }
      const savedBookmarks = localStorage.getItem('kaalz_bookmarks');
      if (savedBookmarks) setBookmarks(JSON.parse(savedBookmarks));

      const savedNote = localStorage.getItem('kaalz_scratchpad');
      if (savedNote) setScratchpad(savedNote);

      const params = new URLSearchParams(window.location.search);
      const testParam = params.get('test');
      if (testParam) {
        setEndpoint(testParam);
        showToast(`Endpoint dimuat: ${testParam}`, 'info');
      }
    } catch {
      // abaikan
    }
  }, []);

  const handleScratchpadChange = (val: string) => {
    setScratchpad(val);
    try {
      localStorage.setItem('kaalz_scratchpad', val);
    } catch {
      // abaikan
    }
  };

  const changeTheme = (id: string) => {
    playMechClick(700);
    const picked = THEMES.find((t) => t.id === id);
    setThemeId(id);
    setThemeMenuOpen(false);
    try {
      localStorage.setItem('kaalz_theme', id);
    } catch {
      // abaikan
    }
    if (picked) showToast(`Tema diganti ke ${picked.name}`, 'info');
  };

  const toggleBookmark = () => {
    playMechClick(650);
    const url = endpoint.trim();
    if (!url) return;
    setBookmarks((prev) => {
      const exists = prev.includes(url);
      const next = exists ? prev.filter((b) => b !== url) : [url, ...prev].slice(0, 8);
      try {
        localStorage.setItem('kaalz_bookmarks', JSON.stringify(next));
      } catch {
        // abaikan
      }
      showToast(exists ? 'Bookmark dihapus' : 'Endpoint disimpan ke favorit', exists ? 'info' : 'ok');
      return next;
    });
  };

  const handleImportCurl = () => {
    const match = curlInput.match(/https?:\/\/[^\s'"]+|\/api\/[^\s'"]+/i);
    if (!match) {
      showToast('URL tidak ditemukan dalam teks cURL', 'err');
      return;
    }
    let extracted = match[0];
    try {
      if (extracted.startsWith('http')) {
        const u = new URL(extracted);
        extracted = `${u.pathname}${u.search}`;
      }
    } catch {
      // biarkan apa adanya
    }
    setEndpoint(extracted);
    setCurlModalOpen(false);
    setCurlInput('');
    showToast(`cURL diimpor: ${extracted}`, 'ok');
  };

  const handleExportLocalData = () => {
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        theme: themeId,
        bookmarks,
        scratchpad,
        history,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'kaalz-api-backup.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Backup data berhasil diunduh', 'ok');
    } catch {
      showToast('Gagal mengekspor data', 'err');
    }
  };

  const handleResetLocalData = () => {
    setHistory([]);
    setBookmarks([]);
    setScratchpad('');
    setThemeId('crimson');
    try {
      localStorage.removeItem('kaalz_req_history');
      localStorage.removeItem('kaalz_bookmarks');
      localStorage.removeItem('kaalz_scratchpad');
      localStorage.removeItem('kaalz_theme');
    } catch {
      // abaikan
    }
    showToast('Semua data lokal direset', 'info');
  };

  const parsedParams = useMemo(() => {
    const qIndex = endpoint.indexOf('?');
    if (qIndex === -1) return [];
    const params = new URLSearchParams(endpoint.slice(qIndex + 1));
    const list: { key: string; value: string }[] = [];
    params.forEach((value, key) => list.push({ key, value }));
    return list;
  }, [endpoint]);

  const updateQueryParam = (key: string, newVal: string) => {
    const qIndex = endpoint.indexOf('?');
    if (qIndex === -1) return;
    const base = endpoint.slice(0, qIndex);
    const params = new URLSearchParams(endpoint.slice(qIndex + 1));
    params.set(key, newVal);
    setEndpoint(`${base}?${params.toString()}`);
  };

  const buildWaReportUrl = () => {
    const statusText = statusInfo
      ? `HTTP ${statusInfo.code || 'ERR'} (${statusInfo.ms}ms)`
      : 'Belum ada request';
    const message = [
      'Halo admin KaaLz API, saya mau lapor kendala / request whitelist IP:',
      `- IP: ${sysInfo.ip}`,
      `- Endpoint: ${endpoint}`,
      `- Status Terakhir: ${statusText}`,
      `- Waktu: ${time} WIB`,
      '',
      'Detail masalah / IP yang mau di-whitelist:',
      '',
    ].join('\n');

    return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message)}`;
  };

  const navigateWithVoice = (href: string, label: string, delaySec = 2) => {
    playMechClick(560);
    setSidebarOpen(false);
    setCmdOpen(false);
    if (href.startsWith('#')) {
      const el = document.querySelector(href);
      el?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const jpTarget = JP_LABELS[label];
    speak(jpTarget ? `${jpTarget}へ移動します。` : 'ページを移動します。');
    setTimeout(() => {
      router.push(href);
    }, delaySec * 1000);
  };

  const fetchHealth = async () => {
    setHealthLoading(true);
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      if (Array.isArray(data.providers)) {
        setHealthList(data.providers);
      }
    } catch {
      // abaikan jika gagal
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
    const id = setInterval(fetchHealth, 60000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('kaalz_req_history');
      if (saved) setHistory(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const updateScroll = () => {
      setScrollY(window.scrollY);
      setScrollMax(Math.max(1, document.documentElement.scrollHeight - window.innerHeight));
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
      if (mouseRafRef.current) cancelAnimationFrame(mouseRafRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        playMechClick(680);
        setCmdOpen((prev) => !prev);
      } else if (e.key === '?' && !isTyping) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSidebarOpen(false);
        setCmdOpen(false);
        setThemeMenuOpen(false);
        setShortcutsOpen(false);
        setJsonExpanded(false);
        setQrOpen(false);
        setCurlModalOpen(false);
        setDiffOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const win = window as unknown as {
      YT?: {
        Player: new (
          el: HTMLElement,
          opts: {
            videoId: string;
            playerVars?: Record<string, number>;
            events?: {
              onStateChange?: (e: { data: number }) => void;
              onError?: () => void;
            };
          }
        ) => typeof ytPlayerRef.current;
      };
      onYouTubeIframeAPIReady?: () => void;
    };

    const initPlayer = () => {
      if (!playerContainerRef.current || !win.YT?.Player || ytPlayerRef.current) return;
      ytPlayerRef.current = new win.YT.Player(playerContainerRef.current, {
        videoId: MUSIC_TRACKS[0].id,
        playerVars: { autoplay: 0, controls: 0, rel: 0, modestbranding: 1 },
        events: {
          onStateChange: (e) => {
            if (e.data === 1) setIsPlaying(true);
            else if (e.data === 2 || e.data === 0) setIsPlaying(false);
            if (e.data === 0) {
              setCustomTrack(null);
              setTrackIndex((prev) => (prev + 1) % MUSIC_TRACKS.length);
            }
          },
          onError: () => {
            setCustomTrack(null);
            setTrackIndex((prev) => (prev + 1) % MUSIC_TRACKS.length);
          },
        },
      });
    };

    if (win.YT?.Player) {
      initPlayer();
    } else {
      const prevCallback = win.onYouTubeIframeAPIReady;
      win.onYouTubeIframeAPIReady = () => {
        prevCallback?.();
        initPlayer();
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
    }
  }, []);

  useEffect(() => {
    const p = ytPlayerRef.current;
    if (!p?.loadVideoById) return;
    if (isPlaying) {
      p.loadVideoById(activeTrack.id);
    } else if (p.cueVideoById) {
      p.cueVideoById(activeTrack.id);
    }
    setProgress(0);
  }, [activeTrack.id]);

  useEffect(() => {
    const p = ytPlayerRef.current;
    if (!p?.playVideo || !p?.pauseVideo) return;
    if (isPlaying) p.playVideo();
    else p.pauseVideo();
  }, [isPlaying]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setInterval(() => {
      const p = ytPlayerRef.current;
      if (p?.getCurrentTime && p?.getDuration) {
        const cur = p.getCurrentTime();
        const dur = p.getDuration();
        if (dur > 0) setProgress(Math.min(100, (cur / dur) * 100));
      }
    }, 500);
    return () => clearInterval(timer);
  }, [isPlaying]);

  const extractYoutubeId = (raw: string) => {
    const trimmed = raw.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  };

  const handleLoadCustomTrack = () => {
    const vid = extractYoutubeId(ytInput);
    if (!vid) return;
    setCustomTrack({
      id: vid,
      title: `YouTube Track (${vid})`,
      artist: 'Custom Link / Video ID',
      duration: 'LIVE',
    });
    setIsPlaying(true);
    setYtInput('');
    showToast(`Memutar video ID: ${vid}`, 'ok');
  };

  const handlePrevTrack = () => {
    playMechClick(520);
    setCustomTrack(null);
    setTrackIndex((prev) => (prev - 1 + MUSIC_TRACKS.length) % MUSIC_TRACKS.length);
    setIsPlaying(true);
  };

  const handleNextTrack = () => {
    playMechClick(580);
    setCustomTrack(null);
    setTrackIndex((prev) => (prev + 1) % MUSIC_TRACKS.length);
    setIsPlaying(true);
  };

  useEffect(() => {
    const currentWord = TYPING_WORDS[wordIndex];
    const typingSpeed = isDeleting ? 45 : 95;

    const timer = setTimeout(() => {
      if (!isDeleting) {
        setTypedText(currentWord.slice(0, typedText.length + 1));
        if (typedText.length + 1 === currentWord.length) {
          setTimeout(() => setIsDeleting(true), 1600);
        }
      } else {
        setTypedText(currentWord.slice(0, typedText.length - 1));
        if (typedText.length - 1 === 0) {
          setIsDeleting(false);
          setWordIndex((prev) => (prev + 1) % TYPING_WORDS.length);
        }
      }
    }, typingSpeed);

    return () => clearTimeout(timer);
  }, [typedText, isDeleting, wordIndex]);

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
      setDateStr(
        now.toLocaleDateString('id-ID', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (e: string, cb: () => void) => void;
      }>;
    };

    if (nav.getBattery) {
      nav
        .getBattery()
        .then((bat) => {
          const updateBat = () => {
            setBattery(`${Math.round(bat.level * 100)}%`);
            setIsCharging(bat.charging);
          };
          updateBat();
          bat.addEventListener('levelchange', updateBat);
          bat.addEventListener('chargingchange', updateBat);
        })
        .catch(() => setBattery('N/A'));
    } else {
      setBattery('N/A');
    }

    const pingStart = performance.now();
    fetch('/api/status?visit=1')
      .then((r) => r.json())
      .then((d) => {
        setServerPing(Math.round(performance.now() - pingStart));
        setSysInfo({
          ip: d.ip || '-',
          city: d.city || '-',
          os: d.os || '-',
          browser: d.browser || '-',
          visitor: d.visitor ?? 0,
          endpoint: d.endpoint ?? 0,
          request: d.request ?? 0,
          runOn: d.runOn || 'Local',
          whitelisted: Boolean(d.whitelisted),
          rateLimitRemaining: typeof d.rateLimitRemaining === 'number' ? d.rateLimitRemaining : null,
        });
        setUptimeSec(d.uptimeSeconds || 0);
      })
      .catch(() => {
        setSysInfo((prev) => ({ ...prev, ip: 'Offline', city: '-' }));
      });

    const upTimer = setInterval(() => {
      setUptimeSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(upTimer);
  }, []);

  const formatUptime = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h > 0 ? `${h}j ` : ''}${m}m ${s}d`;
  };

  const maskIp = (ip: string) => {
    if (!ip || ip === '...' || ip === '-' || ip === 'Offline') return ip;
    const parts = ip.split('.');
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.***.***`;
    return '••••:••••';
  };

  const handleSendRequest = async (targetUrl?: string) => {
    playMechClick(740);
    const urlToCall = (targetUrl ?? endpoint).trim();
    if (!urlToCall) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setStatusInfo(null);
    setBenchResult(null);
    setActiveTab('json');
    const start = performance.now();

    speak('リクエストを処理しています。少々お待ちください。');

    try {
      const res = await fetch(urlToCall, { signal: controller.signal });
      const elapsed = Math.round(performance.now() - start);
      const contentType = res.headers.get('content-type') || '';

      let formatted = '';
      if (contentType.includes('application/json')) {
        const json = await res.json();
        formatted = isMinified ? JSON.stringify(json) : JSON.stringify(json, null, 2);
      } else {
        formatted = await res.text();
      }

      const bytes = new Blob([formatted]).size;
      const sizeStr = bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;

      const info = { code: res.status, ms: elapsed, ok: res.ok };
      setPrevResponseText(responseText);
      setResponseText(formatted);
      setResponseSize(sizeStr);
      setStatusInfo(info);

      if (res.ok) {
        speak('リクエストが完了しました！');
        showToast(`HTTP ${res.status} · ${elapsed}ms · ${sizeStr}`, 'ok');
      } else {
        speak('リクエストに失敗しました。');
        showToast(`Request gagal (HTTP ${res.status})`, 'err');
      }

      setHistory((prev) => {
        const next = [{ url: urlToCall, ...info }, ...prev.filter((h) => h.url !== urlToCall)].slice(0, 8);
        try {
          localStorage.setItem('kaalz_req_history', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        showToast('Request dibatalkan', 'info');
        setLoading(false);
        return;
      }
      const elapsed = Math.round(performance.now() - start);
      setPrevResponseText(responseText);
      setResponseText(
        JSON.stringify(
          { error: 'Gagal menghubungi endpoint. Pastikan route API sudah dibuat.' },
          null,
          2
        )
      );
      setResponseSize(null);
      setStatusInfo({ code: 0, ms: elapsed, ok: false });
      speak('サーバーに接続できませんでした。');
      showToast('Gagal terhubung ke server', 'err');
    } finally {
      setLoading(false);
    }
  };

  const handleBenchmark = async () => {
    playMechClick(700);
    const urlToCall = endpoint.trim();
    if (!urlToCall || benchLoading) return;
    setBenchLoading(true);
    showToast('Menjalankan benchmark 3×...', 'info');
    const times: number[] = [];
    for (let i = 0; i < 3; i++) {
      const s = performance.now();
      try {
        await fetch(urlToCall, { cache: 'no-store' });
        times.push(Math.round(performance.now() - s));
      } catch {
        // skip error
      }
    }
    setBenchLoading(false);
    if (times.length === 0) {
      showToast('Benchmark gagal terhubung', 'err');
      return;
    }
    const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
    const min = Math.min(...times);
    const max = Math.max(...times);
    setBenchResult({ avg, min, max });
    showToast(`Benchmark selesai: avg ${avg}ms`, 'ok');
  };

  const handleToggleMinify = () => {
    playMechClick(600);
    try {
      const parsed = JSON.parse(responseText);
      const next = !isMinified;
      setIsMinified(next);
      setResponseText(next ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2));
      showToast(next ? 'JSON dipadatkan (Minify)' : 'JSON dirapikan (Prettify)', 'info');
    } catch {
      showToast('Format saat ini bukan JSON valid', 'err');
    }
  };

  const handleShareUrl = () => {
    playMechClick(660);
    const shareUrl = `${window.location.origin}/?test=${encodeURIComponent(endpoint.trim())}`;
    navigator.clipboard.writeText(shareUrl);
    showToast('Link shareable disalin!', 'ok');
  };

  const handleClearHistory = () => {
    playMechClick(500);
    setHistory([]);
    try {
      localStorage.removeItem('kaalz_req_history');
    } catch {
      // ignore
    }
    showToast('Riwayat request dibersihkan', 'info');
  };

  const originUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const fullEndpointUrl = `${originUrl}${endpoint}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(fullEndpointUrl)}`;

  const activeSnippet = useMemo(() => {
    if (activeTab === 'curl') {
      return `curl -X GET "${fullEndpointUrl}"`;
    }
    if (activeTab === 'fetch') {
      return `const res = await fetch("${fullEndpointUrl}");\nconst data = await res.json();\nconsole.log(data);`;
    }
    if (activeTab === 'axios') {
      return `import axios from "axios";\n\nconst { data } = await axios.get("${fullEndpointUrl}");\nconsole.log(data);`;
    }
    if (activeTab === 'python') {
      return `import requests\n\nres = requests.get("${fullEndpointUrl}")\nprint(res.json())`;
    }
    if (activeTab === 'php') {
      return `<?php\n$ch = curl_init("${fullEndpointUrl}");\ncurl_setopt($ch, CURLOPT_RETURNTRANSFER, true);\n$response = curl_exec($ch);\ncurl_close($ch);\necho $response;`;
    }
    if (activeTab === 'go') {
      return `package main\n\nimport (\n  "fmt"\n  "io"\n  "net/http"\n)\n\nfunc main() {\n  resp, _ := http.Get("${fullEndpointUrl}")\n  defer resp.Body.Close()\n  body, _ := io.ReadAll(resp.Body)\n  fmt.Println(string(body))\n}`;
    }
    const q = jsonSearch.trim().toLowerCase();
    if (!q) return responseText;
    const filteredLines = responseText
      .split('\n')
      .filter((line) => line.toLowerCase().includes(q));
    return filteredLines.length > 0
      ? filteredLines.join('\n')
      : `// Tidak ada baris yang cocok dengan "${jsonSearch}"`;
  }, [activeTab, fullEndpointUrl, jsonSearch, responseText]);

  const highlightedJsonHtml = useMemo(() => {
    if (activeTab !== 'json') return '';
    return highlightJson(activeSnippet, ACCENT);
  }, [activeTab, activeSnippet, ACCENT]);

  const diffData = useMemo(() => {
    if (!diffOpen) return { added: [], removed: [] };
    return computeSimpleDiff(prevResponseText, responseText);
  }, [diffOpen, prevResponseText, responseText]);

  const handleCopy = (type: 'url' | 'code') => {
    playMechClick(680);
    const text = type === 'url' ? fullEndpointUrl : activeSnippet;
    navigator.clipboard.writeText(text);
    showToast(type === 'url' ? 'URL endpoint disalin!' : `${activeTab.toUpperCase()} disalin!`, 'ok');
  };

  const handleDownloadJson = () => {
    playMechClick(640);
    const blob = new Blob([responseText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `response-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Response JSON diunduh!', 'ok');
  };

  const filteredCategories = useMemo(() => {
    const q = searchCat.trim().toLowerCase();
    if (!q) return CATEGORIES;
    return CATEGORIES.filter(
      (cat) =>
        cat.title.toLowerCase().includes(q) ||
        cat.desc.toLowerCase().includes(q) ||
        cat.keywords.includes(q)
    );
  }, [searchCat]);

  const commandItems = useMemo(() => {
    const list = [
      {
        group: 'TOOLS',
        label: 'Buka Tools Hub',
        sub: '/tools',
        action: () => navigateWithVoice('/tools', 'Tools', 2),
      },
      ...PRESET_ENDPOINTS.map((p) => ({
        group: 'ENDPOINT',
        label: `Tes ${p.label}`,
        sub: p.url,
        action: () => {
          setEndpoint(p.url);
          handleSendRequest(p.url);
          setCmdOpen(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        },
      })),
      ...CATEGORIES.map((c) => ({
        group: 'NAVIGASI',
        label: `Buka ${c.title}`,
        sub: c.href,
        action: () => navigateWithVoice(c.href, c.title, 2),
      })),
      ...THEMES.map((t) => ({
        group: 'TEMA',
        label: `Ganti warna ke ${t.name}`,
        sub: t.accent,
        action: () => {
          changeTheme(t.id);
          setCmdOpen(false);
        },
      })),
      ...MUSIC_TRACKS.map((m, idx) => ({
        group: 'MUSIK',
        label: `Putar: ${m.title}`,
        sub: m.artist,
        action: () => {
          setCustomTrack(null);
          setTrackIndex(idx);
          setIsPlaying(true);
          setCmdOpen(false);
          showToast(`Memutar ${m.title}`, 'ok');
        },
      })),
    ];

    const q = cmdQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.sub.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [cmdQuery]);

  const maxHistoryMs = Math.max(100, ...history.map((h) => h.ms));
  const rulerOffset = -(scrollY * 0.25) % 240;
  const pingColor =
    serverPing === null ? '#71717a' : serverPing < 200 ? '#34d399' : serverPing < 600 ? '#fbbf24' : '#ff1f4b';

  const toastColor = toast?.type === 'ok' ? '#34d399' : toast?.type === 'err' ? '#ff1f4b' : ACCENT;
  const sectionGap = compactMode ? '30px' : '52px';
  const cardPad = compactMode ? '13px' : '18px';
  const scrollPercent = Math.min(100, Math.max(0, (scrollY / scrollMax) * 100));

  return (
    <div
      onMouseMove={(e) => {
        latestMouseRef.current = { x: e.clientX, y: e.clientY };
        document.documentElement.style.setProperty('--mx', `${e.clientX}px`);
        document.documentElement.style.setProperty('--my', `${e.clientY}px`);
        if (mouseRafRef.current === null) {
          mouseRafRef.current = requestAnimationFrame(() => {
            setMousePos(latestMouseRef.current);
            mouseRafRef.current = null;
          });
        }
      }}
      style={{
        minHeight: '100vh',
        backgroundColor: '#0f080b',
        color: '#f4f4f5',
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
        position: 'relative',
        overflowX: 'hidden',
        backgroundImage: zenMode
          ? 'none'
          : `linear-gradient(to right, ${ACCENT_SOFT} 1px, transparent 1px), linear-gradient(to bottom, ${ACCENT_SOFT} 1px, transparent 1px)`,
        backgroundSize: '48px 48px',
      }}
    >
      {!zenMode && (
        <>
          <div className="crt-overlay" aria-hidden="true" />
          <div
            className="bg-orb"
            aria-hidden="true"
            style={{ top: '12vh', left: '-80px', backgroundColor: ACCENT }}
          />
          <div
            className="bg-orb"
            aria-hidden="true"
            style={{ bottom: '8vh', right: '-80px', backgroundColor: ACCENT, animationDelay: '-4.5s' }}
          />
        </>
      )}

      {toast && (
        <div
          key={toast.id}
          className="hud-toast"
          style={{ '--toast-color': toastColor } as React.CSSProperties}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              padding: '10px 14px',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <span
                style={{
                  width: '20px',
                  height: '20px',
                  borderRadius: '999px',
                  backgroundColor: `${toastColor}22`,
                  border: `1px solid ${toastColor}66`,
                  color: toastColor,
                  fontSize: '11px',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {toast.type === 'err' ? '!' : toast.type === 'ok' ? '✓' : 'i'}
              </span>
              <span style={{ fontSize: '12px', color: '#fafafa', fontWeight: 600 }}>
                {toast.msg}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              style={{
                background: 'none',
                border: 'none',
                color: '#71717a',
                cursor: 'pointer',
                fontSize: '16px',
                lineHeight: 1,
                padding: 0,
              }}
              aria-label="Tutup notifikasi"
            >
              ×
            </button>
          </div>
          <div className="hud-toast-bar" />
        </div>
      )}

      {qrOpen && (
        <div onClick={() => setQrOpen(false)} style={modalBackdropStyle}>
          <div onClick={(e) => e.stopPropagation()} style={{ ...modalCardStyle, maxWidth: '320px', textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '13px', color: '#fafafa' }}>QR_ENDPOINT</span>
              <button type="button" onClick={() => setQrOpen(false)} style={miniBtnStyle}>ESC</button>
            </div>
            <div style={{ backgroundColor: '#fff', padding: '12px', borderRadius: '8px', display: 'inline-block', marginBottom: '12px' }}>
              <img src={qrImageUrl} alt="QR Code Endpoint" width={180} height={180} style={{ display: 'block' }} />
            </div>
            <div style={{ fontSize: '11px', fontFamily: 'monospace', color: '#a1a1aa', wordBreak: 'break-all' }}>
              {fullEndpointUrl}
            </div>
          </div>
        </div>
      )}

      {curlModalOpen && (
        <div onClick={() => setCurlModalOpen(false)} style={modalBackdropStyle}>
          <div onClick={(e) => e.stopPropagation()} style={{ ...modalCardStyle, maxWidth: '480px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '13px', color: '#fafafa' }}>IMPORT_CURL</span>
              <button type="button" onClick={() => setCurlModalOpen(false)} style={miniBtnStyle}>ESC</button>
            </div>
            <textarea
              value={curlInput}
              onChange={(e) => setCurlInput(e.target.value)}
              placeholder='Tempel perintah curl, misal: curl -X GET "http://localhost:3000/api/melolo?page=1"'
              rows={4}
              style={{
                width: '100%',
                backgroundColor: '#0f080b',
                border: '1px solid #2e1a21',
                borderRadius: '6px',
                padding: '10px',
                color: '#fafafa',
                fontSize: '12px',
                fontFamily: 'monospace',
                outline: 'none',
                marginBottom: '12px',
                resize: 'vertical',
              }}
            />
            <button
              type="button"
              onClick={handleImportCurl}
              style={{
                width: '100%',
                backgroundColor: ACCENT,
                color: '#fff',
                border: 'none',
                borderRadius: '5px',
                padding: '9px',
                fontWeight: 700,
                fontSize: '12px',
                fontFamily: 'monospace',
                cursor: 'pointer',
              }}
            >
              EKSTRAK URL &amp; MASUKKAN
            </button>
          </div>
        </div>
      )}

      {diffOpen && (
        <div onClick={() => setDiffOpen(false)} style={modalBackdropStyle}>
          <div onClick={(e) => e.stopPropagation()} style={{ ...modalCardStyle, maxWidth: '720px', maxHeight: '78vh', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '13px', color: '#fafafa' }}>
                DIFF_VIEWER (SEBELUM vs TERBARU)
              </span>
              <button type="button" onClick={() => setDiffOpen(false)} style={miniBtnStyle}>ESC</button>
            </div>
            <div className="hud-scroll" style={{ flex: 1, overflow: 'auto', fontFamily: 'monospace', fontSize: '12px', backgroundColor: '#0f080b', borderRadius: '6px', padding: '12px', border: '1px solid #2e1a21' }}>
              {diffData.added.length === 0 && diffData.removed.length === 0 ? (
                <div style={{ color: '#a1a1aa' }}>Tidak ada perbedaan antara response sebelumnya dan terbaru.</div>
              ) : (
                <>
                  {diffData.removed.map((line, i) => (
                    <div key={`r-${i}`} style={{ color: '#fca5a5', backgroundColor: 'rgba(239,68,68,0.12)', padding: '2px 6px' }}>- {line}</div>
                  ))}
                  {diffData.added.map((line, i) => (
                    <div key={`a-${i}`} style={{ color: '#86efac', backgroundColor: 'rgba(34,197,94,0.12)', padding: '2px 6px' }}>+ {line}</div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {jsonExpanded && (
        <div onClick={() => setJsonExpanded(false)} style={modalBackdropStyle}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '960px',
              height: '82vh',
              backgroundColor: '#140a0e',
              border: `1px solid ${ACCENT_BORDER}`,
              borderRadius: '10px',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 24px 64px rgba(0,0,0,0.8)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 16px',
                borderBottom: '1px solid #2e1a21',
                backgroundColor: '#1f1116',
                fontFamily: 'monospace',
                fontSize: '12px',
                gap: '10px',
              }}
            >
              <span style={{ color: '#fafafa', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeTab.toUpperCase()} // {endpoint}
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" onClick={handleDownloadJson} style={miniBtnStyle}>DOWNLOAD .JSON</button>
                <button type="button" onClick={() => handleCopy('code')} style={miniBtnStyle}>COPY</button>
                <button type="button" onClick={() => setJsonExpanded(false)} style={{ ...miniBtnStyle, borderColor: ACCENT_BORDER, color: ACCENT }}>TUTUP (ESC)</button>
              </div>
            </div>
            {activeTab === 'json' ? (
              <pre
                className="hud-scroll"
                style={{
                  flex: 1,
                  margin: 0,
                  padding: '20px',
                  overflow: 'auto',
                  fontSize: '12.5px',
                  lineHeight: 1.7,
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                }}
                dangerouslySetInnerHTML={{ __html: highlightedJsonHtml }}
              />
            ) : (
              <pre
                className="hud-scroll"
                style={{
                  flex: 1,
                  margin: 0,
                  padding: '20px',
                  overflow: 'auto',
                  fontSize: '12.5px',
                  lineHeight: 1.7,
                  color: '#f4f4f5',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                }}
              >
                {activeSnippet}
              </pre>
            )}
          </div>
        </div>
      )}

      {shortcutsOpen && (
        <div onClick={() => setShortcutsOpen(false)} style={modalBackdropStyle}>
          <div onClick={(e) => e.stopPropagation()} style={{ ...modalCardStyle, maxWidth: '420px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '14px', color: '#fafafa' }}>KEYBOARD_SHORTCUTS</span>
              <button type="button" onClick={() => setShortcutsOpen(false)} style={miniBtnStyle}>ESC</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontFamily: 'monospace', fontSize: '12px' }}>
              {[
                { key: 'Ctrl + K', desc: 'Buka Command Palette' },
                { key: '?', desc: 'Buka daftar shortcut ini' },
                { key: 'Enter', desc: 'Kirim request API dari input' },
                { key: 'ESC', desc: 'Tutup modal / sidebar / menu' },
              ].map((s) => (
                <div key={s.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #2e1a21', paddingBottom: '8px' }}>
                  <span style={{ color: '#a1a1aa' }}>{s.desc}</span>
                  <kbd
                    style={{
                      backgroundColor: '#1f1116',
                      border: `1px solid ${ACCENT_BORDER}`,
                      color: ACCENT,
                      padding: '2px 8px',
                      borderRadius: '4px',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    {s.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Backdrop ringan tanpa backdropFilter blur agar tidak membebani GPU saat buka/tutup */}
      <div
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.72)',
          zIndex: 40,
          opacity: sidebarOpen ? 1 : 0,
          pointerEvents: sidebarOpen ? 'auto' : 'none',
          transition: 'opacity 0.2s ease',
        }}
      />

      {cmdOpen && (
        <div
          onClick={() => setCmdOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.72)',
            backdropFilter: 'blur(4px)',
            zIndex: 80,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            padding: '12vh 16px 16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '540px',
              backgroundColor: '#140a0e',
              border: `1px solid ${ACCENT_BORDER}`,
              borderRadius: '10px',
              overflow: 'hidden',
              boxShadow: '0 24px 60px rgba(0,0,0,0.75)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', borderBottom: '1px solid #2e1a21' }}>
              <span style={{ fontSize: '12px', fontFamily: 'monospace', color: ACCENT, fontWeight: 700 }}>&gt;_</span>
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Cari endpoint, tools, lagu, atau tema..."
                style={{
                  flex: 1,
                  background: 'transparent',
                  border: 'none',
                  color: '#fafafa',
                  fontSize: '13.5px',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  outline: 'none',
                }}
              />
              <button type="button" onClick={() => setCmdOpen(false)} style={{ ...miniBtnStyle, fontSize: '10px' }}>ESC</button>
            </div>

            <div className="hud-scroll" style={{ maxHeight: '340px', overflowY: 'auto', padding: '8px' }}>
              {commandItems.map((item, idx) => (
                <button key={`${item.group}-${idx}`} type="button" onClick={item.action} className="cmd-row">
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px', minWidth: 0 }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#fafafa' }}>{item.label}</span>
                    <span style={{ fontSize: '11px', color: '#71717a', fontFamily: 'monospace' }}>{item.sub}</span>
                  </div>
                  <span
                    style={{
                      fontSize: '9.5px',
                      fontFamily: 'monospace',
                      fontWeight: 700,
                      color: ACCENT,
                      backgroundColor: ACCENT_SOFT,
                      border: `1px solid ${ACCENT_BORDER}`,
                      padding: '2px 6px',
                      borderRadius: '3px',
                    }}
                  >
                    {item.group}
                  </span>
                </button>
              ))}
              {commandItems.length === 0 && (
                <div style={{ padding: '20px', textAlign: 'center', fontSize: '12.5px', color: '#71717a', fontFamily: 'monospace' }}>
                  Tidak ada hasil untuk &quot;{cmdQuery}&quot;
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sidebar dioptimalkan hanya menganimasikan transform agar geseran mulus */}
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
          transform: sidebarOpen ? 'translate3d(0, 0, 0)' : 'translate3d(-100%, 0, 0)',
          transition: 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
          willChange: 'transform',
          backfaceVisibility: 'hidden',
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
              style={{
                borderRadius: '6px',
                objectFit: 'cover',
                border: `1px solid ${ACCENT_BORDER}`,
              }}
            />
            <span
              style={{
                fontWeight: 800,
                fontSize: '15px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                color: '#fafafa',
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
              backgroundColor: '#1f1116',
              color: '#a1a1aa',
              border: '1px solid #2e1a21',
              borderRadius: '4px',
              width: '28px',
              height: '28px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '16px',
              lineHeight: 1,
            }}
          >
            ×
          </button>
        </div>

        <div className="hud-scroll" style={{ padding: '16px 14px', flex: 1, overflowY: 'auto' }}>
          <div style={{ fontSize: '10.5px', fontFamily: 'monospace', color: '#71717a', letterSpacing: '0.08em', padding: '0 8px 10px' }}>
            // MENU_UTAMA
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {SIDEBAR_LINKS.map((item) => {
              const isHighlight = item.id === 'support' || item.id === 'profile' || item.id === 'projects' || item.id === 'tools';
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
                    }}
                  >
                    <SidebarIcon id={item.id} color={isHighlight ? ACCENT : '#f4f4f5'} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                    <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#fafafa' }}>{item.label}</span>
                    <span style={{ fontSize: '11.5px', color: '#71717a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {item.desc}
                    </span>
                  </div>
                </>
              );

              if (item.external) {
                return (
                  <a
                    key={item.id}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sidebar-item"
                    onClick={() => setSidebarOpen(false)}
                  >
                    {content}
                  </a>
                );
              }

              return (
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

          <div style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid #2e1a21' }}>
            <div style={{ fontSize: '10.5px', fontFamily: 'monospace', color: '#71717a', letterSpacing: '0.08em', padding: '0 8px 8px' }}>
              // FOCUS_TIMER
            </div>
            <div style={{ margin: '0 8px', padding: '10px', backgroundColor: '#0f080b', border: '1px solid #2e1a21', borderRadius: '6px', textAlign: 'center' }}>
              <div style={{ fontSize: '20px', fontWeight: 800, fontFamily: 'monospace', color: ACCENT, marginBottom: '8px' }}>
                {formatPomo(pomoSec)}
              </div>
              <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                <button type="button" onClick={() => setPomoRunning((p) => !p)} style={miniBtnStyle}>
                  {pomoRunning ? 'PAUSE' : 'START'}
                </button>
                <button type="button" onClick={() => { setPomoRunning(false); setPomoSec(25 * 60); }} style={miniBtnStyle}>
                  RESET
                </button>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid #2e1a21' }}>
            <div style={{ fontSize: '10.5px', fontFamily: 'monospace', color: '#71717a', letterSpacing: '0.08em', padding: '0 8px 8px' }}>
              // SCRATCHPAD
            </div>
            <div style={{ padding: '0 8px' }}>
              <textarea
                value={scratchpad}
                onChange={(e) => handleScratchpadChange(e.target.value)}
                placeholder="Catatan cepat endpoint / JSON..."
                rows={4}
                style={{
                  width: '100%',
                  backgroundColor: '#0f080b',
                  border: '1px solid #2e1a21',
                  borderRadius: '6px',
                  padding: '8px',
                  color: '#fafafa',
                  fontSize: '11.5px',
                  fontFamily: 'monospace',
                  outline: 'none',
                  resize: 'vertical',
                }}
              />
            </div>
          </div>

          <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid #2e1a21' }}>
            <div style={{ fontSize: '10.5px', fontFamily: 'monospace', color: '#71717a', letterSpacing: '0.08em', padding: '0 8px 10px' }}>
              // DATA_LOKAL
            </div>
            <div style={{ display: 'flex', gap: '8px', padding: '0 8px' }}>
              <button type="button" onClick={handleExportLocalData} style={{ ...miniBtnStyle, flex: 1, padding: '7px 8px' }}>
                Export
              </button>
              <button type="button" onClick={handleResetLocalData} style={{ ...miniBtnStyle, flex: 1, padding: '7px 8px', borderColor: ACCENT_BORDER, color: ACCENT }}>
                Reset
              </button>
            </div>
          </div>
        </div>

        <div
          style={{
            padding: '12px 18px',
            borderTop: '1px solid #2e1a21',
            fontSize: '11px',
            fontFamily: 'monospace',
            color: '#71717a',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>STATUS: ONLINE</span>
          <span
            onClick={() => navigateWithVoice('/admin', 'Admin Panel', 1)}
            style={{ color: ACCENT, cursor: 'default', userSelect: 'none' }}
          >
            v4.1
          </span>
        </div>
      </aside>

      {!zenMode && (
        <>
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
                      backgroundColor: t % 5 === 0 ? ACCENT_BORDER : 'rgba(255, 255, 255, 0.16)',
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
                <div
                  key={t}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}
                >
                  {t % 5 === 0 && (
                    <span style={{ fontSize: '9px', color: '#a1a1aa', fontFamily: 'monospace' }}>
                      {String(t * 10 + Math.floor(scrollY / 10)).padStart(3, '0')}
                    </span>
                  )}
                  <span
                    style={{
                      width: t % 5 === 0 ? '14px' : '7px',
                      height: '1px',
                      backgroundColor: t % 5 === 0 ? ACCENT_BORDER : 'rgba(255, 255, 255, 0.16)',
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

          <div className="visor-corner visor-tl" aria-hidden="true" />
          <div className="visor-corner visor-tr" aria-hidden="true" />
          <div className="visor-corner visor-bl" aria-hidden="true" />
          <div className="visor-corner visor-br" aria-hidden="true" />
        </>
      )}

      <style>{`
        html { scroll-behavior: smooth; }
        .crt-overlay {
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 90;
          background: repeating-linear-gradient(
            0deg,
            rgba(0, 0, 0, 0.14) 0px,
            rgba(0, 0, 0, 0.14) 1px,
            transparent 1px,
            transparent 3px
          );
          opacity: 0.35;
        }
        @keyframes floatOrb {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(24px, -18px) scale(1.12); }
        }
        .bg-orb {
          position: fixed;
          width: 340px;
          height: 340px;
          border-radius: 999px;
          filter: blur(95px);
          opacity: 0.12;
          pointer-events: none;
          z-index: 0;
          animation: floatOrb 9s ease-in-out infinite;
        }
        @keyframes neonPulse {
          0%, 100% {
            box-shadow: 0 0 0 1px ${ACCENT_BORDER}, 0 0 12px ${ACCENT_SOFT};
          }
          50% {
            box-shadow: 0 0 0 1px ${ACCENT}, 0 0 26px ${ACCENT_SOFT}, inset 0 0 18px ${ACCENT_SOFT};
          }
        }
        .neon-panel {
          animation: neonPulse 3.6s ease-in-out infinite;
          clip-path: polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px);
        }
        @keyframes radarSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .radar-ring {
          position: absolute;
          width: 140px;
          height: 140px;
          border-radius: 999px;
          border: 1px dashed ${ACCENT_BORDER};
          border-top-color: ${ACCENT};
          pointer-events: none;
          opacity: 0.25;
          animation: radarSpin 14s linear infinite;
        }
        @keyframes glitchSkew {
          0% { transform: translate(0); text-shadow: 0 0 0 transparent; }
          20% { transform: translate(-2px, 1px); text-shadow: 2px 0 ${ACCENT}, -2px 0 #06b6d4; }
          40% { transform: translate(2px, -1px); text-shadow: -2px 0 ${ACCENT}, 2px 0 #06b6d4; }
          60% { transform: translate(-1px, 0); text-shadow: 1px 0 ${ACCENT}; }
          100% { transform: translate(0); text-shadow: 0 0 0 transparent; }
        }
        .glitch-hover:hover {
          animation: glitchSkew 0.35s linear;
        }
        .bento-card::after,
        .project-card::after,
        .stat-card::after {
          content: '';
          position: absolute;
          top: 0;
          left: -130%;
          width: 55%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.08), transparent);
          transform: skewX(-22deg);
          transition: left 0.6s ease;
          pointer-events: none;
        }
        .bento-card:hover::after,
        .project-card:hover::after,
        .stat-card:hover::after {
          left: 140%;
        }
        @keyframes scpBlink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.35; }
        }
        .scp-blink {
          animation: scpBlink 1.8s ease-in-out infinite;
        }
        @keyframes pulseDot {
          0% { box-shadow: 0 0 0 0 ${ACCENT}; }
          70% { box-shadow: 0 0 0 7px rgba(0, 0, 0, 0); }
          100% { box-shadow: 0 0 0 0 rgba(0, 0, 0, 0); }
        }
        @keyframes revealUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes toastIn {
          from { opacity: 0; transform: translate(-50%, 24px) scale(0.96); }
          to { opacity: 1; transform: translate(-50%, 0) scale(1); }
        }
        @keyframes toastProgress {
          from { width: 100%; }
          to { width: 0%; }
        }
        @keyframes eqBar {
          0%, 100% { transform: scaleY(0.25); }
          50% { transform: scaleY(1); }
        }
        @keyframes scanLine {
          0% { top: -10%; opacity: 0; }
          15% { opacity: 0.55; }
          85% { opacity: 0.55; }
          100% { top: 110%; opacity: 0; }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        @keyframes blink {
          0%, 49% { opacity: 1; }
          50%, 100% { opacity: 0; }
        }
        .eq-wrap {
          display: inline-flex;
          align-items: flex-end;
          gap: 3px;
          height: 16px;
        }
        .eq-bar {
          width: 3px;
          height: 100%;
          border-radius: 2px;
          background: ${ACCENT};
          transform-origin: bottom;
          animation: eqBar 0.75s ease-in-out infinite;
        }
        .eq-bar:nth-child(2) { animation-delay: 0.15s; animation-duration: 0.6s; }
        .eq-bar:nth-child(3) { animation-delay: 0.3s; animation-duration: 0.85s; }
        .eq-bar:nth-child(4) { animation-delay: 0.1s; animation-duration: 0.7s; }
        .hud-toast {
          position: fixed;
          bottom: 24px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 95;
          min-width: 240px;
          max-width: 90vw;
          background: rgba(20, 10, 14, 0.95);
          backdrop-filter: blur(12px);
          border: 1px solid var(--toast-color, ${ACCENT});
          border-radius: 8px;
          overflow: hidden;
          box-shadow: 0 16px 38px rgba(0, 0, 0, 0.72);
          animation: toastIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .hud-toast-bar {
          height: 2.5px;
          background: var(--toast-color, ${ACCENT});
          animation: toastProgress 2.6s linear forwards;
        }
        .sidebar-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px 10px;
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
        .cmd-row {
          width: 100%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 10px 12px;
          border-radius: 6px;
          background: transparent;
          border: 1px solid transparent;
          cursor: pointer;
          text-align: left;
          transition: background-color 0.15s ease, border-color 0.15s ease;
        }
        .cmd-row:hover {
          background-color: #1f1116;
          border-color: ${ACCENT_BORDER};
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
          border-color: ${ACCENT_BORDER};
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
        .fade-up {
          opacity: 0;
          animation: revealUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .typing-cursor {
          display: inline-block;
          width: 3px;
          height: 0.9em;
          margin-left: 5px;
          vertical-align: -0.08em;
          background-color: ${ACCENT};
          animation: blink 0.85s step-end infinite;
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
        .hud-bracket {
          position: absolute;
          width: 10px;
          height: 10px;
          border-color: ${ACCENT};
          border-style: solid;
          border-width: 0;
          pointer-events: none;
        }
        .stat-card {
          background: #170d11;
          border: 1px solid #2e1a21;
          border-radius: 8px;
          padding: ${cardPad};
          display: flex;
          align-items: flex-start;
          gap: 14px;
          position: relative;
          overflow: hidden;
          transition: transform 0.2s ease, border-color 0.2s ease;
        }
        .stat-card:hover {
          transform: translateY(-3px);
          border-color: ${ACCENT};
        }
        .bento-card {
          background: #170d11;
          border: 1px solid #2e1a21;
          border-radius: 8px;
          padding: ${cardPad};
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 12px;
          text-decoration: none;
          position: relative;
          overflow: hidden;
          clip-path: polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px);
          transition: transform 0.2s ease, border-color 0.2s ease, background-color 0.2s ease;
        }
        .bento-card:hover {
          transform: translateY(-4px);
          background-color: #1f1116;
          border-color: ${ACCENT};
        }
        .project-card {
          background: #170d11;
          border: 1px solid #2e1a21;
          border-radius: 8px;
          padding: ${cardPad};
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 14px;
          text-decoration: none;
          position: relative;
          overflow: hidden;
          clip-path: polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px);
          transition: transform 0.2s ease, border-color 0.2s ease, background-color 0.2s ease;
        }
        .project-card:hover {
          transform: translateY(-4px);
          background-color: #1f1116;
          border-color: ${ACCENT};
        }
        .stat-card::before, .bento-card::before, .project-card::before {
          content: '';
          position: fixed;
          inset: 0;
          background: radial-gradient(
            320px circle at var(--mx, -999px) var(--my, -999px),
            ${ACCENT_SOFT},
            transparent 70%
          );
          pointer-events: none;
          opacity: 0;
          transition: opacity 0.25s ease;
          z-index: 0;
        }
        .stat-card:hover::before, .bento-card:hover::before, .project-card:hover::before {
          opacity: 1;
        }
        .scp-redacted {
          background-color: #fafafa;
          color: #fafafa;
          padding: 0 5px;
          border-radius: 2px;
          cursor: help;
          transition: background-color 0.2s ease, color 0.2s ease;
        }
        .scp-redacted:hover {
          background-color: ${ACCENT_SOFT};
          color: ${ACCENT};
        }
        .track-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 9px 12px;
          border-radius: 5px;
          border: 1px solid #2e1a21;
          background-color: #0f080b;
          cursor: pointer;
          transition: border-color 0.16s ease, background-color 0.16s ease;
        }
        .track-row:hover {
          border-color: ${ACCENT_BORDER};
          background-color: #1f1116;
        }
        .cta-btn {
          position: relative;
          overflow: hidden;
          clip-path: polygon(10px 0, 100% 0, calc(100% - 10px) 100%, 0 100%);
          transition: transform 0.18s ease, background-color 0.18s ease;
        }
        .cta-btn::after {
          content: '';
          position: absolute;
          top: 0;
          left: -120%;
          width: 60%;
          height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent);
          transform: skewX(-24deg);
          transition: left 0.55s ease;
        }
        .cta-btn:hover::after {
          left: 140%;
        }
        .cta-btn:hover {
          transform: translateY(-2px);
          background-color: ${ACCENT_HOVER} !important;
        }
        .chip-btn {
          transition: border-color 0.18s ease, color 0.18s ease, background-color 0.18s ease;
        }
        .chip-btn:hover {
          border-color: ${ACCENT} !important;
          color: #fafafa !important;
        }
        .spinner {
          display: inline-block;
          width: 12px;
          height: 12px;
          border: 2px solid rgba(255,255,255,0.35);
          border-top-color: #fff;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
        .cursor-blink {
          display: inline-block;
          width: 6px;
          height: 12px;
          background: ${ACCENT};
          vertical-align: middle;
          margin-left: 4px;
          animation: blink 1s step-end infinite;
        }
        .hud-scroll {
          scrollbar-width: thin;
          scrollbar-color: ${ACCENT_BORDER} #0f080b;
        }
        .hud-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
        .hud-scroll::-webkit-scrollbar-track { background: #0f080b; border-left: 1px solid #2e1a21; }
        .hud-scroll::-webkit-scrollbar-thumb { background: ${ACCENT_BORDER}; border-radius: 3px; }
        .hud-scroll::-webkit-scrollbar-thumb:hover { background: ${ACCENT}; }
        .hud-scroll::-webkit-scrollbar-corner { background: #0f080b; }
        .fab-stack {
          position: fixed;
          right: 22px;
          bottom: 72px;
          z-index: 45;
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 10px;
        }
        .fab-row { display: flex; align-items: center; gap: 10px; }
        .fab-bubble {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background-color: #170d11;
          border: 1px solid ${ACCENT_BORDER};
          color: #fafafa;
          padding: 7px 12px;
          border-radius: 999px;
          font-size: 12px;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.55);
          white-space: nowrap;
        }
        .fab-bubble a { color: #fafafa; text-decoration: none; font-weight: 700; }
        .fab-bubble a:hover { color: #25D366; }
        .fab-bubble-close { background: none; border: none; color: #71717a; cursor: pointer; font-size: 14px; line-height: 1; padding: 0 2px; }
        .fab-bubble-close:hover { color: #fafafa; }
        .fab-btn {
          width: 48px;
          height: 48px;
          border-radius: 9999px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          text-decoration: none;
          border: 1px solid ${ACCENT_BORDER};
          transition: transform 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
        }
        .fab-btn:hover { transform: translateY(-3px) scale(1.06); }
        .fab-wa {
          background-color: #25D366;
          color: #0b141a;
          border-color: rgba(37, 211, 102, 0.7);
          box-shadow: 0 8px 24px rgba(37, 211, 102, 0.35);
        }
        .fab-wa:hover { background-color: #20bd5a; box-shadow: 0 10px 28px rgba(37, 211, 102, 0.5); }
        .fab-top { width: 40px; height: 40px; background-color: #170d11; color: #fafafa; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5); }
        .fab-top:hover { background-color: #1f1116; border-color: ${ACCENT}; }
        .mini-music-bar {
          position: fixed;
          left: 22px;
          bottom: 22px;
          z-index: 44;
          display: inline-flex;
          align-items: center;
          gap: 10px;
          background-color: rgba(23, 13, 17, 0.94);
          backdrop-filter: blur(8px);
          border: 1px solid ${ACCENT_BORDER};
          border-radius: 999px;
          padding: 7px 14px;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.6);
          max-width: 300px;
        }
      `}</style>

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
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              onClick={() => { playMechClick(540); setSidebarOpen(true); }}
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

            <Link
              href="/"
              className="glitch-hover"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                textDecoration: 'none',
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
                style={{
                  borderRadius: '6px',
                  objectFit: 'cover',
                  border: `1px solid ${ACCENT_BORDER}`,
                }}
              />
              KaaLz API
            </Link>
          </div>

          <nav style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontFamily: 'monospace', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                playMechClick(610);
                setCompactMode((prev) => !prev);
                showToast(!compactMode ? 'Tampilan Padat aktif' : 'Tampilan Lega aktif', 'info');
              }}
              style={{
                backgroundColor: compactMode ? ACCENT_SOFT : '#1f1116',
                border: `1px solid ${compactMode ? ACCENT : '#2e1a21'}`,
                borderRadius: '4px',
                padding: '4px 8px',
                color: compactMode ? '#fafafa' : '#a1a1aa',
                fontSize: '11px',
                fontFamily: 'monospace',
                cursor: 'pointer',
              }}
              title="Ubah kerapatan kartu"
            >
              {compactMode ? 'LEGA' : 'PADAT'}
            </button>

            <button
              type="button"
              onClick={() => {
                playMechClick(620);
                setZenMode((prev) => !prev);
                showToast(!zenMode ? 'Mode Fokus (Zen) aktif' : 'Mode HUD aktif', 'info');
              }}
              style={{
                backgroundColor: zenMode ? ACCENT_SOFT : '#1f1116',
                border: `1px solid ${zenMode ? ACCENT : '#2e1a21'}`,
                borderRadius: '4px',
                padding: '4px 9px',
                color: zenMode ? '#fafafa' : '#a1a1aa',
                fontSize: '11px',
                fontFamily: 'monospace',
                cursor: 'pointer',
              }}
              title="Toggle Mode Fokus"
            >
              ZEN
            </button>

            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => { playMechClick(640); setThemeMenuOpen((prev) => !prev); }}
                style={{
                  backgroundColor: '#1f1116',
                  border: `1px solid ${ACCENT_BORDER}`,
                  borderRadius: '4px',
                  padding: '4px 10px',
                  color: '#fafafa',
                  fontSize: '11px',
                  fontFamily: 'monospace',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
                title="Ganti warna tema"
              >
                <span style={{ width: '8px', height: '8px', borderRadius: '999px', backgroundColor: ACCENT }} />
                TEMA
              </button>
              {themeMenuOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    right: 0,
                    backgroundColor: '#140a0e',
                    border: `1px solid ${ACCENT_BORDER}`,
                    borderRadius: '6px',
                    padding: '6px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    minWidth: '130px',
                    boxShadow: '0 12px 30px rgba(0,0,0,0.7)',
                    zIndex: 60,
                  }}
                >
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => changeTheme(t.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '6px 8px',
                        borderRadius: '4px',
                        border: 'none',
                        backgroundColor: themeId === t.id ? '#1f1116' : 'transparent',
                        color: themeId === t.id ? '#fafafa' : '#a1a1aa',
                        fontSize: '11.5px',
                        fontFamily: 'monospace',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span style={{ width: '10px', height: '10px', borderRadius: '999px', backgroundColor: t.accent }} />
                      {t.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => { playMechClick(590); setShortcutsOpen(true); }}
              style={{
                backgroundColor: '#1f1116',
                border: '1px solid #2e1a21',
                borderRadius: '4px',
                padding: '4px 8px',
                color: '#a1a1aa',
                fontSize: '11px',
                fontFamily: 'monospace',
                cursor: 'pointer',
              }}
              title="Keyboard Shortcuts (?)"
            >
              ?
            </button>

            <button
              type="button"
              onClick={() => { playMechClick(680); setCmdOpen(true); }}
              style={{
                backgroundColor: '#1f1116',
                border: '1px solid #2e1a21',
                borderRadius: '4px',
                padding: '4px 10px',
                color: '#a1a1aa',
                fontSize: '11px',
                fontFamily: 'monospace',
                cursor: 'pointer',
              }}
              title="Buka Command Palette"
            >
              ⌘/Ctrl+K
            </button>

            <button
              type="button"
              onClick={() => navigateWithVoice('/tools', 'Tools', 2)}
              style={{
                ...navLinkBtnStyle,
                color: ACCENT,
                fontWeight: 700,
              }}
            >
              TOOLS
            </button>
            <button type="button" onClick={() => navigateWithVoice('/anime', 'Anime API', 2)} style={navLinkBtnStyle}>ANIME</button>
            <button type="button" onClick={() => navigateWithVoice('/drama', 'Drama China', 2)} style={navLinkBtnStyle}>DRAMA</button>
            <a href="#music-player" style={{ color: '#a1a1aa', textDecoration: 'none' }}>MUSIC</a>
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
                gap: '6px',
              }}
              title="Server ping"
            >
              <span className="live-dot" style={{ marginRight: 0, background: pingColor }} />
              {serverPing !== null ? `${serverPing}ms` : 'ONLINE'}
            </span>
          </nav>
        </div>
      </header>

      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: '59px',
          left: 0,
          height: '2px',
          width: `${scrollPercent}%`,
          backgroundColor: ACCENT,
          boxShadow: `0 0 10px ${ACCENT}`,
          zIndex: 25,
          transition: 'width 0.08s linear',
          pointerEvents: 'none',
        }}
      />

      {!zenMode && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            right: '-20px',
            top: '22vh',
            writingMode: 'vertical-rl',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 'clamp(48px, 8vw, 96px)',
            fontWeight: 900,
            letterSpacing: '0.18em',
            color: ACCENT,
            opacity: 0.035,
            userSelect: 'none',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          システム・機密
        </div>
      )}

      <main style={{ position: 'relative', zIndex: 1, maxWidth: '1080px', margin: '0 auto', padding: '22px 28px 64px' }}>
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
            marginBottom: '40px',
            letterSpacing: '0.06em',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <span>SYS // KAALZ_API_HUD [{theme.name.toUpperCase()}]</span>
          <span>
            X:{String(mousePos.x).padStart(4, '0')} &nbsp;|&nbsp; Y:{String(mousePos.y).padStart(4, '0')} &nbsp;|&nbsp; SCR:{String(Math.round(scrollY)).padStart(4, '0')}
          </span>
          <span>{time} WIB</span>
        </div>

        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
            gap: '40px',
            alignItems: 'center',
            marginBottom: sectionGap,
          }}
        >
          <div className="fade-up" style={{ animationDelay: '0.04s' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginBottom: '18px' }}>
              <div
                style={{
                  display: 'inline-block',
                  fontSize: '11px',
                  fontWeight: 700,
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  color: ACCENT,
                  backgroundColor: ACCENT_SOFT,
                  border: `1px solid ${ACCENT_BORDER}`,
                  padding: '4px 10px',
                  borderRadius: '4px',
                  letterSpacing: '0.06em',
                }}
              >
                KAALZ API GATEWAY
              </div>
              <span
                style={{
                  fontSize: '10px',
                  fontFamily: 'monospace',
                  color: '#a1a1aa',
                  border: '1px solid #2e1a21',
                  backgroundColor: '#170d11',
                  padding: '4px 8px',
                  borderRadius: '3px',
                  letterSpacing: '0.08em',
                }}
              >
                CLEARANCE: <span className="scp-redacted">LV.4</span>
              </span>
            </div>

            <h1
              className="glitch-hover"
              style={{
                fontSize: 'clamp(32px, 5vw, 48px)',
                fontWeight: 800,
                lineHeight: 1.15,
                letterSpacing: '-0.03em',
                color: '#fafafa',
                marginBottom: '16px',
                minHeight: '2.35em',
              }}
            >
              Satu Pintu untuk Semua
              <br />
              <span style={{ color: ACCENT }}>{typedText}</span>
              <span className="typing-cursor" />
            </h1>

            <p style={{ fontSize: '15px', lineHeight: 1.7, color: '#a1a1aa', marginBottom: '24px', maxWidth: '450px' }}>
              Tes endpoint langsung dari browser, impor cURL, bandingkan diff JSON, dan jelajahi
              berbagai provider anime, drama, melolo, komik, hingga donghua.
            </p>

            <div style={{ marginBottom: '20px' }}>
              <p style={{ fontSize: '11px', fontFamily: 'monospace', color: '#71717a', marginBottom: '10px', letterSpacing: '0.06em' }}>
                COBA CEPAT:
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {PRESET_ENDPOINTS.map((preset) => (
                  <button
                    key={preset.url}
                    className="chip-btn"
                    onClick={() => {
                      setEndpoint(preset.url);
                      handleSendRequest(preset.url);
                    }}
                    style={{
                      padding: '7px 12px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: 600,
                      fontFamily: 'monospace',
                      cursor: 'pointer',
                      border: endpoint === preset.url ? `1px solid ${ACCENT}` : '1px solid #2e1a21',
                      backgroundColor: endpoint === preset.url ? ACCENT_SOFT : '#170d11',
                      color: endpoint === preset.url ? '#fafafa' : '#a1a1aa',
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {bookmarks.length > 0 && (
              <div style={{ marginBottom: '20px' }}>
                <p style={{ fontSize: '11px', fontFamily: 'monospace', color: '#fbbf24', marginBottom: '8px', letterSpacing: '0.06em' }}>
                  ★ FAVORIT:
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {bookmarks.map((url) => (
                    <button
                      key={url}
                      className="chip-btn"
                      onClick={() => {
                        setEndpoint(url);
                        handleSendRequest(url);
                      }}
                      style={{
                        padding: '4px 9px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontFamily: 'monospace',
                        cursor: 'pointer',
                        border: '1px solid rgba(251,191,36,0.35)',
                        backgroundColor: 'rgba(251,191,36,0.08)',
                        color: '#fde68a',
                      }}
                    >
                      {url}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {history.length > 0 && (
              <div style={{ marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: '450px', marginBottom: '8px' }}>
                  <p style={{ fontSize: '11px', fontFamily: 'monospace', color: '#71717a', margin: 0, letterSpacing: '0.06em' }}>
                    RIWAYAT &amp; LATENCY:
                  </p>
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#71717a',
                      fontSize: '10.5px',
                      fontFamily: 'monospace',
                      cursor: 'pointer',
                      textDecoration: 'underline',
                    }}
                  >
                    Hapus
                  </button>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: '6px',
                    height: '44px',
                    maxWidth: '450px',
                    padding: '6px 10px',
                    backgroundColor: '#140a0e',
                    border: '1px solid #2e1a21',
                    borderRadius: '6px',
                    marginBottom: '10px',
                  }}
                >
                  {[...history].reverse().map((h, i) => {
                    const heightPct = Math.max(18, Math.round((h.ms / maxHistoryMs) * 100));
                    return (
                      <div
                        key={i}
                        title={`${h.url} · ${h.ms}ms`}
                        style={{
                          flex: 1,
                          height: `${heightPct}%`,
                          backgroundColor: h.ok ? ACCENT : '#71717a',
                          borderRadius: '2px 2px 0 0',
                          opacity: 0.85,
                          transition: 'height 0.25s ease',
                        }}
                      />
                    );
                  })}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {history.slice(0, 5).map((item) => (
                    <button
                      key={item.url}
                      className="chip-btn"
                      onClick={() => {
                        setEndpoint(item.url);
                        handleSendRequest(item.url);
                      }}
                      style={{
                        padding: '4px 9px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontFamily: 'monospace',
                        cursor: 'pointer',
                        border: '1px solid #2e1a21',
                        backgroundColor: '#140a0e',
                        color: '#d4d4d8',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <span style={{ color: item.ok ? '#34d399' : ACCENT, fontWeight: 700 }}>
                        {item.code || 'ERR'}
                      </span>
                      <span>{item.url}</span>
                      <span style={{ color: '#71717a' }}>{item.ms}ms</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => navigateWithVoice('/anime', 'Anime API', 2)}
              className="cta-btn"
              style={{
                display: 'inline-block',
                backgroundColor: ACCENT,
                color: '#fff',
                padding: '12px 22px',
                borderRadius: '6px',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '13.5px',
                letterSpacing: '0.01em',
              }}
            >
              Buka Dokumentasi Lengkap →
            </button>
          </div>

          <div
            className="fade-up"
            style={{
              animationDelay: '0.12s',
              backgroundColor: '#170d11',
              border: '1px solid #2e1a21',
              borderRadius: '6px',
              overflow: 'hidden',
              position: 'relative',
            }}
          >
            <div className="scan-bar" />
            <span className="hud-bracket" style={{ top: 0, left: 0, borderTopWidth: '2px', borderLeftWidth: '2px' }} />
            <span className="hud-bracket" style={{ top: 0, right: 0, borderTopWidth: '2px', borderRightWidth: '2px' }} />
            <span className="hud-bracket" style={{ bottom: 0, left: 0, borderBottomWidth: '2px', borderLeftWidth: '2px' }} />
            <span className="hud-bracket" style={{ bottom: 0, right: 0, borderBottomWidth: '2px', borderRightWidth: '2px' }} />

            <div
              style={{
                display: 'flex',
                gap: '6px',
                padding: '10px 12px',
                borderBottom: '1px solid #2e1a21',
                backgroundColor: '#1f1116',
                alignItems: 'center',
              }}
            >
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 800,
                  color: ACCENT,
                  backgroundColor: ACCENT_SOFT,
                  padding: '5px 8px',
                  borderRadius: '3px',
                  fontFamily: 'monospace',
                }}
              >
                GET
              </span>
              <input
                type="text"
                value={endpoint}
                onChange={(e) => setEndpoint(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSendRequest();
                }}
                placeholder="/api/status"
                style={{
                  flex: 1,
                  minWidth: 0,
                  backgroundColor: '#0f080b',
                  border: '1px solid #2e1a21',
                  borderRadius: '4px',
                  padding: '7px 10px',
                  color: '#fafafa',
                  fontSize: '13px',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  outline: 'none',
                }}
              />
              <button
                type="button"
                onClick={toggleBookmark}
                style={{
                  ...miniBtnStyle,
                  padding: '6px 8px',
                  fontSize: '13px',
                  color: isBookmarked ? '#fbbf24' : '#71717a',
                  borderColor: isBookmarked ? 'rgba(251,191,36,0.5)' : '#2e1a21',
                }}
                title={isBookmarked ? 'Hapus dari Favorit' : 'Simpan ke Favorit'}
              >
                {isBookmarked ? '★' : '☆'}
              </button>
              <button
                onClick={() => handleSendRequest()}
                disabled={loading}
                style={{
                  backgroundColor: ACCENT,
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '7px 14px',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: loading ? 'wait' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                }}
              >
                {loading && <span className="spinner" />}
                {loading ? 'SEND...' : 'SEND'}
              </button>
              {loading && (
                <button
                  type="button"
                  onClick={() => abortControllerRef.current?.abort()}
                  style={{ ...miniBtnStyle, padding: '7px 10px', borderColor: ACCENT_BORDER, color: ACCENT }}
                  title="Batalkan request"
                >
                  CANCEL
                </button>
              )}
            </div>

            {parsedParams.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '8px',
                  padding: '8px 12px',
                  borderBottom: '1px solid #2e1a21',
                  backgroundColor: '#120a0d',
                  fontFamily: 'monospace',
                  fontSize: '11px',
                }}
              >
                {parsedParams.map((p) => (
                  <label key={p.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#a1a1aa' }}>
                    <span>{p.key}:</span>
                    <input
                      type="text"
                      value={p.value}
                      onChange={(e) => updateQueryParam(p.key, e.target.value)}
                      style={{
                        width: '90px',
                        backgroundColor: '#0f080b',
                        border: '1px solid #2e1a21',
                        borderRadius: '3px',
                        padding: '2px 6px',
                        color: '#fafafa',
                        fontSize: '11px',
                        fontFamily: 'monospace',
                        outline: 'none',
                      }}
                    />
                  </label>
                ))}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 14px',
                borderBottom: '1px solid #2e1a21',
                fontSize: '11px',
                fontFamily: 'monospace',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' }}>
                {(['json', 'curl', 'fetch', 'axios', 'python', 'php', 'go'] as SnippetTab[]).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => { playMechClick(560); setActiveTab(tab); }}
                    style={{
                      ...miniBtnStyle,
                      borderColor: activeTab === tab ? ACCENT : '#2e1a21',
                      backgroundColor: activeTab === tab ? ACCENT_SOFT : '#0f080b',
                      color: activeTab === tab ? '#fafafa' : '#a1a1aa',
                    }}
                  >
                    {tab.toUpperCase()}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '4px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button onClick={() => { playMechClick(620); setCurlModalOpen(true); }} style={miniBtnStyle} title="Impor cURL">CURL IN</button>
                <button onClick={() => { playMechClick(630); setDiffOpen(true); }} style={miniBtnStyle} title="Bandingkan dengan response sebelumnya">DIFF</button>
                <button onClick={() => { playMechClick(640); setQrOpen(true); }} style={miniBtnStyle} title="QR Code URL">QR</button>
                <button onClick={handleBenchmark} disabled={benchLoading} style={miniBtnStyle} title="Tes kecepatan 3×">
                  {benchLoading ? '...' : '⚡ BENCH'}
                </button>
                <button onClick={handleToggleMinify} style={miniBtnStyle} title="Minify / Prettify JSON">
                  {isMinified ? 'PRETTY' : 'MINI'}
                </button>
                <button onClick={handleShareUrl} style={miniBtnStyle} title="Salin link shareable">SHARE</button>
                <button onClick={handleDownloadJson} style={miniBtnStyle} title="Download JSON">.JSON</button>
                <button
                  type="button"
                  onClick={() => {
                    playMechClick(650);
                    navigator.clipboard.writeText(generateTsInterface(responseText));
                    showToast('TypeScript Interface disalin!', 'ok');
                  }}
                  style={miniBtnStyle}
                  title="Salin sebagai TypeScript Interface"
                >
                  TS
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playMechClick(650);
                    downloadPostmanCollection(originUrl, PRESET_ENDPOINTS);
                    showToast('Postman Collection diunduh!', 'ok');
                  }}
                  style={miniBtnStyle}
                  title="Download Postman Collection"
                >
                  POSTMAN
                </button>
                <button onClick={() => setJsonExpanded(true)} style={miniBtnStyle} title="Perbesar Layar">⤢</button>
                <button onClick={() => handleCopy('code')} style={miniBtnStyle}>COPY</button>
              </div>
            </div>

            {(statusInfo || benchResult) && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '5px 14px',
                  borderBottom: '1px solid #2e1a21',
                  backgroundColor: '#120a0d',
                  fontSize: '11px',
                  fontFamily: 'monospace',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                {statusInfo && (
                  <span style={{ color: statusInfo.ok ? '#34d399' : '#ff1f4b', fontWeight: 700 }}>
                    HTTP {statusInfo.code || 'ERR'} · {statusInfo.ms}ms{responseSize ? ` · ${responseSize}` : ''}
                  </span>
                )}
                {benchResult && (
                  <span style={{ color: '#fbbf24' }}>
                    BENCH 3×: avg {benchResult.avg}ms (min {benchResult.min} / max {benchResult.max})
                  </span>
                )}
              </div>
            )}

            {activeTab === 'json' && (
              <div style={{ padding: '6px 12px', borderBottom: '1px solid #2e1a21', backgroundColor: '#120a0d' }}>
                <input
                  type="text"
                  value={jsonSearch}
                  onChange={(e) => setJsonSearch(e.target.value)}
                  placeholder="Filter baris JSON (misal: title, url, status)..."
                  style={{
                    width: '100%',
                    backgroundColor: '#0f080b',
                    border: '1px solid #2e1a21',
                    borderRadius: '3px',
                    padding: '4px 8px',
                    color: '#fafafa',
                    fontSize: '11.5px',
                    fontFamily: 'monospace',
                    outline: 'none',
                  }}
                />
              </div>
            )}

            {activeTab === 'json' ? (
              <pre
                className="hud-scroll"
                style={{
                  margin: 0,
                  padding: '16px',
                  fontSize: '12px',
                  lineHeight: 1.65,
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  overflowX: 'auto',
                  maxHeight: '280px',
                  overflowY: 'auto',
                }}
                dangerouslySetInnerHTML={{ __html: highlightedJsonHtml }}
              />
            ) : (
              <pre
                className="hud-scroll"
                style={{
                  margin: 0,
                  padding: '16px',
                  fontSize: '12px',
                  lineHeight: 1.65,
                  color: '#f4f4f5',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  overflowX: 'auto',
                  maxHeight: '280px',
                  overflowY: 'auto',
                }}
              >
                {activeSnippet}
                <span className="cursor-blink" />
              </pre>
            )}
          </div>
        </section>

        <section
          className="fade-up"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(225px, 1fr))',
            gap: '14px',
            marginBottom: sectionGap,
            animationDelay: '0.2s',
          }}
        >
          <div className="stat-card">
            <div style={iconBoxStyle}><BatteryIcon color={ACCENT} /></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <strong style={statTitleStyle}>Battery: {battery}{isCharging ? ' (Charging)' : ''}</strong>
              <span style={statSubStyle}>{sysInfo.city}</span>
              <span style={statMetaStyle}>Visitor: {sysInfo.visitor}</span>
            </div>
          </div>

          <div className="stat-card">
            <div style={iconBoxStyle}><ClockIcon color="#f4f4f5" /></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <strong style={statTitleStyle}>{time} WIB</strong>
              <span style={statSubStyle}>{dateStr}</span>
              <span style={statMetaStyle}>Run On: {sysInfo.runOn}</span>
            </div>
          </div>

          <div
            className="stat-card"
            onClick={() => setHideIp((prev) => !prev)}
            title="Klik untuk sembunyikan / tampilkan IP"
            style={{ cursor: 'pointer' }}
          >
            <div style={iconBoxStyle}><ServerIcon color="#f4f4f5" /></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
              <strong style={statTitleStyle}>IP: {hideIp ? maskIp(sysInfo.ip) : sysInfo.ip}</strong>
              <span style={statSubStyle}>
                Status:{' '}
                <strong style={{ color: sysInfo.whitelisted ? '#34d399' : '#fbbf24' }}>
                  {sysInfo.whitelisted ? 'WHITELISTED' : 'STANDARD'}
                </strong>
              </span>
              <span style={statMetaStyle}>
                {sysInfo.rateLimitRemaining !== null
                  ? `Sisa Kuota: ${sysInfo.rateLimitRemaining}`
                  : `${sysInfo.os} · ${sysInfo.browser}`}
              </span>
            </div>
          </div>

          <div className="stat-card">
            <div style={iconBoxStyle}><ActivityIcon color={ACCENT} /></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <strong style={statTitleStyle}>Uptime: {formatUptime(uptimeSec)}</strong>
              <span style={statSubStyle}>Endpoint: {sysInfo.endpoint}</span>
              <span style={statMetaStyle}>Request: {sysInfo.request}</span>
            </div>
          </div>
        </section>

        <section className="fade-up" style={{ marginBottom: sectionGap, animationDelay: '0.22s' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <h2 className="glitch-hover" style={{ fontSize: '18px', fontWeight: 700, color: '#fafafa', margin: 0, fontFamily: 'monospace', display: 'inline-block' }}>
                PROVIDER_HEALTH
              </h2>
              <p style={{ fontSize: '13.5px', color: '#71717a', marginTop: '4px', marginBottom: 0 }}>
                Status koneksi real-time ke {healthList.length || 9} sumber scraper.
              </p>
            </div>

            <button
              onClick={fetchHealth}
              disabled={healthLoading}
              style={{ ...miniBtnStyle, padding: '6px 12px', fontSize: '11.5px', borderColor: ACCENT_BORDER, color: healthLoading ? '#a1a1aa' : '#fafafa' }}
            >
              {healthLoading ? 'CHECKING...' : '↻ REFRESH'}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(225px, 1fr))', gap: '12px' }}>
            {healthList.map((p) => {
              const color = p.status === 'ONLINE' ? '#34d399' : p.status === 'SLOW' ? '#fbbf24' : ACCENT;
              return (
                <div
                  key={p.id}
                  style={{
                    backgroundColor: '#170d11',
                    border: '1px solid #2e1a21',
                    borderRadius: '8px',
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#fafafa', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {p.name}
                      </div>
                      <div style={{ fontSize: '11px', color: '#71717a', fontFamily: 'monospace', marginTop: '2px' }}>
                        {p.ms}ms {p.httpCode ? `· HTTP ${p.httpCode}` : ''}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 800,
                        fontFamily: 'monospace',
                        color,
                        border: `1px solid ${color}55`,
                        backgroundColor: `${color}15`,
                        padding: '3px 8px',
                        borderRadius: '4px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {p.status}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '3px', alignItems: 'center' }} title="Estimasi stabilitas 24 jam terakhir">
                    {HEALTH_BAR_SLOTS.map((idx) => (
                      <span
                        key={idx}
                        style={{
                          flex: 1,
                          height: '5px',
                          borderRadius: '2px',
                          backgroundColor: idx === 15 ? color : p.status === 'DOWN' && idx > 12 ? '#ff1f4b' : '#34d399',
                          opacity: idx === 15 ? 1 : 0.45 + (idx / 16) * 0.45,
                        }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}

            {healthList.length === 0 && (
              <div style={{ fontSize: '12.5px', color: '#71717a', fontFamily: 'monospace' }}>
                Memuat status provider...
              </div>
            )}
          </div>
        </section>

        <section className="fade-up" style={{ marginBottom: sectionGap, animationDelay: '0.26s' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'end', gap: '16px', marginBottom: '18px' }}>
            <div>
              <h2 className="glitch-hover" style={{ fontSize: '18px', fontWeight: 700, color: '#fafafa', margin: 0, fontFamily: 'monospace', display: 'inline-block' }}>KATEGORI_API</h2>
              <p style={{ fontSize: '13.5px', color: '#71717a', marginTop: '4px', marginBottom: 0 }}>
                Cari atau pilih kategori untuk membuka daftar endpoint.
              </p>
            </div>

            <input
              type="text"
              value={searchCat}
              onChange={(e) => setSearchCat(e.target.value)}
              placeholder="Cari kategori..."
              style={{
                backgroundColor: '#170d11',
                border: '1px solid #2e1a21',
                borderRadius: '4px',
                padding: '8px 12px',
                color: '#fafafa',
                fontSize: '13px',
                fontFamily: 'monospace',
                width: '240px',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '14px' }}>
            {filteredCategories.map((cat) => (
              <button
                key={cat.title}
                type="button"
                onClick={() => navigateWithVoice(cat.href, cat.title, 2)}
                className="bento-card"
                style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                  <span style={{ fontSize: '15px', fontWeight: 700, color: '#fafafa' }}>{cat.title}</span>
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      fontFamily: 'monospace',
                      color: cat.tag === 'AKTIF' ? ACCENT : '#a1a1aa',
                      border: `1px solid ${cat.tag === 'AKTIF' ? ACCENT_BORDER : '#2e1a21'}`,
                      padding: '2px 7px',
                      borderRadius: '3px',
                    }}
                  >
                    {cat.tag}
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: '#a1a1aa', lineHeight: 1.55, margin: 0 }}>{cat.desc}</p>
              </button>
            ))}
          </div>
        </section>

        <section id="projects" className="fade-up" style={{ marginBottom: sectionGap, animationDelay: '0.32s' }}>
          <div style={{ marginBottom: '18px' }}>
            <h2 className="glitch-hover" style={{ fontSize: '18px', fontWeight: 700, color: '#fafafa', margin: 0, fontFamily: 'monospace', display: 'inline-block' }}>MY_PROJECTS</h2>
            <p style={{ fontSize: '13.5px', color: '#71717a', marginTop: '4px', marginBottom: 0 }}>
              Beberapa project yang sedang dan sudah dibuat.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '14px' }}>
            {MY_PROJECTS.map((proj) => {
              const cardContent = (
                <>
                  <span className="hud-bracket" style={{ top: 0, left: 0, borderTopWidth: '1.5px', borderLeftWidth: '1.5px' }} />
                  <span className="hud-bracket" style={{ bottom: 0, right: 0, borderBottomWidth: '1.5px', borderRightWidth: '1.5px' }} />
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', width: '100%' }}>
                      <span style={{ fontSize: '15px', fontWeight: 700, color: '#fafafa' }}>{proj.title}</span>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          fontFamily: 'monospace',
                          color: proj.status === 'LIVE' || proj.status === 'ACTIVE' ? ACCENT : '#a1a1aa',
                          backgroundColor: proj.status === 'LIVE' ? ACCENT_SOFT : 'transparent',
                          border: `1px solid ${proj.status === 'LIVE' || proj.status === 'ACTIVE' ? ACCENT_BORDER : '#2e1a21'}`,
                          padding: '2px 7px',
                          borderRadius: '3px',
                        }}
                      >
                        {proj.status}
                      </span>
                    </div>
                    <p style={{ fontSize: '13px', color: '#a1a1aa', lineHeight: 1.55, margin: 0 }}>{proj.desc}</p>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                    {proj.tech.map((t) => (
                      <span
                        key={t}
                        style={{
                          fontSize: '10.5px',
                          fontFamily: 'monospace',
                          color: '#d4d4d8',
                          backgroundColor: '#0f080b',
                          border: '1px solid #2e1a21',
                          padding: '2px 8px',
                          borderRadius: '3px',
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </>
              );

              if (proj.external) {
                return (
                  <a key={proj.title} href={proj.href} target="_blank" rel="noopener noreferrer" className="project-card">
                    {cardContent}
                  </a>
                );
              }
              return (
                <button key={proj.title} type="button" onClick={() => navigateWithVoice(proj.href, proj.title, 2)} className="project-card" style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}>
                  {cardContent}
                </button>
              );
            })}
          </div>
        </section>

        <section id="music-player" className="fade-up" style={{ marginBottom: '48px', animationDelay: '0.36s' }}>
          <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '8px' }}>
            <div>
              <h2
                className="glitch-hover"
                style={{ fontSize: '18px', fontWeight: 700, color: '#fafafa', margin: 0, fontFamily: 'monospace', display: 'inline-block', cursor: 'default' }}
              >
                MUSIC_DECK // YOUTUBE
              </h2>
              <p style={{ fontSize: '13.5px', color: '#71717a', marginTop: '4px', marginBottom: 0 }}>
                Putar lagu anime &amp; musik Jepang langsung di halaman atau tempel link YouTube sendiri.
              </p>
            </div>
            <span
              className="scp-blink"
              style={{
                fontSize: '10px',
                fontFamily: 'monospace',
                color: ACCENT,
                border: `1px solid ${ACCENT_BORDER}`,
                backgroundColor: ACCENT_SOFT,
                padding: '3px 8px',
                borderRadius: '3px',
                letterSpacing: '0.08em',
              }}
            >
              ● DOC-04 // AUDIO_CONTAINMENT
            </span>
          </div>

          <div
            className="neon-panel"
            style={{
              position: 'relative',
              backgroundColor: '#170d11',
              border: '1px solid #2e1a21',
              borderRadius: '8px',
              padding: '20px',
              overflow: 'hidden',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '22px',
              alignItems: 'center',
            }}
          >
            <div className="radar-ring" style={{ top: '-45px', right: '-45px' }} aria-hidden="true" />
            <div className="scan-bar" />
            <span className="hud-bracket" style={{ top: 0, left: 0, borderTopWidth: '2px', borderLeftWidth: '2px' }} />
            <span className="hud-bracket" style={{ bottom: 0, right: 0, borderBottomWidth: '2px', borderRightWidth: '2px' }} />

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span
                    style={{
                      fontSize: '10.5px',
                      fontFamily: 'monospace',
                      fontWeight: 700,
                      color: ACCENT,
                      backgroundColor: ACCENT_SOFT,
                      border: `1px solid ${ACCENT_BORDER}`,
                      padding: '3px 8px',
                      borderRadius: '3px',
                    }}
                  >
                    {isPlaying ? 'PLAYING' : 'PAUSED'}
                  </span>
                  {isPlaying && (
                    <div className="eq-wrap" aria-hidden="true">
                      <span className="eq-bar" />
                      <span className="eq-bar" />
                      <span className="eq-bar" />
                      <span className="eq-bar" />
                    </div>
                  )}
                </div>
                <span style={{ fontSize: '11.5px', fontFamily: 'monospace', color: '#a1a1aa' }}>{activeTrack.duration}</span>
              </div>

              <div style={{ fontSize: '17px', fontWeight: 800, color: '#fafafa', marginBottom: '4px' }}>{activeTrack.title}</div>
              <div style={{ fontSize: '12.5px', color: '#a1a1aa', marginBottom: '16px', fontFamily: 'monospace' }}>{activeTrack.artist}</div>

              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  setProgress(ratio * 100);
                  if (ytPlayerRef.current?.seekTo && ytPlayerRef.current?.getDuration) {
                    ytPlayerRef.current.seekTo(ratio * ytPlayerRef.current.getDuration(), true);
                  }
                }}
                style={{
                  height: '6px',
                  backgroundColor: '#0f080b',
                  border: '1px solid #2e1a21',
                  borderRadius: '999px',
                  overflow: 'hidden',
                  cursor: 'pointer',
                  marginBottom: '16px',
                }}
              >
                <div style={{ width: `${progress}%`, height: '100%', backgroundColor: ACCENT, transition: 'width 0.25s linear' }} />
              </div>

              <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
                <button onClick={handlePrevTrack} style={playerBtnStyle}>⏮ PREV</button>
                <button
                  onClick={() => { playMechClick(660); setIsPlaying((prev) => !prev); }}
                  style={{ ...playerBtnStyle, backgroundColor: ACCENT, borderColor: ACCENT, color: '#fff', fontWeight: 800, padding: '8px 18px' }}
                >
                  {isPlaying ? '⏸ PAUSE' : '▶ PLAY'}
                </button>
                <button onClick={handleNextTrack} style={playerBtnStyle}>NEXT ⏭</button>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  value={ytInput}
                  onChange={(e) => setYtInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleLoadCustomTrack()}
                  placeholder="Paste link / ID YouTube..."
                  style={{
                    flex: 1,
                    backgroundColor: '#0f080b',
                    border: '1px solid #2e1a21',
                    borderRadius: '4px',
                    padding: '7px 10px',
                    color: '#fafafa',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                    outline: 'none',
                  }}
                />
                <button onClick={handleLoadCustomTrack} style={miniBtnStyle}>LOAD</button>
              </div>

              <div
                style={{
                  marginTop: '12px',
                  borderRadius: '6px',
                  overflow: 'hidden',
                  border: '1px solid #2e1a21',
                  backgroundColor: '#0f080b',
                  aspectRatio: '16 / 9',
                  maxHeight: '140px',
                }}
              >
                <div ref={playerContainerRef} style={{ width: '100%', height: '100%' }} />
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '11px', fontFamily: 'monospace', color: '#71717a', letterSpacing: '0.06em' }}>
                // QUEUE_LIST
              </div>
              {MUSIC_TRACKS.map((trk, i) => {
                const active = !customTrack && i === trackIndex;
                return (
                  <div
                    key={trk.id}
                    className="track-row"
                    onClick={() => {
                      playMechClick(600);
                      setCustomTrack(null);
                      setTrackIndex(i);
                      setIsPlaying(true);
                    }}
                    style={{
                      borderColor: active ? ACCENT : '#2e1a21',
                      backgroundColor: active ? ACCENT_SOFT : '#0f080b',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '13px', fontWeight: 700, color: '#fafafa', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {active && isPlaying ? '♪ ' : ''}
                        {trk.title}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#a1a1aa', fontFamily: 'monospace' }}>{trk.artist}</div>
                    </div>
                    <span style={{ fontSize: '11px', fontFamily: 'monospace', color: active ? ACCENT : '#71717a', marginLeft: '10px' }}>
                      {trk.duration}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <footer
          style={{
            borderTop: '1px solid #2e1a21',
            paddingTop: '20px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: '12px',
            fontSize: '11.5px',
            fontFamily: 'monospace',
            color: '#71717a',
          }}
        >
          <span>© 2026 KaaLz API</span>
          <span>JSON • {time} WIB</span>
        </footer>
      </main>

      {isPlaying && (
        <div className="mini-music-bar">
          <span style={{ fontSize: '12px', color: ACCENT }}>♪</span>
          <a
            href="#music-player"
            style={{
              fontSize: '11.5px',
              fontFamily: 'monospace',
              color: '#fafafa',
              textDecoration: 'none',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: '150px',
            }}
          >
            {activeTrack.title}
          </a>
          <button type="button" onClick={() => setIsPlaying(false)} style={{ ...miniBtnStyle, padding: '2px 7px' }} title="Pause">⏸</button>
          <button type="button" onClick={handleNextTrack} style={{ ...miniBtnStyle, padding: '2px 7px' }} title="Lagu berikutnya">⏭</button>
        </div>
      )}

      <div className="fab-stack">
        {scrollY > 300 && (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="fab-btn fab-top"
            title="Kembali ke atas"
            aria-label="Kembali ke atas"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="18 15 12 9 6 15" />
            </svg>
          </button>
        )}

        <div className="fab-row">
          {showWhitelistTip && (
            <div className="fab-bubble">
              <a href={buildWaReportUrl()} target="_blank" rel="noopener noreferrer">Mau di-whitelist? Atau ada masalah?</a>
              <button
                type="button"
                className="fab-bubble-close"
                onClick={() => setShowWhitelistTip(false)}
                aria-label="Tutup pemberitahuan"
              >
                ×
              </button>
            </div>
          )}

          <a
            href={buildWaReportUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="fab-btn fab-wa"
            title="Lapor bug / request whitelist via WhatsApp"
            aria-label="Lapor bug via WhatsApp"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm0 18.16c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.26 8.26 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c.01 4.54-3.69 8.23-8.22 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.17-.47-.29z" />
            </svg>
          </a>
        </div>
      </div>
    </div>
  );
}

const modalBackdropStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  backgroundColor: 'rgba(0,0,0,0.75)',
  backdropFilter: 'blur(4px)',
  zIndex: 88,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '16px',
};

const modalCardStyle: React.CSSProperties = {
  width: '100%',
  backgroundColor: '#140a0e',
  border: '1px solid rgba(255, 31, 75, 0.35)',
  borderRadius: '10px',
  padding: '20px',
  boxShadow: '0 24px 60px rgba(0,0,0,0.8)',
};

const navLinkBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#a1a1aa',
  cursor: 'pointer',
  fontFamily: 'monospace',
  fontSize: '13px',
  padding: 0,
};

const iconBoxStyle: React.CSSProperties = {
  width: '36px',
  height: '36px',
  borderRadius: '6px',
  backgroundColor: '#1f1116',
  border: '1px solid #2e1a21',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const miniBtnStyle: React.CSSProperties = {
  backgroundColor: '#1f1116',
  color: '#f4f4f5',
  border: '1px solid #2e1a21',
  borderRadius: '3px',
  padding: '3px 8px',
  fontSize: '10.5px',
  cursor: 'pointer',
  fontWeight: 600,
  fontFamily: 'monospace',
};

const playerBtnStyle: React.CSSProperties = {
  backgroundColor: '#0f080b',
  color: '#f4f4f5',
  border: '1px solid #2e1a21',
  borderRadius: '4px',
  padding: '8px 12px',
  fontSize: '11.5px',
  fontFamily: 'monospace',
  cursor: 'pointer',
};

const statTitleStyle: React.CSSProperties = {
  fontSize: '14px',
  fontWeight: 700,
  color: '#fafafa',
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
};

const statSubStyle: React.CSSProperties = {
  fontSize: '12.5px',
  color: '#a1a1aa',
};

const statMetaStyle: React.CSSProperties = {
  fontSize: '11.5px',
  color: '#71717a',
  fontFamily: 'monospace',
};