'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { preloadVoices, speak } from '@/lib/voice';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const JP_LABELS: Record<string, string> = {
  beranda: 'ホーム',
  'Anime API': 'アニメページ',
  'Drama API': 'ドラマページ',
  'Drama China': 'ドラマページ',
  'Komik API': 'コミックページ',
  'Donghua API': 'ドンファページ',
  'Novel API': 'ノベルページ',
  'My Profile': 'プロフィールページ',
  profil: 'プロフィールページ',
  'Admin Panel': '管理ページ',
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

const SIDEBAR_LINKS = [
  { id: 'profile', label: 'My Profile', desc: 'Tentang developer & info akun', href: '/profile', external: false },
  { id: 'projects', label: 'My Projects', desc: 'Lihat semua karya & project', href: '/#projects', external: false },
  { id: 'whatsapp', label: 'WhatsApp Channel', desc: 'Update endpoint & info terbaru', href: 'https://whatsapp.com/channel/GANTI_LINK_KAMU', external: true },
  { id: 'discord', label: 'Discord', desc: 'Gabung komunitas & tanya jawab', href: 'https://discord.gg/9ZtSM43Zf', external: true },
  { id: 'support', label: 'Support KaaLz', desc: 'Dukung pengembangan KaaLz API', href: 'https://saweria.co/GANTI_LINK_KAMU', external: true },
];

type ProviderKey = 'komiku' | 'komikindo' | 'komikcast' | 'shinigami';
type SnippetTab = 'json' | 'curl' | 'fetch' | 'axios' | 'python' | 'php' | 'go';
type ToastType = 'ok' | 'err' | 'info';

interface EndpointItem {
  method: 'GET';
  path: string;
  desc: string;
  tag: 'LIST' | 'SEARCH' | 'DETAIL' | 'CHAPTER' | 'GENRE' | 'INFO' | 'IMAGE';
}

const DOC_GROUPS: {
  id: ProviderKey;
  title: string;
  code: string;
  subtitle: string;
  endpoints: EndpointItem[];
}[] = [
  {
    id: 'komiku',
    title: 'KOMIKU',
    code: 'PRV_01',
    subtitle: 'Komiku · Home, Pustaka, A-Z, Trending, Ranking, Search, Detail & Chapter',
    endpoints: [
      { method: 'GET', path: '/api/komiku/home', desc: 'Data beranda & update komik di Komiku.', tag: 'INFO' },
      { method: 'GET', path: '/api/komiku/pustaka?page=1', desc: 'Daftar komik utama dari route pustaka.', tag: 'LIST' },
      { method: 'GET', path: '/api/komiku/pustaka/a-z?page=1', desc: 'Daftar komik A-Z beserta huruf & pagination.', tag: 'LIST' },
      { method: 'GET', path: '/api/komiku/pustaka/trending?page=1', desc: 'Daftar komik trending di pustaka.', tag: 'LIST' },
      { method: 'GET', path: '/api/komiku/ranking?period=daily', desc: 'Peringkat komik berdasarkan periode.', tag: 'LIST' },
      { method: 'GET', path: '/api/komiku/search?q=maou', desc: 'Pencarian judul komik berdasarkan kata kunci q.', tag: 'SEARCH' },
      {
        method: 'GET',
        path: '/api/komiku/detail?slug=maou-ni-natte-node-dungeon-tsukutte-jingai-musume-to-honobono-suru',
        desc: 'Detail komik, sinopsis, genre, statistik & daftar chapter.',
        tag: 'DETAIL',
      },
      {
        method: 'GET',
        path: '/api/komiku/chapter?slug=maou-ni-natte-node-dungeon-tsukutte-jingai-musume-to-honobono-suru-chapter-1',
        desc: 'Detail chapter, navigasi prev/next & gambar halaman.',
        tag: 'CHAPTER',
      },
    ],
  },
  {
    id: 'komikindo',
    title: 'KOMIKINDO',
    code: 'PRV_02',
    subtitle: 'KomikIndo · Home, Komik, Manga, Manhua, Manhwa, Genres, Search, Detail, Chapters, Read & Image Proxy',
    endpoints: [
      { method: 'GET', path: '/api/komikindo/home', desc: 'Data beranda & update komik terbaru di KomikIndo.', tag: 'INFO' },
      { method: 'GET', path: '/api/komikindo/komik?page=1', desc: 'Daftar semua komik per halaman.', tag: 'LIST' },
      { method: 'GET', path: '/api/komikindo/manga?page=1', desc: 'Daftar komik bertipe Manga.', tag: 'LIST' },
      { method: 'GET', path: '/api/komikindo/manhua?page=1', desc: 'Daftar komik bertipe Manhua.', tag: 'LIST' },
      { method: 'GET', path: '/api/komikindo/manhwa?page=1', desc: 'Daftar komik bertipe Manhwa.', tag: 'LIST' },
      { method: 'GET', path: '/api/komikindo/genres', desc: 'Daftar semua genre yang tersedia di KomikIndo.', tag: 'GENRE' },
      { method: 'GET', path: '/api/komikindo/search?q=isekai', desc: 'Pencarian judul komik berdasarkan kata kunci.', tag: 'SEARCH' },
      {
        method: 'GET',
        path: '/api/komikindo/detail?slug=isekai-nonbiri-nouka',
        desc: 'Detail komik, cover, rating, genre, sinopsis & info lengkap.',
        tag: 'DETAIL',
      },
      {
        method: 'GET',
        path: '/api/komikindo/chapters?slug=isekai-nonbiri-nouka',
        desc: 'Daftar chapter, sinopsis, rating, genre & metadata dari s1.komikindo.ceo.',
        tag: 'CHAPTER',
      },
      {
        method: 'GET',
        path: '/api/komikindo/read?slug=isekai-nonbiri-nouka-chapter-1',
        desc: 'Daftar gambar halaman chapter & navigasi prev/next.',
        tag: 'CHAPTER',
      },
      {
        method: 'GET',
        path: '/api/komikindo/image?url=https://komikindo.to/ki/cover-31396.webp',
        desc: 'Proxy gambar untuk melewati proteksi Referer/hotlink CDN.',
        tag: 'IMAGE',
      },
    ],
  },
  {
    id: 'komikcast',
    title: 'KOMIKCAST',
    code: 'PRV_03',
    subtitle: 'Komikcast · Project, Update, Filter Status/Tipe, Search, Detail & Reader',
    endpoints: [
      { method: 'GET', path: '/api/komikcast/latest?page=1', desc: 'Daftar rilis komik terbaru per halaman.', tag: 'LIST' },
      { method: 'GET', path: '/api/komikcast/popular?page=1', desc: 'Daftar komik populer mingguan/bulanan.', tag: 'LIST' },
      { method: 'GET', path: '/api/komikcast/project?page=1', desc: 'Daftar project garapan terbaru.', tag: 'LIST' },
      { method: 'GET', path: '/api/komikcast/list?type=manhwa&status=ongoing&page=1', desc: 'Filter daftar komik berdasarkan tipe & status.', tag: 'LIST' },
      { method: 'GET', path: '/api/komikcast/genres', desc: 'Daftar semua genre yang tersedia.', tag: 'GENRE' },
      { method: 'GET', path: '/api/komikcast/search?q=solo+leveling', desc: 'Cari judul komik di Komikcast.', tag: 'SEARCH' },
      { method: 'GET', path: '/api/komikcast/detail/solo-leveling', desc: 'Detail komik, rating, sinopsis, & list chapter.', tag: 'DETAIL' },
      { method: 'GET', path: '/api/komikcast/chapter/solo-leveling-chapter-1', desc: 'Semua gambar panel chapter siap render.', tag: 'CHAPTER' },
    ],
  },
  {
    id: 'shinigami',
    title: 'SHINIGAMI',
    code: 'PRV_04',
    subtitle: 'Shinigami · Manhwa & Manhua Fokus, Mirror Update, Search, Detail & Chapter',
    endpoints: [
      { method: 'GET', path: '/api/shinigami/latest?page=1', desc: 'Update chapter terbaru manhwa & manhua.', tag: 'LIST' },
      { method: 'GET', path: '/api/shinigami/popular?page=1', desc: 'Daftar seri populer saat ini.', tag: 'LIST' },
      { method: 'GET', path: '/api/shinigami/mirror?page=1', desc: 'Daftar update mirror terbaru.', tag: 'LIST' },
      { method: 'GET', path: '/api/shinigami/search?q=nano+machine', desc: 'Pencarian judul di Shinigami.', tag: 'SEARCH' },
      { method: 'GET', path: '/api/shinigami/detail/nano-machine', desc: 'Detail lengkap seri, sinopsis, status, & daftar chapter.', tag: 'DETAIL' },
      { method: 'GET', path: '/api/shinigami/chapter/nano-machine-chapter-1', desc: 'Link gambar chapter lengkap & urutan halaman.', tag: 'CHAPTER' },
    ],
  },
];

