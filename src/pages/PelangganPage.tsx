import React, { useEffect, useState } from 'react';
import { Plus, Search, Eye, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatTanggal } from '../lib/formatters';

export default function PelangganPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [detailCust, setDetailCust] = useState<any>(null);
  const [form, setForm] = useState({ name: '', whatsapp: '', address: '', notes: '' });

  async function loadCustomers() {
    const res = await apiFetch('/api/customers');
    setCustomers(res.customers || []);
  }

  useEffect(() => {
    loadCustomers();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/customers', { method: 'POST', body: JSON.stringify(form) });
    setShowAdd(false);
    setForm({ name: '', whatsapp: '', address: '', notes: '' });
    await loadCustomers();
  }

  const filtered = customers.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.whatsapp.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Database Pelanggan</h1>
          <p className="text-xs text-slate-500">
            Riwayat transaksi ATK, pesanan percetakan, total belanja, dan piutang pelanggan
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Tambah Pelanggan
        </button>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari pelanggan berdasarkan nama atau nomor WhatsApp..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Nama Pelanggan</th>
              <th className="px-4 py-3 font-semibold">WhatsApp</th>
              <th className="px-4 py-3 font-semibold">Alamat</th>
              <th className="px-4 py-3 text-right font-semibold">Aktivitas</th>
              <th className="px-4 py-3 text-right font-semibold">Total Pembelian</th>
              <th className="px-4 py-3 text-right font-semibold">Total Piutang</th>
              <th className="px-4 py-3 text-right font-semibold">Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-semibold text-slate-900">{c.name}</td>
                <td className="px-4 py-3 font-mono">{c.whatsapp}</td>
                <td className="px-4 py-3 text-slate-600">{c.address || '-'}</td>
                <td className="px-4 py-3 text-right font-mono tabular-nums">
                  {c.atkCount} ATK · {c.orderCount} Cetak
                </td>
                <td className="px-4 py-3 text-right font-mono font-semibold text-[#0F294A] tabular-nums">
                  {formatRupiah(c.totalPurchase)}
                </td>
                <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                  <span className={c.totalReceivables > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                    {formatRupiah(c.totalReceivables)}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => setDetailCust(c)}
                    className="rounded border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl text-xs">
            <h3 className="mb-3 font-bold text-[#0F294A]">Tambah Pelanggan Baru</h3>
            <form onSubmit={handleAdd} className="space-y-3">
              <input required placeholder="Nama Pelanggan *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded border px-3 py-2" />
              <input required placeholder="Nomor WhatsApp *" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full rounded border px-3 py-2 font-mono" />
              <input placeholder="Alamat" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded border px-3 py-2" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowAdd(false)} className="rounded border px-3 py-1.5">Batal</button>
                <button type="submit" className="rounded bg-[#0F294A] px-4 py-1.5 font-bold text-white">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailCust && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg rounded-lg bg-white p-5 shadow-xl text-xs">
            <div className="mb-3 flex items-center justify-between border-b pb-2">
              <h3 className="font-bold text-[#0F294A]">{detailCust.name} ({detailCust.whatsapp})</h3>
              <button type="button" onClick={() => setDetailCust(null)}><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <p className="font-bold text-slate-700">Pesanan Percetakan Terakhir</p>
                {detailCust.recentOrders?.length ? (
                  detailCust.recentOrders.map((o: any) => (
                    <div key={o.id} className="flex justify-between border-b py-1.5">
                      <span>{o.orderNo} · {formatTanggal(o.orderDate)}</span>
                      <span className="font-mono font-semibold">{formatRupiah(o.totalAmount)} ({o.paymentStatus})</span>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-400">Belum ada pesanan cetak.</p>
                )}
              </div>
              <div>
                <p className="font-bold text-slate-700">Transaksi ATK Terakhir</p>
                {detailCust.recentAtkSales?.length ? (
                  detailCust.recentAtkSales.map((s: any) => (
                    <div key={s.id} className="flex justify-between border-b py-1.5">
                      <span>{s.invoiceNo} · {formatTanggal(s.saleDate)}</span>
                      <span className="font-mono font-semibold">{formatRupiah(s.totalAmount)}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-400">Belum ada transaksi ATK.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
