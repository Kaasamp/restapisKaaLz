// app/admin/page.tsx
'use client';

import Link from 'next/link';
import { useState } from 'react';

interface RequestLog {
  time: string;
  ip: string;
  endpoint: string;
  status: number;
  ms: number;
}

export default function AdminPage() {
  const [password, setPassword] = useState('');
  const [loggedIn, setLoggedIn] = useState(false);
  const [ips, setIps] = useState<string[]>([]);
  const [logs, setLogs] = useState<RequestLog[]>([]);
  const [newIp, setNewIp] = useState('');
  const [msg, setMsg] = useState('');

  const loadData = async (pw: string) => {
    const res = await fetch('/api/admin/whitelist', {
      headers: { 'x-admin-password': pw },
    });
    if (!res.ok) {
      setMsg('Password salah!');
      return;
    }
    const data = await res.json();
    setIps(data.ips || []);
    setLogs(data.logs || []);
    setLoggedIn(true);
    setMsg('');
  };

  const handleAdd = async () => {
    if (!newIp.trim()) return;
    const res = await fetch('/api/admin/whitelist', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-password': password,
      },
      body: JSON.stringify({ ip: newIp.trim() }),
    });
    const data = await res.json();
    if (res.ok) {
      setIps(data.ips || []);
      setNewIp('');
      setMsg('IP ditambahkan ke whitelist!');
    }
  };

  const handleDelete = async (ip: string) => {
    const res = await fetch(
      `/api/admin/whitelist?ip=${encodeURIComponent(ip)}`,
      {
        method: 'DELETE',
        headers: { 'x-admin-password': password },
      }
    );
    const data = await res.json();
    if (res.ok) {
      setIps(data.ips || []);
      setMsg(`IP ${ip} dihapus.`);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: '#0f080b',
        color: '#f4f4f5',
        padding: '40px 24px',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      }}
    >
      <div style={{ maxWidth: '720px', margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px' }}>
          <h1 style={{ fontSize: '20px', fontWeight: 800, margin: 0 }}>
            KAALZ // ADMIN_PANEL
          </h1>
          <Link href="/" style={{ color: '#ff1f4b', textDecoration: 'none', fontSize: '12px' }}>
            ← Kembali ke Home
          </Link>
        </div>

        {!loggedIn ? (
          <div style={{ backgroundColor: '#170d11', border: '1px solid #2e1a21', borderRadius: '8px', padding: '24px' }}>
            <p style={{ fontSize: '13px', color: '#a1a1aa', marginTop: 0 }}>
              Masukkan password admin (default: <code>kaalz123</code> atau dari <code>ADMIN_PASSWORD</code> di <code>.env.local</code>).
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadData(password)}
                placeholder="Password admin..."
                style={{
                  flex: 1,
                  backgroundColor: '#0f080b',
                  border: '1px solid #2e1a21',
                  borderRadius: '4px',
                  padding: '9px 12px',
                  color: '#fafafa',
                  outline: 'none',
                }}
              />
              <button
                onClick={() => loadData(password)}
                style={{
                  backgroundColor: '#ff1f4b',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  padding: '9px 18px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                MASUK
              </button>
            </div>
            {msg && <p style={{ color: '#ff1f4b', fontSize: '12px', marginTop: '10px' }}>{msg}</p>}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Tambah & List Whitelist */}
            <div style={{ backgroundColor: '#170d11', border: '1px solid #2e1a21', borderRadius: '8px', padding: '20px' }}>
              <h2 style={{ fontSize: '14px', margin: '0 0 12px' }}>WHITELIST_IPS ({ips.length})</h2>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                <input
                  type="text"
                  value={newIp}
                  onChange={(e) => setNewIp(e.target.value)}
                  placeholder="Contoh: 157.10.107.15"
                  style={{
                    flex: 1,
                    backgroundColor: '#0f080b',
                    border: '1px solid #2e1a21',
                    borderRadius: '4px',
                    padding: '8px 12px',
                    color: '#fafafa',
                    outline: 'none',
                  }}
                />
                <button
                  onClick={handleAdd}
                  style={{
                    backgroundColor: '#10b981',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '4px',
                    padding: '8px 16px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  + TAMBAH
                </button>
              </div>
              {msg && <p style={{ color: '#34d399', fontSize: '12px', margin: '0 0 10px' }}>{msg}</p>}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {ips.length === 0 && <span style={{ fontSize: '12px', color: '#71717a' }}>Belum ada IP tambahan.</span>}
                {ips.map((ip) => (
                  <div key={ip} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f080b', border: '1px solid #2e1a21', borderRadius: '4px', padding: '8px 12px', fontSize: '12.5px' }}>
                    <span>{ip}</span>
                    <button
                      onClick={() => handleDelete(ip)}
                      style={{ background: 'none', border: '1px solid rgba(255,31,75,0.4)', color: '#ff1f4b', borderRadius: '3px', padding: '2px 8px', cursor: 'pointer', fontSize: '11px' }}
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Log Request Terbaru */}
            <div style={{ backgroundColor: '#170d11', border: '1px solid #2e1a21', borderRadius: '8px', padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h2 style={{ fontSize: '14px', margin: 0 }}>REQUEST_LOGS ({logs.length})</h2>
                <button
                  onClick={() => loadData(password)}
                  style={{ backgroundColor: '#1f1116', border: '1px solid #2e1a21', color: '#fafafa', borderRadius: '4px', padding: '4px 10px', cursor: 'pointer', fontSize: '11px' }}
                >
                  ↻ Refresh
                </button>
              </div>
              {logs.length === 0 ? (
                <span style={{ fontSize: '12px', color: '#71717a' }}>Belum ada log masuk.</span>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '260px', overflowY: 'auto' }}>
                  {logs.map((l, i) => (
                    <div key={i} style={{ fontSize: '11.5px', color: '#a1a1aa', borderBottom: '1px solid #2e1a21', paddingBottom: '6px' }}>
                      <strong style={{ color: l.status < 400 ? '#34d399' : '#ff1f4b' }}>{l.status}</strong> · {l.endpoint} · {l.ip} ({l.ms}ms) — {l.time}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}