const QUICK_TESTS = [
  { label: 'Komiku Pustaka', path: '/api/komiku/pustaka?page=1' },
  { label: 'KomikIndo Home', path: '/api/komikindo/home' },
  { label: 'KomikIndo Detail', path: '/api/komikindo/detail?slug=isekai-nonbiri-nouka' },
  { label: 'KomikIndo Read Ch.1', path: '/api/komikindo/read?slug=isekai-nonbiri-nouka-chapter-1' },
];

const RULER_TICKS = Array.from({ length: 41 }, (_, i) => i);

function playMechClick(freq = 620) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

function SidebarIcon({ id, color }: { id: string; color: string }) {
  if (id === 'profile') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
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

export default function KomikApiPage() {
  const router = useRouter();
  const [baseUrl, setBaseUrl] = useState('http://localhost:3000');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [themeId, setThemeId] = useState<string>('crimson');
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [compactMode, setCompactMode] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [toast, setToast] = useState<{ msg: string; type: ToastType; id: number } | null>(null);
  const [serverPing, setServerPing] = useState<number | null>(null);

  const [scratchpad, setScratchpad] = useState('');
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  const [activeProvider, setActiveProvider] = useState<ProviderKey>('komiku');
  const [searchQuery, setSearchQuery] = useState('');
  const [testPath, setTestPath] = useState('/api/komiku/pustaka?page=1');
  const [activeTab, setActiveTab] = useState<SnippetTab>('json');
  const [responseText, setResponseText] = useState(
    '{\n  "info": "Klik tombol SEND atau TRY pada endpoint untuk mengetes API Komik langsung."\n}'
  );
  const [reqStatus, setReqStatus] = useState('IDLE');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [scrollY, setScrollY] = useState(0);
  const [time, setTime] = useState('--:--:--');

  const searchInputRef = useRef<HTMLInputElement>(null);
  const consoleRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  const ACCENT = theme.accent;
  const ACCENT_SOFT = theme.soft;
  const ACCENT_BORDER = theme.border;

  const showToast = (msg: string, type: ToastType = 'info') => {
    setToast({ msg, type, id: Date.now() });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('kaalz_theme');
      if (savedTheme && THEMES.some((t) => t.id === savedTheme)) {
        setThemeId(savedTheme);
      }
      const savedNote = localStorage.getItem('kaalz_scratchpad');
      if (savedNote) setScratchpad(savedNote);
    } catch {
      // abaikan
    }

    const pingStart = performance.now();
    fetch('/api/status')
      .then(() => setServerPing(Math.round(performance.now() - pingStart)))
      .catch(() => setServerPing(null));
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

  const formatPomo = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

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

  useEffect(() => {
    preloadVoices(
      [
        'ページを移動します。',
        'ホームへ移動します。',
        'アニメページへ移動します。',
        'ドラマページへ移動します。',
        'コミックページへ移動します。',
        'プロフィールページへ移動します。',
        '管理ページへ移動します。',
        'リクエストを処理中です。少々お待ちください。',
        'リクエストが成功しました。',
        'リクエストが失敗しました。',
        '申し訳ありません。サーバーに接続できませんでした。',
        'コピーしました。',
        '集中タイマーが終了しました。少し休憩しましょう。',
      ],
      'jp'
    );
  }, []);

  const navigateWithVoice = (href: string, label: string, delaySec = 2) => {
    playMechClick(560);
    setSidebarOpen(false);
    setCmdOpen(false);
    const jpTarget = JP_LABELS[label];
    speak(jpTarget ? `${jpTarget}へ移動します。` : 'ページを移動します。');
    setTimeout(() => {
      router.push(href);
    }, delaySec * 1000);
  };

  useEffect(() => {
    setBaseUrl(window.location.origin);

    const onScroll = () => setScrollY(window.scrollY);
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
      }
    };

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
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearInterval(id);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleCopy = (text: string, key: string) => {
    playMechClick(680);
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showToast('Berhasil disalin ke clipboard!', 'ok');
    speak('コピーしました。');
    setTimeout(() => setCopiedKey(null), 1400);
  };

  const runTest = async (pathOverride?: string) => {
    playMechClick(740);
    const target = (pathOverride ?? testPath).trim();
    if (!target) return;
    if (pathOverride) {
      setTestPath(target);
      consoleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setActiveTab('json');
    setIsLoading(true);
    setReqStatus('FETCHING...');
    speak('リクエストを処理中です。少々お待ちください。');
    const start = performance.now();
    try {
      const res = await fetch(target);
      const ms = Math.round(performance.now() - start);
      const text = await res.text();
      setReqStatus(`HTTP ${res.status} · ${ms}ms`);
      if (res.ok) {
        speak('リクエストが成功しました。');
        showToast(`HTTP ${res.status} · ${ms}ms`, 'ok');
      } else {
        speak('リクエストが失敗しました。');
        showToast(`Request gagal (HTTP ${res.status})`, 'err');
      }
      try {
        setResponseText(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setResponseText(text.slice(0, 4000));
      }
    } catch (err) {
      setReqStatus('ERROR');
      setResponseText(JSON.stringify({ error: String(err) }, null, 2));
      speak('申し訳ありません。サーバーに接続できませんでした。');
      showToast('Gagal terhubung ke server', 'err');
    } finally {
      setIsLoading(false);
    }
  };

  const fullEndpointUrl = `${baseUrl}${testPath}`;
  const activeSnippet = useMemo(() => {
    if (activeTab === 'curl') return `curl -X GET "${fullEndpointUrl}"`;
    if (activeTab === 'fetch') return `const res = await fetch("${fullEndpointUrl}");\nconst data = await res.json();\nconsole.log(data);`;
    if (activeTab === 'axios') return `import axios from "axios";\n\nconst { data } = await axios.get("${fullEndpointUrl}");\nconsole.log(data);`;
    if (activeTab === 'python') return `import requests\n\nres = requests.get("${fullEndpointUrl}")\nprint(res.json())`;
    if (activeTab === 'php') return `<?php\n$ch = curl_init("${fullEndpointUrl}");\ncurl_setopt($ch, CURLOPT_RETURNTRANSFER, true);\n$response = curl_exec($ch);\ncurl_close($ch);\necho $response;`;
    if (activeTab === 'go') return `package main\n\nimport (\n  "fmt"\n  "io"\n  "net/http"\n)\n\nfunc main() {\n  resp, _ := http.Get("${fullEndpointUrl}")\n  defer resp.Body.Close()\n  body, _ := io.ReadAll(resp.Body)\n  fmt.Println(string(body))\n}`;
    return responseText;
  }, [activeTab, fullEndpointUrl, responseText]);

  const highlightedJsonHtml = useMemo(() => {
    if (activeTab !== 'json') return '';
    return highlightJson(activeSnippet, ACCENT);
  }, [activeTab, activeSnippet, ACCENT]);

  const commandItems = useMemo(() => {
    const allEndpoints = DOC_GROUPS.flatMap((g) =>
      g.endpoints.map((ep) => ({
        group: g.title,
        label: ep.path,
        sub: ep.desc,
        action: () => {
          setCmdOpen(false);
          runTest(ep.path);
        },
      }))
    );
    const navs = [
      { group: 'NAVIGASI', label: 'Home / Beranda', sub: '/', action: () => navigateWithVoice('/', 'beranda', 2) },
      { group: 'NAVIGASI', label: 'Anime API', sub: '/anime', action: () => navigateWithVoice('/anime', 'Anime API', 2) },
      { group: 'NAVIGASI', label: 'Drama China', sub: '/drama', action: () => navigateWithVoice('/drama', 'Drama China', 2) },
      { group: 'NAVIGASI', label: 'My Profile', sub: '/profile', action: () => navigateWithVoice('/profile', 'profil', 2) },
    ];
    const themes = THEMES.map((t) => ({
      group: 'TEMA',
      label: `Ganti tema ke ${t.name}`,
      sub: t.accent,
      action: () => {
        changeTheme(t.id);
        setCmdOpen(false);
      },
    }));
    const list = [...allEndpoints, ...navs, ...themes];
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.sub.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [cmdQuery]);

  const rulerOffset = -(scrollY * 0.25) % 240;
  const totalEndpoints = DOC_GROUPS.reduce((sum, g) => sum + g.endpoints.length, 0);
  const toastColor = toast?.type === 'ok' ? '#34d399' : toast?.type === 'err' ? '#ff1f4b' : ACCENT;
  const pingColor = serverPing === null ? '#71717a' : serverPing < 200 ? '#34d399' : serverPing < 600 ? '#fbbf24' : '#ff1f4b';

  const scrollPercent =
    typeof document !== 'undefined'
      ? Math.min(100, Math.max(0, (scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight)) * 100))
      : 0;

  const filteredGroups = DOC_GROUPS.map((g) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return g;
    if (g.id.includes(q) || g.title.toLowerCase().includes(q)) return g;
    return {
      ...g,
      endpoints: g.endpoints.filter(
        (ep) =>
          ep.path.toLowerCase().includes(q) ||
          ep.desc.toLowerCase().includes(q) ||
          ep.tag.toLowerCase().includes(q)
      ),
    };
  }).filter((g) => g.endpoints.length > 0);

  return (
    <div
      onMouseMove={(e) => {
        setMousePos({ x: e.clientX, y: e.clientY });
        document.documentElement.style.setProperty('--mx', `${e.clientX}px`);
        document.documentElement.style.setProperty('--my', `${e.clientY}px`);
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
        paddingBottom: '80px',
      }}
    >
      {/* CRT Overlay & Ambient Orbs */}
      {!zenMode && (
        <>
          <div className="crt-overlay" aria-hidden="true" />
          <div className="bg-orb" aria-hidden="true" style={{ top: '12vh', left: '-80px', backgroundColor: ACCENT }} />
          <div className="bg-orb" aria-hidden="true" style={{ bottom: '8vh', right: '-80px', backgroundColor: ACCENT, animationDelay: '-4.5s' }} />
        </>
      )}

      {/* Toast Notification */}
      {toast && (
        <div key={toast.id} className="hud-toast" style={{ '--toast-color': toastColor } as React.CSSProperties}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', padding: '10px 14px', fontFamily: MONO }}>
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
              <span style={{ fontSize: '12px', color: '#fafafa', fontWeight: 600 }}>{toast.msg}</span>
            </div>
            <button type="button" onClick={() => setToast(null)} style={{ background: 'none', border: 'none', color: '#71717a', cursor: 'pointer', fontSize: '16px', lineHeight: 1, padding: 0 }}>
              ×
            </button>
          </div>
          <div className="hud-toast-bar" />
        </div>
      )}

      {/* Modal Keyboard Shortcuts */}
      {shortcutsOpen && (
        <div onClick={() => setShortcutsOpen(false)} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)', zIndex: 88, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: '420px', backgroundColor: '#140a0e', border: `1px solid ${ACCENT_BORDER}`, borderRadius: '10px', padding: '20px', boxShadow: '0 24px 60px rgba(0,0,0,0.8)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: '14px', color: '#fafafa' }}>KEYBOARD_SHORTCUTS</span>
              <button type="button" onClick={() => setShortcutsOpen(false)} style={hudMiniBtn}>ESC</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontFamily: MONO, fontSize: '12px' }}>
              {[
                { key: 'Ctrl + K', desc: 'Buka Command Palette' },
                { key: '?', desc: 'Buka daftar shortcut ini' },
                { key: 'Enter', desc: 'Kirim request API dari input' },
                { key: 'ESC', desc: 'Tutup modal / sidebar / menu' },
              ].map((s) => (
                <div key={s.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #2e1a21', paddingBottom: '8px' }}>
                  <span style={{ color: '#a1a1aa' }}>{s.desc}</span>
                  <kbd style={{ backgroundColor: '#1f1116', border: `1px solid ${ACCENT_BORDER}`, color: ACCENT, padding: '2px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 700 }}>{s.key}</kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Command Palette (Ctrl + K) */}
      {cmdOpen && (
        <div onClick={() => setCmdOpen(false)} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(4px)', zIndex: 80, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '12vh 16px 16px' }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', maxWidth: '540px', backgroundColor: '#140a0e', border: `1px solid ${ACCENT_BORDER}`, borderRadius: '10px', overflow: 'hidden', boxShadow: '0 24px 60px rgba(0,0,0,0.75)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', borderBottom: '1px solid #2e1a21' }}>
              <span style={{ fontSize: '12px', fontFamily: MONO, color: ACCENT, fontWeight: 700 }}>&gt;_</span>
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Cari endpoint komik, navigasi, atau tema..."
                style={{ flex: 1, background: 'transparent', border: 'none', color: '#fafafa', fontSize: '13.5px', fontFamily: MONO, outline: 'none' }}
              />
              <button type="button" onClick={() => setCmdOpen(false)} style={hudMiniBtn}>ESC</button>
            </div>
            <div className="hud-scroll" style={{ maxHeight: '340px', overflowY: 'auto', padding: '8px' }}>
              {commandItems.map((item, idx) => (
                <button key={`${item.group}-${idx}`} type="button" onClick={item.action} className="cmd-row">
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px', minWidth: 0 }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#fafafa' }}>{item.label}</span>
                    <span style={{ fontSize: '11px', color: '#71717a', fontFamily: MONO }}>{item.sub}</span>
                  </div>
                  <span style={{ fontSize: '9.5px', fontFamily: MONO, fontWeight: 700, color: ACCENT, backgroundColor: ACCENT_SOFT, border: `1px solid ${ACCENT_BORDER}`, padding: '2px 6px', borderRadius: '3px' }}>
                    {item.group}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Overlay Gelap Saat Sidebar Dibuka */}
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
          boxShadow: sidebarOpen ? '12px 0 40px rgba(0,0,0,0.6)' : 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px', borderBottom: '1px solid #2e1a21' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img src="/img/KaaLzLogo.png" alt="KaaLz API Logo" width={28} height={28} style={{ borderRadius: '6px', objectFit: 'cover', border: `1px solid ${ACCENT_BORDER}` }} />
            <span style={{ fontWeight: 800, fontSize: '15px', fontFamily: MONO, color: '#fafafa' }}>KaaLz API</span>
          </div>
          <button onClick={() => setSidebarOpen(false)} aria-label="Tutup sidebar" style={{ backgroundColor: '#1f1116', color: '#a1a1aa', border: '1px solid #2e1a21', borderRadius: '4px', width: '28px', height: '28px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '16px', lineHeight: 1 }}>
            ×
          </button>
        </div>

        <div className="hud-scroll" style={{ padding: '16px 14px', flex: 1, overflowY: 'auto' }}>
          <div style={{ fontSize: '10.5px', fontFamily: MONO, color: '#71717a', letterSpacing: '0.08em', padding: '0 8px 10px' }}>// MENU_UTAMA</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {SIDEBAR_LINKS.map((item) => {
              const isHighlight = item.id === 'support' || item.id === 'profile' || item.id === 'projects';
              const content = (
                <>
                  <div style={{ width: '34px', height: '34px', borderRadius: '6px', backgroundColor: '#1f1116', border: '1px solid #2e1a21', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <SidebarIcon id={item.id} color={isHighlight ? ACCENT : '#f4f4f5'} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                    <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#fafafa' }}>{item.label}</span>
                    <span style={{ fontSize: '11.5px', color: '#71717a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.desc}</span>
                  </div>
                </>
              );

              if (item.external) {
                return (
                  <a key={item.id} href={item.href} target="_blank" rel="noopener noreferrer" className="sidebar-item" onClick={() => setSidebarOpen(false)}>
                    {content}
                  </a>
                );
              }
              return (
                <button key={item.id} type="button" className="sidebar-item" onClick={() => navigateWithVoice(item.href, item.label, 2)} style={{ width: '100%', textAlign: 'left', backgroundColor: 'transparent', cursor: 'pointer' }}>
                  {content}
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid #2e1a21' }}>
            <div style={{ fontSize: '10.5px', fontFamily: MONO, color: '#71717a', letterSpacing: '0.08em', padding: '0 8px 8px' }}>// FOCUS_TIMER</div>
            <div style={{ margin: '0 8px', padding: '10px', backgroundColor: '#0f080b', border: '1px solid #2e1a21', borderRadius: '6px', textAlign: 'center' }}>
              <div style={{ fontSize: '20px', fontWeight: 800, fontFamily: MONO, color: ACCENT, marginBottom: '8px' }}>{formatPomo(pomoSec)}</div>
              <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                <button type="button" onClick={() => setPomoRunning((p) => !p)} style={hudMiniBtn}>{pomoRunning ? 'PAUSE' : 'START'}</button>
                <button type="button" onClick={() => { setPomoRunning(false); setPomoSec(25 * 60); }} style={hudMiniBtn}>RESET</button>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid #2e1a21' }}>
            <div style={{ fontSize: '10.5px', fontFamily: MONO, color: '#71717a', letterSpacing: '0.08em', padding: '0 8px 8px' }}>// SCRATCHPAD</div>
            <div style={{ padding: '0 8px' }}>
              <textarea
                value={scratchpad}
                onChange={(e) => handleScratchpadChange(e.target.value)}
                placeholder="Catatan cepat endpoint / JSON..."
                rows={4}
                style={{ width: '100%', backgroundColor: '#0f080b', border: '1px solid #2e1a21', borderRadius: '6px', padding: '8px', color: '#fafafa', fontSize: '11.5px', fontFamily: MONO, outline: 'none', resize: 'vertical' }}
              />
            </div>
          </div>
        </div>

        <div style={{ padding: '12px 18px', borderTop: '1px solid #2e1a21', fontSize: '11px', fontFamily: MONO, color: '#71717a', display: 'flex', justifyContent: 'space-between' }}>
          <span>STATUS: ONLINE</span>
          <span onClick={() => navigateWithVoice('/admin', 'Admin Panel', 1)} style={{ color: ACCENT, cursor: 'default', userSelect: 'none' }}>v4.1</span>
        </div>
      </aside>

      {/* Penggaris Vertikal Kiri & Kanan */}
      {!zenMode && (
        <>
          <div className="hud-ruler hud-ruler-left" aria-hidden="true">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', transform: `translateY(${rulerOffset}px)`, transition: 'transform 0.08s linear' }}>
              {RULER_TICKS.map((t) => (
                <div key={t} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: t % 5 === 0 ? '14px' : '7px', height: '1px', backgroundColor: t % 5 === 0 ? ACCENT_BORDER : 'rgba(255, 255, 255, 0.16)' }} />
                  {t % 5 === 0 && <span style={{ fontSize: '9px', color: '#a1a1aa', fontFamily: 'monospace' }}>{String(t * 10 + Math.floor(scrollY / 10)).padStart(3, '0')}</span>}
                </div>
              ))}
            </div>
            <div style={{ position: 'fixed', left: 0, top: `${mousePos.y}px`, width: '22px', height: '2px', backgroundColor: ACCENT, transform: 'translateY(-1px)', transition: 'top 0.04s linear' }} />
          </div>

          <div className="hud-ruler hud-ruler-right" aria-hidden="true">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', transform: `translateY(${rulerOffset}px)`, transition: 'transform 0.08s linear' }}>
              {RULER_TICKS.map((t) => (
                <div key={t} style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                  {t % 5 === 0 && <span style={{ fontSize: '9px', color: '#a1a1aa', fontFamily: 'monospace' }}>{String(t * 10 + Math.floor(scrollY / 10)).padStart(3, '0')}</span>}
                  <span style={{ width: t % 5 === 0 ? '14px' : '7px', height: '1px', backgroundColor: t % 5 === 0 ? ACCENT_BORDER : 'rgba(255, 255, 255, 0.16)' }} />
                </div>
              ))}
            </div>
            <div style={{ position: 'fixed', right: 0, top: `${mousePos.y}px`, width: '22px', height: '2px', backgroundColor: ACCENT, transform: 'translateY(-1px)', transition: 'top 0.04s linear' }} />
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
          position: fixed; inset: 0; pointer-events: none; z-index: 90;
          background: repeating-linear-gradient(0deg, rgba(0,0,0,0.14) 0px, rgba(0,0,0,0.14) 1px, transparent 1px, transparent 3px);
          opacity: 0.35;
        }
        @keyframes floatOrb {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(24px, -18px) scale(1.12); }
        }
        .bg-orb {
          position: fixed; width: 340px; height: 340px; border-radius: 999px;
          filter: blur(95px); opacity: 0.12; pointer-events: none; z-index: 0;
          animation: floatOrb 9s ease-in-out infinite;
        }
        @keyframes glitchSkew {
          0% { transform: translate(0); text-shadow: 0 0 0 transparent; }
          20% { transform: translate(-2px, 1px); text-shadow: 2px 0 ${ACCENT}, -2px 0 #06b6d4; }
          40% { transform: translate(2px, -1px); text-shadow: -2px 0 ${ACCENT}, 2px 0 #06b6d4; }
          60% { transform: translate(-1px, 0); text-shadow: 1px 0 ${ACCENT}; }
          100% { transform: translate(0); text-shadow: 0 0 0 transparent; }
        }
        .glitch-hover:hover { animation: glitchSkew 0.35s linear; }
        @keyframes pulseDot {
          0% { box-shadow: 0 0 0 0 ${ACCENT}; }
          70% { box-shadow: 0 0 0 7px rgba(0, 0, 0, 0); }
          100% { box-shadow: 0 0 0 0 rgba(0, 0, 0, 0); }
        }
        @keyframes revealUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes scanLine {
          0% { top: -10%; opacity: 0; }
          15% { opacity: 0.55; }
          85% { opacity: 0.55; }
          100% { top: 110%; opacity: 0; }
        }
        @keyframes toastIn {
          from { opacity: 0; transform: translate(-50%, 24px) scale(0.96); }
          to { opacity: 1; transform: translate(-50%, 0) scale(1); }
        }
        @keyframes toastProgress {
          from { width: 100%; }
          to { width: 0%; }
        }
        .hud-toast {
          position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); z-index: 95;
          min-width: 240px; max-width: 90vw; background: rgba(20, 10, 14, 0.95);
          backdrop-filter: blur(12px); border: 1px solid var(--toast-color, ${ACCENT});
          border-radius: 8px; overflow: hidden; box-shadow: 0 16px 38px rgba(0,0,0,0.72);
          animation: toastIn 0.28s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        .hud-toast-bar { height: 2.5px; background: var(--toast-color, ${ACCENT}); animation: toastProgress 2.6s linear forwards; }
        .sidebar-item {
          display: flex; align-items: center; gap: 12px; padding: 10px 10px;
          border-radius: 6px; border: 1px solid transparent; text-decoration: none;
          transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
        }
        .sidebar-item:hover { background-color: #1f1116; border-color: ${ACCENT_BORDER}; transform: translateX(3px); }
        .cmd-row {
          width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 12px;
          padding: 10px 12px; border-radius: 6px; background: transparent; border: 1px solid transparent;
          cursor: pointer; text-align: left; transition: background-color 0.15s ease, border-color 0.15s ease;
        }
        .cmd-row:hover { background-color: #1f1116; border-color: ${ACCENT_BORDER}; }
        .hud-ruler { position: fixed; top: 64px; bottom: 24px; width: 48px; overflow: hidden; pointer-events: none; z-index: 5; }
        .hud-ruler-left { left: 8px; }
        .hud-ruler-right { right: 8px; }
        @media (max-width: 1180px) { .hud-ruler { display: none; } }
        .visor-corner { position: fixed; width: 18px; height: 18px; pointer-events: none; z-index: 15; border-color: ${ACCENT_BORDER}; border-style: solid; border-width: 0; }
        .visor-tl { top: 68px; left: 10px; border-top-width: 1.5px; border-left-width: 1.5px; }
        .visor-tr { top: 68px; right: 10px; border-top-width: 1.5px; border-right-width: 1.5px; }
        .visor-bl { bottom: 10px; left: 10px; border-bottom-width: 1.5px; border-left-width: 1.5px; }
        .visor-br { bottom: 10px; right: 10px; border-bottom-width: 1.5px; border-right-width: 1.5px; }
        .scan-bar { position: absolute; left: 0; right: 0; height: 1.5px; background: linear-gradient(90deg, transparent, ${ACCENT}, transparent); pointer-events: none; animation: scanLine 4.5s linear infinite; }
        .hud-bracket { position: absolute; width: 10px; height: 10px; border-color: ${ACCENT}; border-style: solid; border-width: 0; pointer-events: none; }
        .live-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: ${ACCENT}; margin-right: 7px; animation: pulseDot 2s infinite; }
        .fade-up { opacity: 0; animation: revealUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .hud-row { transition: background-color 0.16s ease, padding-left 0.16s ease; }
        .hud-row:hover { background-color: ${ACCENT_SOFT}; padding-left: 24px !important; }
        .hud-btn { transition: transform 0.15s ease, border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease; }
        .hud-btn:hover { transform: translateY(-1px); border-color: ${ACCENT} !important; box-shadow: 0 0 12px ${ACCENT_SOFT}; }
        .hud-scroll { scrollbar-width: thin; scrollbar-color: ${ACCENT_BORDER} #0f080b; }
        .hud-scroll::-webkit-scrollbar { width: 6px; height: 6px; }
        .hud-scroll::-webkit-scrollbar-track { background: #0f080b; border-left: 1px solid #2e1a21; }
        .hud-scroll::-webkit-scrollbar-thumb { background: ${ACCENT_BORDER}; border-radius: 3px; }
        .hud-scroll::-webkit-scrollbar-thumb:hover { background: ${ACCENT}; }
        .hud-scroll::-webkit-scrollbar-corner { background: #0f080b; }
      `}</style>

      {/* Top Navbar */}
      <header style={{ position: 'sticky', top: 0, zIndex: 20, backgroundColor: 'rgba(15, 8, 11, 0.92)', backdropFilter: 'blur(10px)', borderBottom: '1px solid #2e1a21' }}>
        <div style={{ maxWidth: '1080px', margin: '0 auto', padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={() => { playMechClick(540); setSidebarOpen(true); }}
              aria-label="Buka sidebar"
              style={{ backgroundColor: '#1f1116', border: '1px solid #2e1a21', borderRadius: '5px', width: '34px', height: '34px', display: 'inline-flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', cursor: 'pointer' }}
            >
              <span style={{ width: '16px', height: '1.5px', backgroundColor: '#fafafa' }} />
              <span style={{ width: '16px', height: '1.5px', backgroundColor: ACCENT }} />
              <span style={{ width: '16px', height: '1.5px', backgroundColor: '#fafafa' }} />
            </button>

            <Link
              href="/"
              className="glitch-hover"
              style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none', color: '#fafafa', fontWeight: 800, fontSize: '16px', letterSpacing: '0.03em', fontFamily: MONO }}
            >
              <img src="/img/KaaLzLogo.png" alt="KaaLz API Logo" width={32} height={32} style={{ borderRadius: '6px', objectFit: 'cover', border: `1px solid ${ACCENT_BORDER}` }} />
              KaaLz API
            </Link>
          </div>

          <nav style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontFamily: MONO, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => {
                playMechClick(610);
                setCompactMode((prev) => !prev);
                showToast(!compactMode ? 'Tampilan Padat aktif' : 'Tampilan Lega aktif', 'info');
              }}
              style={{ backgroundColor: compactMode ? ACCENT_SOFT : '#1f1116', border: `1px solid ${compactMode ? ACCENT : '#2e1a21'}`, borderRadius: '4px', padding: '4px 8px', color: compactMode ? '#fafafa' : '#a1a1aa', fontSize: '11px', fontFamily: MONO, cursor: 'pointer' }}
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
              style={{ backgroundColor: zenMode ? ACCENT_SOFT : '#1f1116', border: `1px solid ${zenMode ? ACCENT : '#2e1a21'}`, borderRadius: '4px', padding: '4px 9px', color: zenMode ? '#fafafa' : '#a1a1aa', fontSize: '11px', fontFamily: MONO, cursor: 'pointer' }}
            >
              ZEN
            </button>

            <div style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => { playMechClick(640); setThemeMenuOpen((prev) => !prev); }}
                style={{ backgroundColor: '#1f1116', border: `1px solid ${ACCENT_BORDER}`, borderRadius: '4px', padding: '4px 10px', color: '#fafafa', fontSize: '11px', fontFamily: MONO, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <span style={{ width: '8px', height: '8px', borderRadius: '999px', backgroundColor: ACCENT }} />
                TEMA
              </button>
              {themeMenuOpen && (
                <div style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, backgroundColor: '#140a0e', border: `1px solid ${ACCENT_BORDER}`, borderRadius: '6px', padding: '6px', display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '130px', boxShadow: '0 12px 30px rgba(0,0,0,0.7)', zIndex: 60 }}>
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => changeTheme(t.id)}
                      style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 8px', borderRadius: '4px', border: 'none', backgroundColor: themeId === t.id ? '#1f1116' : 'transparent', color: themeId === t.id ? '#fafafa' : '#a1a1aa', fontSize: '11.5px', fontFamily: MONO, cursor: 'pointer', textAlign: 'left' }}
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
              style={{ backgroundColor: '#1f1116', border: '1px solid #2e1a21', borderRadius: '4px', padding: '4px 8px', color: '#a1a1aa', fontSize: '11px', fontFamily: MONO, cursor: 'pointer' }}
            >
              ?
            </button>

            <button
              type="button"
              onClick={() => { playMechClick(680); setCmdOpen(true); }}
              style={{ backgroundColor: '#1f1116', border: '1px solid #2e1a21', borderRadius: '4px', padding: '4px 10px', color: '#a1a1aa', fontSize: '11px', fontFamily: MONO, cursor: 'pointer' }}
            >
              ⌘/Ctrl+K
            </button>

            <button type="button" onClick={() => navigateWithVoice('/anime', 'Anime API', 2)} style={navLinkBtnStyle}>ANIME</button>
            <button type="button" onClick={() => navigateWithVoice('/drama', 'Drama China', 2)} style={navLinkBtnStyle}>DRAMA</button>
            <span style={{ color: ACCENT, fontWeight: 700, fontSize: '13px' }}>KOMIK</span>
            <Link href="/#music-player" style={{ color: '#a1a1aa', textDecoration: 'none' }}>MUSIC</Link>
            <span
              style={{ fontSize: '11px', color: '#f4f4f5', backgroundColor: '#1f1116', border: `1px solid ${ACCENT_BORDER}`, padding: '4px 10px', borderRadius: '4px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              title="Server ping"
            >
              <span className="live-dot" style={{ marginRight: 0, background: pingColor }} />
              {serverPing !== null ? `${serverPing}ms` : 'ONLINE'}
            </span>
          </nav>
        </div>
      </header>

      {/* Scroll Progress Bar Neon */}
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

      {/* Watermark Background Gaya Anime / SCP */}
      {!zenMode && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            right: '-20px',
            top: '22vh',
            writingMode: 'vertical-rl',
            fontFamily: MONO,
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

      <main className="fade-up" style={{ position: 'relative', zIndex: 1, maxWidth: '1080px', margin: '0 auto', padding: '22px 28px 0', display: 'flex', flexDirection: 'column', gap: compactMode ? '18px' : '26px' }}>
        {/* Telemetry Strip */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: MONO, fontSize: '11px', color: '#a1a1aa', borderBottom: '1px solid #2e1a21', paddingBottom: '10px', letterSpacing: '0.06em', flexWrap: 'wrap', gap: '8px' }}>
          <span>SYS // KOMIK_API_HUD [{theme.name.toUpperCase()}]</span>
          <span>
            X:{String(mousePos.x).padStart(4, '0')} &nbsp;|&nbsp; Y:{String(mousePos.y).padStart(4, '0')} &nbsp;|&nbsp; SCR:{String(Math.round(scrollY)).padStart(4, '0')}
          </span>
          <span>{time} WIB</span>
        </div>

        {/* Hero & Live Tester */}
        <section ref={consoleRef} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '28px', alignItems: 'center', padding: '10px 0 6px' }}>
          <div>
            <div style={{ display: 'inline-block', fontFamily: MONO, fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em', color: ACCENT, border: `1px solid ${ACCENT_BORDER}`, backgroundColor: ACCENT_SOFT, padding: '4px 10px', borderRadius: '4px', marginBottom: '16px' }}>
              KAALZ_KOMIK_GATEWAY
            </div>

            <h1 className="glitch-hover" style={{ margin: '0 0 14px', fontSize: 'clamp(32px, 4.5vw, 48px)', fontWeight: 800, lineHeight: 1.08, letterSpacing: '-0.02em' }}>
              Endpoint Komik
              <br />
              <span style={{ color: ACCENT }}>Siap Pakai.</span>
            </h1>

            <p style={{ margin: '0 0 20px', fontSize: '14px', lineHeight: 1.7, color: '#a1a1aa', maxWidth: '460px' }}>
              {DOC_GROUPS.length} provider · {totalEndpoints} endpoint aktif. Mendukung manga, manhwa, dan manhua lengkap
              dari home, pustaka, a-z, trending, ranking, pencarian, detail seri, hingga chapter.
            </p>

            <div style={{ fontFamily: MONO, fontSize: '10.5px', letterSpacing: '0.08em', color: '#71717a', marginBottom: '10px' }}>
              COBA CEPAT:
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {QUICK_TESTS.map((qt) => {
                const active = testPath === qt.path;
                return (
                  <button
                    key={qt.path}
                    className="hud-btn"
                    onClick={() => runTest(qt.path)}
                    style={{ fontFamily: MONO, fontSize: '11.5px', padding: '8px 12px', borderRadius: '4px', cursor: 'pointer', border: active ? `1px solid ${ACCENT}` : '1px solid #2e1a21', backgroundColor: active ? ACCENT_SOFT : '#170d11', color: active ? '#fafafa' : '#d4d4d8' }}
                  >
                    {qt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ position: 'relative', backgroundColor: '#170d11', border: '1px solid #2e1a21', borderRadius: '6px', padding: compactMode ? '14px' : '18px', overflow: 'hidden' }}>
            <div className="scan-bar" />
            <CornerBrackets accent={ACCENT} />

            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
              <span style={{ fontFamily: MONO, fontSize: '11px', fontWeight: 700, color: ACCENT, border: `1px solid ${ACCENT_BORDER}`, backgroundColor: ACCENT_SOFT, padding: '0 10px', borderRadius: '4px', display: 'inline-flex', alignItems: 'center' }}>
                GET
              </span>
              <input
                type="text"
                value={testPath}
                onChange={(e) => setTestPath(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && runTest()}
                style={{ flex: 1, minWidth: 0, backgroundColor: '#0f080b', border: '1px solid #2e1a21', borderRadius: '4px', color: '#f4f4f5', fontFamily: MONO, fontSize: '12px', padding: '9px 10px', outline: 'none' }}
              />
              <button
                className="hud-btn"
                onClick={() => runTest()}
                disabled={isLoading}
                style={{ backgroundColor: ACCENT, color: '#fff', border: 'none', borderRadius: '4px', fontFamily: MONO, fontWeight: 800, fontSize: '12px', padding: '0 18px', cursor: 'pointer', opacity: isLoading ? 0.7 : 1 }}
              >
                {isLoading ? '...' : 'SEND'}
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0 10px', borderBottom: '1px solid #2e1a21', flexWrap: 'wrap', gap: '6px' }}>
              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                {(['json', 'curl', 'fetch', 'axios', 'python', 'php', 'go'] as SnippetTab[]).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => { playMechClick(560); setActiveTab(tab); }}
                    style={{ ...hudMiniBtn, borderColor: activeTab === tab ? ACCENT : '#2e1a21', backgroundColor: activeTab === tab ? ACCENT_SOFT : '#140a0e', color: activeTab === tab ? '#fafafa' : '#a1a1aa', padding: '3px 7px', fontSize: '10px' }}
                  >
                    {tab.toUpperCase()}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <span style={{ fontFamily: MONO, fontSize: '10px', color: reqStatus.startsWith('HTTP 2') ? '#34d399' : '#a1a1aa' }}>{reqStatus}</span>
                <button className="hud-btn" onClick={() => handleCopy(fullEndpointUrl, 'console-url')} style={hudMiniBtn}>
                  {copiedKey === 'console-url' ? 'OK' : 'URL'}
                </button>
                <button className="hud-btn" onClick={() => handleCopy(activeSnippet, 'console-code')} style={hudMiniBtn}>
                  {copiedKey === 'console-code' ? 'OK' : 'COPY'}
                </button>
              </div>
            </div>

            {activeTab === 'json' ? (
              <pre
                className="hud-scroll"
                style={{ margin: '10px 0 0', padding: '12px', backgroundColor: '#0f080b', border: '1px solid #2e1a21', borderRadius: '4px', fontFamily: MONO, fontSize: '11.5px', lineHeight: 1.55, height: '200px', overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
                dangerouslySetInnerHTML={{ __html: highlightedJsonHtml }}
              />
            ) : (
              <pre
                className="hud-scroll"
                style={{ margin: '10px 0 0', padding: '12px', backgroundColor: '#0f080b', border: '1px solid #2e1a21', borderRadius: '4px', fontFamily: MONO, fontSize: '11.5px', lineHeight: 1.55, color: '#e4e4e7', height: '200px', overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}
              >
                {activeSnippet}
              </pre>
            )}
          </div>
        </section>

        {/* Info Cards */}
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
          <HudInfoCard label="BASE URL" value={baseUrl} accent={ACCENT} isAccent />
          <HudInfoCard label="RATE LIMIT" value="60 req / mnt · 3× warn" accent={ACCENT} />
          <HudInfoCard label="TOTAL ENDPOINT" value={`${totalEndpoints} GET routes`} accent={ACCENT} />
          <HudInfoCard label="PROVIDERS" value={`${DOC_GROUPS.length} active nodes`} accent={ACCENT} />
        </section>

        {/* Filter Bar */}
        <section style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {(['komiku', 'komikindo', 'komikcast', 'shinigami'] as ProviderKey[]).map((p) => {
              const active = activeProvider === p && !searchQuery;
              return (
                <button
                  key={p}
                  className="hud-btn"
                  onClick={() => {
                    playMechClick(560);
                    setActiveProvider(p);
                    setSearchQuery('');
                  }}
                  style={{ fontFamily: MONO, fontSize: '11.5px', letterSpacing: '0.06em', padding: '7px 14px', borderRadius: '4px', cursor: 'pointer', textTransform: 'uppercase', border: active ? `1px solid ${ACCENT}` : '1px solid #2e1a21', backgroundColor: active ? ACCENT_SOFT : '#170d11', color: active ? '#fafafa' : '#a1a1aa' }}
                >
                  {p}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', backgroundColor: '#170d11', border: '1px solid #2e1a21', borderRadius: '4px', padding: '7px 12px', minWidth: '280px', flex: '0 1 380px' }}>
            <span style={{ fontFamily: MONO, fontSize: '11px', color: ACCENT }}>&gt;</span>
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="filter path / tag"
              style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: '#f4f4f5', fontFamily: MONO, fontSize: '12px' }}
            />
          </div>
        </section>

        {/* Endpoint Groups */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: compactMode ? '14px' : '20px' }}>
          {filteredGroups.map((group) => (
            <div key={group.id} style={{ position: 'relative', backgroundColor: '#170d11', border: '1px solid #2e1a21', borderRadius: '6px', overflow: 'hidden' }}>
              <CornerBrackets accent={ACCENT} />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '13px 18px', borderBottom: '1px solid #2e1a21', backgroundColor: '#140a0e', flexWrap: 'wrap', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontFamily: MONO, fontSize: '10.5px', color: ACCENT, backgroundColor: ACCENT_SOFT, border: `1px solid ${ACCENT_BORDER}`, borderRadius: '3px', padding: '2px 6px' }}>
                    {group.code}
                  </span>
                  <h2 style={{ margin: 0, fontFamily: MONO, fontSize: '14px', fontWeight: 800, letterSpacing: '0.06em' }}>
                    {group.title}
                  </h2>
                  <span style={{ fontSize: '12px', color: '#71717a' }}>{group.subtitle}</span>
                </div>
                <span style={{ fontFamily: MONO, fontSize: '11px', color: '#a1a1aa' }}>
                  {group.endpoints.length} ROUTES
                </span>
              </div>

              <div>
                {group.endpoints.map((ep, idx) => {
                  const fullUrl = `${baseUrl}${ep.path}`;
                  const isLast = idx === group.endpoints.length - 1;
                  return (
                    <div
                      key={ep.path}
                      className="hud-row"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: compactMode ? '9px 16px' : '12px 18px', borderBottom: isLast ? 'none' : '1px solid #2e1a21', flexWrap: 'wrap' }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1, minWidth: '240px' }}>
                        <span style={{ fontFamily: MONO, fontSize: '10px', fontWeight: 700, color: '#34d399', border: '1px solid rgba(52,211,153,0.35)', backgroundColor: 'rgba(52,211,153,0.08)', borderRadius: '3px', padding: '2px 6px' }}>
                          {ep.method}
                        </span>
                        <span style={{ fontFamily: MONO, fontSize: '9.5px', color: ACCENT, border: `1px solid ${ACCENT_BORDER}`, borderRadius: '3px', padding: '2px 6px' }}>
                          {ep.tag}
                        </span>
                        <code style={{ fontFamily: MONO, fontSize: '12.5px', color: '#f4f4f5', wordBreak: 'break-all' }}>
                          {ep.path}
                        </code>
                        <span style={{ fontSize: '12px', color: '#71717a' }}>{ep.desc}</span>
                      </div>

                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button className="hud-btn" onClick={() => runTest(ep.path)} style={{ ...hudTryBtn, backgroundColor: ACCENT }}>
                          TRY
                        </button>
                        <button className="hud-btn" onClick={() => handleCopy(fullUrl, `ep-${ep.path}`)} style={hudMiniBtn}>
                          {copiedKey === `ep-${ep.path}` ? 'OK' : 'COPY'}
                        </button>
                        <a href={ep.path} target="_blank" rel="noopener noreferrer" className="hud-btn" style={{ ...hudMiniBtn, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>
                          ↗
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </section>

        {/* Footer */}
        <footer
          style={{
            borderTop: '1px solid #2e1a21',
            paddingTop: '20px',
            marginTop: '10px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: '12px',
            fontSize: '11.5px',
            fontFamily: MONO,
            color: '#71717a',
          }}
        >
          <span>© 2026 KaaLz API</span>
          <span>JSON • {time} WIB</span>
        </footer>
      </main>
    </div>
  );
}

function CornerBrackets({ accent }: { accent: string }) {
  return (
    <>
      <span className="hud-bracket" style={{ top: 0, left: 0, borderTopWidth: '2px', borderLeftWidth: '2px', borderColor: accent }} />
      <span className="hud-bracket" style={{ top: 0, right: 0, borderTopWidth: '2px', borderRightWidth: '2px', borderColor: accent }} />
      <span className="hud-bracket" style={{ bottom: 0, left: 0, borderBottomWidth: '2px', borderLeftWidth: '2px', borderColor: accent }} />
      <span className="hud-bracket" style={{ bottom: 0, right: 0, borderBottomWidth: '2px', borderRightWidth: '2px', borderColor: accent }} />
    </>
  );
}

function HudInfoCard({ label, value, accent, isAccent }: { label: string; value: string; accent: string; isAccent?: boolean }) {
  return (
    <div style={{ position: 'relative', backgroundColor: '#170d11', border: '1px solid #2e1a21', borderRadius: '6px', padding: '12px 14px', fontFamily: MONO }}>
      <CornerBrackets accent={accent} />
      <div style={{ fontSize: '10px', color: '#71717a', letterSpacing: '0.08em', marginBottom: '4px' }}>
        {label}
      </div>
      <div style={{ fontSize: '12.5px', fontWeight: 700, color: isAccent ? accent : '#f4f4f5', wordBreak: 'break-all' }}>
        {value}
      </div>
    </div>
  );
}

const navLinkBtnStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  color: '#a1a1aa',
  cursor: 'pointer',
  fontFamily: MONO,
  fontSize: '13px',
  padding: 0,
};

const hudMiniBtn: React.CSSProperties = {
  fontFamily: MONO,
  fontSize: '10.5px',
  color: '#d4d4d8',
  backgroundColor: '#140a0e',
  border: '1px solid #2e1a21',
  borderRadius: '4px',
  padding: '4px 9px',
  cursor: 'pointer',
};

const hudTryBtn: React.CSSProperties = {
  fontFamily: MONO,
  fontSize: '10.5px',
  fontWeight: 700,
  color: '#fff',
  border: 'none',
  borderRadius: '4px',
  padding: '4px 10px',
  cursor: 'pointer',
};