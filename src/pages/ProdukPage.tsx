import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, X, SlidersHorizontal } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatNumber } from '../lib/formatters';
import type { RoleCode } from '../server/middleware/auth';

export default function ProdukPage({ userRole }: { userRole: RoleCode }) {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingProd, setEditingProd] = useState<any>(null);
  const [adjustProd, setAdjustProd] = useState<any>(null);
  const [adjustDelta, setAdjustDelta] = useState<number>(0);
  const [adjustNote, setAdjustNote] = useState('');

  const [form, setForm] = useState({
    code: '',
    barcode: '',
    name: '',
    categoryId: '',
    supplierId: '',
    baseUnit: 'biji',
    costPrice: 0,
    sellPrice: 0,
    stockQty: 0,
    minStock: 5,
    units: [{ unitName: 'biji', conversionFactor: 1, sellPrice: 0, barcode: '', isDefaultSale: true }],
  });

  const isAdmin = userRole === 'ADMIN';

  async function loadData() {
    setLoading(true);
    try {
      const [pRes, cRes, sRes] = await Promise.all([
        apiFetch('/api/products'),
        apiFetch('/api/categories'),
        apiFetch('/api/suppliers'),
      ]);
      setProducts(pRes.products || []);
      setCategories(cRes.categories || []);
      setSuppliers(sRes.suppliers || []);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function openCreate() {
    setEditingProd(null);
    setForm({
      code: `ATK-${String(products.length + 1).padStart(3, '0')}`,
      barcode: '',
      name: '',
      categoryId: categories[0]?.id ? String(categories[0].id) : '',
      supplierId: suppliers[0]?.id || '',
      baseUnit: 'biji',
      costPrice: 0,
      sellPrice: 0,
      stockQty: 0,
      minStock: 5,
      units: [{ unitName: 'biji', conversionFactor: 1, sellPrice: 0, barcode: '', isDefaultSale: true }],
    });
    setShowModal(true);
  }

  function openEdit(p: any) {
    setEditingProd(p);
    setForm({
      code: p.code,
      barcode: p.barcode || '',
      name: p.name,
      categoryId: p.categoryId ? String(p.categoryId) : '',
      supplierId: p.supplierId || '',
      baseUnit: p.baseUnit,
      costPrice: Number(p.costPrice),
      sellPrice: Number(p.sellPrice),
      stockQty: Number(p.stockQty),
      minStock: Number(p.minStock),
      units: p.units?.length
        ? p.units.map((u: any) => ({
            unitName: u.unitName,
            conversionFactor: Number(u.conversionFactor),
            sellPrice: Number(u.sellPrice),
            barcode: u.barcode || '',
            isDefaultSale: Boolean(u.isDefaultSale),
          }))
        : [{ unitName: p.baseUnit, conversionFactor: 1, sellPrice: Number(p.sellPrice), barcode: p.barcode || '', isDefaultSale: true }],
    });
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    try {
      if (editingProd) {
        await apiFetch(`/api/products/${editingProd.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiFetch('/api/products', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setShowModal(false);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleDelete(p: any) {
    if (!window.confirm(`Hapus produk "${p.name}"?`)) return;
    try {
      await apiFetch(`/api/products/${p.id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleAdjustStock(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustProd) return;
    try {
      await apiFetch(`/api/products/${adjustProd.id}/adjust-stock`, {
        method: 'POST',
        body: JSON.stringify({ qtyChange: adjustDelta, notes: adjustNote }),
      });
      setAdjustProd(null);
      setAdjustDelta(0);
      setAdjustNote('');
      await loadData();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  const filtered = products.filter((p) => {
    if (catFilter !== 'ALL' && String(p.categoryId) !== catFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.code.toLowerCase().includes(q) ||
      (p.barcode && p.barcode.toLowerCase().includes(q))
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Data Produk & Multi-Satuan ATK</h1>
          <p className="text-xs text-slate-500">
            Kelola produk ATK, barcode, harga beli/jual, stok minimum, serta konversi satuan (dus, pak, rim, biji)
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
          >
            <Plus className="h-4 w-4" /> Tambah Produk ATK
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">{errorMsg}</div>
      )}

      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama produk, kode, atau barcode..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => {
            setCatFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="ALL">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Kode / Barcode</th>
                <th className="px-4 py-3 font-semibold">Nama Produk</th>
                <th className="px-4 py-3 font-semibold">Kategori</th>
                <th className="px-4 py-3 text-right font-semibold">Harga Beli</th>
                <th className="px-4 py-3 font-semibold">Multi-Satuan & Harga Jual</th>
                <th className="px-4 py-3 text-right font-semibold">Stok</th>
                {isAdmin && <th className="px-4 py-3 text-right font-semibold">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">Memuat data produk...</td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">Tidak ada produk ATK.</td>
                </tr>
              ) : (
                paginated.map((p) => {
                  const isLow = Number(p.stockQty) <= Number(p.minStock);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono">
                        <p className="font-bold text-[#0F294A]">{p.code}</p>
                        <p className="text-slate-400">{p.barcode || '-'}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{p.name}</td>
                      <td className="px-4 py-3 text-slate-600">{p.categoryName}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatRupiah(p.costPrice)} / {p.baseUnit}
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-0.5 font-mono text-[11px]">
                          {(p.units || []).map((u: any) => (
                            <p key={u.id}>
                              1 {u.unitName} ({Number(u.conversionFactor)} {p.baseUnit}) ={' '}
                              <span className="font-semibold text-[#0F294A]">{formatRupiah(u.sellPrice)}</span>
                            </p>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <span className={`font-bold ${isLow ? 'text-red-600' : 'text-emerald-700'}`}>
                          {formatNumber(p.stockQty)} {p.baseUnit}
                        </span>
                        <p className="text-[11px] text-slate-400">Min: {formatNumber(p.minStock)}</p>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => setAdjustProd(p)}
                              className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                              title="Penyesuaian Stok"
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                              title="Edit"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(p)}
                              className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                              title="Hapus"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>{filtered.length} produk terdaftar</span>
          <div className="flex gap-1">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border px-2.5 py-1 disabled:opacity-40">
              Prev
            </button>
            <span className="px-2 py-1 font-mono">{page}/{totalPages}</span>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded border px-2.5 py-1 disabled:opacity-40">
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Modal Tambah/Edit Produk Multi-Satuan */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-[#0F294A]">
                {editingProd ? 'Edit Produk ATK' : 'Tambah Produk ATK Baru'}
              </h2>
              <button type="button" onClick={() => setShowModal(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <label className="font-semibold">Kode Produk *</label>
                  <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="mt-1 w-full rounded border px-2.5 py-2 font-mono" />
                </div>
                <div>
                  <label className="font-semibold">Barcode</label>
                  <input value={form.barcode} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className="mt-1 w-full rounded border px-2.5 py-2 font-mono" />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="font-semibold">Kategori</label>
                  <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="mt-1 w-full rounded border px-2.5 py-2">
                    <option value="">-- Pilih --</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="font-semibold">Nama Produk *</label>
                  <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded border px-2.5 py-2" />
                </div>
                <div>
                  <label className="font-semibold">Supplier</label>
                  <select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} className="mt-1 w-full rounded border px-2.5 py-2">
                    <option value="">-- Pilih --</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold">Satuan Terkecil *</label>
                  <input required value={form.baseUnit} onChange={(e) => setForm({ ...form, baseUnit: e.target.value })} placeholder="biji / pcs / lembar" className="mt-1 w-full rounded border px-2.5 py-2" />
                </div>
                <div>
                  <label className="font-semibold">Harga Beli (per {form.baseUnit})</label>
                  <input type="number" min={0} value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: Number(e.target.value) })} className="mt-1 w-full rounded border px-2.5 py-2 font-mono" />
                </div>
                <div>
                  <label className="font-semibold">Harga Jual Dasar</label>
                  <input type="number" min={0} value={form.sellPrice} onChange={(e) => setForm({ ...form, sellPrice: Number(e.target.value) })} className="mt-1 w-full rounded border px-2.5 py-2 font-mono" />
                </div>
                {!editingProd && (
                  <div>
                    <label className="font-semibold">Stok Awal ({form.baseUnit})</label>
                    <input type="number" min={0} value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: Number(e.target.value) })} className="mt-1 w-full rounded border px-2.5 py-2 font-mono" />
                  </div>
                )}
                <div>
                  <label className="font-semibold">Stok Minimum</label>
                  <input type="number" min={0} value={form.minStock} onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })} className="mt-1 w-full rounded border px-2.5 py-2 font-mono" />
                </div>
              </div>

              {/* Konversi Multi-Satuan */}
              <div className="rounded border border-slate-200 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-bold text-[#0F294A]">Konversi Multi-Satuan (misal: 1 pak = 10 biji, 1 dus = 120 biji)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        units: [
                          ...form.units,
                          { unitName: 'pak', conversionFactor: 10, sellPrice: form.sellPrice * 10, barcode: '', isDefaultSale: false },
                        ],
                      })
                    }
                    className="rounded bg-slate-100 px-2.5 py-1 font-semibold text-[#0F294A] hover:bg-slate-200"
                  >
                    + Tambah Satuan
                  </button>
                </div>
                <div className="space-y-2">
                  {form.units.map((u, idx) => (
                    <div key={idx} className="grid grid-cols-5 gap-2 items-center">
                      <input
                        placeholder="Satuan (pak/dus)"
                        value={u.unitName}
                        onChange={(e) => {
                          const next = [...form.units];
                          next[idx].unitName = e.target.value;
                          setForm({ ...form, units: next });
                        }}
                        className="rounded border px-2 py-1.5"
                      />
                      <input
                        type="number"
                        min={1}
                        placeholder="Isi base"
                        value={u.conversionFactor}
                        onChange={(e) => {
                          const next = [...form.units];
                          next[idx].conversionFactor = Number(e.target.value);
                          setForm({ ...form, units: next });
                        }}
                        className="rounded border px-2 py-1.5 font-mono"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Harga Jual"
                        value={u.sellPrice}
                        onChange={(e) => {
                          const next = [...form.units];
                          next[idx].sellPrice = Number(e.target.value);
                          setForm({ ...form, units: next });
                        }}
                        className="rounded border px-2 py-1.5 font-mono"
                      />
                      <input
                        placeholder="Barcode satuan"
                        value={u.barcode}
                        onChange={(e) => {
                          const next = [...form.units];
                          next[idx].barcode = e.target.value;
                          setForm({ ...form, units: next });
                        }}
                        className="rounded border px-2 py-1.5 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, units: form.units.filter((_, i) => i !== idx) })
                        }
                        className="text-red-600 hover:underline"
                      >
                        Hapus
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-lg border px-4 py-2 font-semibold">
                  Batal
                </button>
                <button type="submit" className="rounded-lg bg-[#0F294A] px-5 py-2 font-bold text-white">
                  Simpan Produk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Penyesuaian Stok */}
      {adjustProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-5 shadow-xl text-xs">
            <h3 className="font-bold text-[#0F294A]">Penyesuaian Stok: {adjustProd.name}</h3>
            <p className="mt-1 text-slate-500">
              Stok saat ini: {formatNumber(adjustProd.stockQty)} {adjustProd.baseUnit}
            </p>
            <form onSubmit={handleAdjustStock} className="mt-4 space-y-3">
              <div>
                <label className="font-semibold">Perubahan (+/-) dalam {adjustProd.baseUnit}</label>
                <input
                  type="number"
                  required
                  value={adjustDelta}
                  onChange={(e) => setAdjustDelta(Number(e.target.value))}
                  placeholder="Contoh: 10 atau -2"
                  className="mt-1 w-full rounded border px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="font-semibold">Alasan Penyesuaian</label>
                <input
                  required
                  value={adjustNote}
                  onChange={(e) => setAdjustNote(e.target.value)}
                  placeholder="Stok opname / barang rusak"
                  className="mt-1 w-full rounded border px-3 py-2"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAdjustProd(null)} className="rounded border px-3 py-1.5">
                  Batal
                </button>
                <button type="submit" className="rounded bg-[#F97316] px-4 py-1.5 font-bold text-white">
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
