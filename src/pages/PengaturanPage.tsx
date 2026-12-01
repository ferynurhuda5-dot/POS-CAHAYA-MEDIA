import React, { useEffect, useState } from 'react';
import { Save, Download, UserPlus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatTanggalWaktu } from '../lib/formatters';

export default function PengaturanPage({ onSettingsChanged }: { onSettingsChanged: () => void }) {
  const [tab, setTab] = useState<'STORE' | 'PRICES' | 'USERS' | 'LOGS'>('STORE');
  const [profile, setProfile] = useState({
    name: 'CAHAYA MEDIA',
    tagline: '',
    address: 'KRAJAN – KEPANJEN',
    hours: '08.00–19.00 WIB',
    phone: '',
    receiptFooter: 'Terima kasih telah mempercayakan kebutuhan cetak dan ATK Anda kepada CAHAYA MEDIA.',
  });
  const [printerConfig, setPrinterConfig] = useState({ defaultPaper: '80mm', autoPrint: false });
  const [services, setServices] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [newUser, setNewUser] = useState({ email: '', fullName: '', roleCode: 'CASHIER' });
  const [newCategory, setNewCategory] = useState('');
  const [msg, setMsg] = useState('');

  async function loadAll() {
    const [setRes, srvRes, usrRes, logRes] = await Promise.all([
      apiFetch('/api/settings'),
      apiFetch('/api/services'),
      apiFetch('/api/settings/users'),
      apiFetch('/api/settings/activity-logs'),
    ]);
    if (setRes.settings?.store_profile) setProfile(setRes.settings.store_profile);
    if (setRes.settings?.printer_config) setPrinterConfig(setRes.settings.printer_config);
    setServices(srvRes.services || []);
    setUsers(usrRes.users || []);
    setLogs(logRes.logs || []);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify({ key: 'store_profile', value: profile }) });
    await apiFetch('/api/settings', { method: 'PUT', body: JSON.stringify({ key: 'printer_config', value: printerConfig }) });
    setMsg('Pengaturan toko & printer berhasil disimpan.');
    onSettingsChanged();
  }

  async function saveServicePrice(srv: any) {
    await apiFetch(`/api/services/${srv.id}`, {
      method: 'PUT',
      body: JSON.stringify({ basePrice: srv.basePrice, tiers: srv.tiers }),
    });
    setMsg(`Harga layanan "${srv.name}" diperbarui.`);
    await loadAll();
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCategory.trim()) return;
    await apiFetch('/api/categories', { method: 'POST', body: JSON.stringify({ name: newCategory }) });
    setNewCategory('');
    setMsg('Kategori produk ATK baru ditambahkan.');
  }

  async function handleAddUser(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/settings/users', { method: 'POST', body: JSON.stringify(newUser) });
    setNewUser({ email: '', fullName: '', roleCode: 'CASHIER' });
    setMsg('Pengguna ditambahkan. Saat login dengan Google menggunakan email tersebut, peran otomatis aktif.');
    await loadAll();
  }

  async function updateUserRole(userId: string, roleCode: string, isActive: boolean) {
    await apiFetch(`/api/settings/users/${userId}`, {
      method: 'PUT',
      body: JSON.stringify({ roleCode, isActive }),
    });
    await loadAll();
  }

  async function handleDownloadBackup() {
    const data = await apiFetch('/api/settings/backup');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup_Cahaya_Media_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Pengaturan Sistem & Hak Akses</h1>
          <p className="text-xs text-slate-500">
            Profil toko, pengaturan harga bertingkat jasa cetak, printer thermal, hak akses RBAC, dan backup database
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadBackup}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" /> Backup Database (JSON)
        </button>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">{msg}</div>}

      <div className="flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1 w-fit">
        {[
          { id: 'STORE', label: 'Profil Toko & Printer' },
          { id: 'PRICES', label: 'Harga Jasa & Tingkatan' },
          { id: 'USERS', label: 'Pengguna & Hak Akses' },
          { id: 'LOGS', label: 'Log Aktivitas' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold ${
              tab === t.id ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'STORE' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form onSubmit={saveProfile} className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 text-xs">
            <h3 className="text-sm font-bold text-[#0F294A]">Profil Toko & Printer Thermal</h3>
            <div>
              <label className="font-semibold">Nama Toko</label>
              <input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} className="mt-1 w-full rounded border px-3 py-2" />
            </div>
            <div>
              <label className="font-semibold">Alamat Usaha</label>
              <input value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} className="mt-1 w-full rounded border px-3 py-2" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold">Jam Operasional</label>
                <input value={profile.hours} onChange={(e) => setProfile({ ...profile, hours: e.target.value })} className="mt-1 w-full rounded border px-3 py-2" />
              </div>
              <div>
                <label className="font-semibold">Ukuran Kertas Thermal Default</label>
                <select value={printerConfig.defaultPaper} onChange={(e) => setPrinterConfig({ ...printerConfig, defaultPaper: e.target.value })} className="mt-1 w-full rounded border px-3 py-2">
                  <option value="58mm">58 mm</option>
                  <option value="80mm">80 mm</option>
                </select>
              </div>
            </div>
            <div>
              <label className="font-semibold">Pesan Footer Nota</label>
              <textarea rows={2} value={profile.receiptFooter} onChange={(e) => setProfile({ ...profile, receiptFooter: e.target.value })} className="mt-1 w-full rounded border p-2" />
            </div>
            <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 font-bold text-white">
              <Save className="h-4 w-4" /> Simpan Profil & Printer
            </button>
          </form>

          <form onSubmit={handleAddCategory} className="h-fit space-y-3 rounded-lg border border-slate-200 bg-white p-5 text-xs">
            <h3 className="text-sm font-bold text-[#0F294A]">Tambah Kategori Produk ATK</h3>
            <div className="flex gap-2">
              <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="Nama kategori baru" className="flex-1 rounded border px-3 py-2" />
              <button type="submit" className="rounded-lg bg-[#F97316] px-4 py-2 font-bold text-white">Tambah</button>
            </div>
          </form>
        </div>
      )}

      {tab === 'PRICES' && (
        <div className="space-y-4">
          {services.map((srv, sIdx) => (
            <div key={srv.id} className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-slate-400">{srv.code}</span>
                  <h4 className="text-sm font-bold text-[#0F294A]">{srv.name} ({srv.unitLabel})</h4>
                </div>
                <div className="flex items-center gap-2">
                  <span>Harga Dasar:</span>
                  <input
                    type="number"
                    value={Number(srv.basePrice)}
                    onChange={(e) => {
                      const next = [...services];
                      next[sIdx].basePrice = e.target.value;
                      setServices(next);
                    }}
                    className="w-28 rounded border px-2 py-1 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => saveServicePrice(srv)}
                    className="rounded bg-[#0F294A] px-3 py-1.5 font-semibold text-white"
                  >
                    Simpan
                  </button>
                </div>
              </div>

              {srv.tiers?.length > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
                  {srv.tiers.map((t: any, tIdx: number) => (
                    <div key={t.id} className="rounded border border-slate-200 bg-slate-50 p-2">
                      <p className="font-semibold text-slate-700">{t.tierName}</p>
                      <input
                        type="number"
                        value={Number(t.pricePerUnit)}
                        onChange={(e) => {
                          const next = [...services];
                          next[sIdx].tiers[tIdx].pricePerUnit = e.target.value;
                          setServices(next);
                        }}
                        className="mt-1 w-full rounded border bg-white px-2 py-1 font-mono"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'USERS' && (
        <div className="space-y-4">
          <form onSubmit={handleAddUser} className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-4 text-xs sm:grid-cols-4 items-end">
            <div>
              <label className="font-semibold">Email Google Karyawan *</label>
              <input type="email" required value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} placeholder="kasir@gmail.com" className="mt-1 w-full rounded border px-2.5 py-2" />
            </div>
            <div>
              <label className="font-semibold">Nama Lengkap *</label>
              <input required value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} placeholder="Siti (Kasir)" className="mt-1 w-full rounded border px-2.5 py-2" />
            </div>
            <div>
              <label className="font-semibold">Peran (Hak Akses)</label>
              <select value={newUser.roleCode} onChange={(e) => setNewUser({ ...newUser, roleCode: e.target.value })} className="mt-1 w-full rounded border px-2.5 py-2">
                <option value="ADMIN">Administrator</option>
                <option value="CASHIER">Kasir</option>
                <option value="PRODUCTION">Operator Produksi</option>
              </select>
            </div>
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#F97316] px-4 py-2 font-bold text-white">
              <UserPlus className="h-4 w-4" /> Tambah Pengguna
            </button>
          </form>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Nama</th>
                  <th className="px-4 py-3 font-semibold">Email Google</th>
                  <th className="px-4 py-3 font-semibold">Peran</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-semibold">{u.fullName}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <select
                        value={u.roleCode}
                        onChange={(e) => updateUserRole(u.id, e.target.value, u.isActive)}
                        className="rounded border px-2 py-1 text-xs"
                      >
                        <option value="ADMIN">Administrator</option>
                        <option value="CASHIER">Kasir</option>
                        <option value="PRODUCTION">Operator Produksi</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => updateUserRole(u.id, u.roleCode, !u.isActive)}
                        className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
                          u.isActive ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-red-200 bg-red-50 text-red-700'
                        }`}
                      >
                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'LOGS' && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu</th>
                <th className="px-4 py-3 font-semibold">Pengguna</th>
                <th className="px-4 py-3 font-semibold">Aktivitas</th>
                <th className="px-4 py-3 font-semibold">Entitas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 font-mono text-slate-500">{formatTanggalWaktu(l.createdAt)}</td>
                  <td className="px-4 py-2.5 font-semibold">{l.userName || '-'}</td>
                  <td className="px-4 py-2.5 font-mono">{l.action}</td>
                  <td className="px-4 py-2.5 text-slate-600">{l.entityType}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
