import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatTanggal } from '../lib/formatters';
import type { RoleCode } from '../server/middleware/auth';

const EXPENSE_CATEGORIES = [
  'Listrik',
  'Internet',
  'Pembelian Perlengkapan',
  'Biaya Transportasi',
  'Perawatan Printer',
  'Lainnya',
];

export default function PengeluaranPage({ userRole }: { userRole: RoleCode }) {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [catFilter, setCatFilter] = useState('ALL');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    expenseDate: new Date().toISOString().slice(0, 10),
    category: 'Listrik',
    description: '',
    amount: 0,
    paymentMethod: 'TUNAI',
    proofUrl: '',
  });

  async function load() {
    const res = await apiFetch('/api/expenses');
    setExpenses(res.expenses || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/expenses', { method: 'POST', body: JSON.stringify(form) });
    setShowAdd(false);
    setForm({
      expenseDate: new Date().toISOString().slice(0, 10),
      category: 'Listrik',
      description: '',
      amount: 0,
      paymentMethod: 'TUNAI',
      proofUrl: '',
    });
    await load();
  }

  async function handleDelete(exp: any) {
    if (!window.confirm(`Hapus catatan pengeluaran "${exp.description}"?`)) return;
    await apiFetch(`/api/expenses/${exp.id}`, { method: 'DELETE' });
    await load();
  }

  const filtered = expenses.filter((e) => (catFilter === 'ALL' ? true : e.category === catFilter));
  const totalAmount = filtered.reduce((s, e) => s + Number(e.amount), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Pengeluaran Operasional</h1>
          <p className="text-xs text-slate-500">
            Biaya listrik, internet, perawatan printer, dan operasional toko yang dihitung dalam laba bersih
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Catat Pengeluaran
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 text-xs">
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="ALL">Semua Kategori</option>
          {EXPENSE_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <div>
          <span className="text-slate-500">Total Pengeluaran Terfilter: </span>
          <span className="font-mono text-base font-bold text-[#0F294A] tabular-nums">{formatRupiah(totalAmount)}</span>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Tanggal</th>
              <th className="px-4 py-3 font-semibold">Kategori</th>
              <th className="px-4 py-3 font-semibold">Keterangan</th>
              <th className="px-4 py-3 font-semibold">Metode</th>
              <th className="px-4 py-3 text-right font-semibold">Jumlah</th>
              {userRole === 'ADMIN' && <th className="px-4 py-3 text-right font-semibold">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono">{formatTanggal(e.expenseDate)}</td>
                <td className="px-4 py-3 font-semibold text-[#0F294A]">{e.category}</td>
                <td className="px-4 py-3 text-slate-700">{e.description}</td>
                <td className="px-4 py-3">{e.paymentMethod}</td>
                <td className="px-4 py-3 text-right font-mono font-bold text-red-700 tabular-nums">
                  {formatRupiah(e.amount)}
                </td>
                {userRole === 'ADMIN' && (
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => handleDelete(e)} className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl text-xs">
            <div className="mb-3 flex items-center justify-between border-b pb-2">
              <h3 className="font-bold text-[#0F294A]">Catat Pengeluaran Operasional</h3>
              <button type="button" onClick={() => setShowAdd(false)}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold">Tanggal</label>
                  <input type="date" required value={form.expenseDate} onChange={(e) => setForm({ ...form, expenseDate: e.target.value })} className="mt-1 w-full rounded border px-2.5 py-2" />
                </div>
                <div>
                  <label className="font-semibold">Kategori</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1 w-full rounded border px-2.5 py-2">
                    {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold">Keterangan *</label>
                <input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded border px-2.5 py-2" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold">Nominal (Rp) *</label>
                  <input type="number" min={1} required value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} className="mt-1 w-full rounded border px-2.5 py-2 font-mono" />
                </div>
                <div>
                  <label className="font-semibold">Metode Bayar</label>
                  <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })} className="mt-1 w-full rounded border px-2.5 py-2">
                    <option value="TUNAI">Tunai</option>
                    <option value="TRANSFER">Transfer Bank</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold">Link Bukti Transaksi (Opsional)</label>
                <input value={form.proofUrl} onChange={(e) => setForm({ ...form, proofUrl: e.target.value })} placeholder="URL / catatan nomor kwitansi" className="mt-1 w-full rounded border px-2.5 py-2" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="rounded border px-3 py-1.5">Batal</button>
                <button type="submit" className="rounded bg-[#0F294A] px-4 py-1.5 font-bold text-white">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
