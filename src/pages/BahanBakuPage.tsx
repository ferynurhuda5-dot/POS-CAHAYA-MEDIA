import React, { useEffect, useState } from 'react';
import { Plus, SlidersHorizontal, Layers, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatNumber, formatTanggalWaktu } from '../lib/formatters';

export default function BahanBakuPage() {
  const [materials, setMaterials] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [tab, setTab] = useState<'STOCK' | 'MOVEMENTS' | 'BOM'>('STOCK');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [newMat, setNewMat] = useState({ code: '', name: '', unit: 'lembar', costPerUnit: 0, stockQty: 0, minStock: 10 });

  const [adjustMat, setAdjustMat] = useState<any>(null);
  const [adjustQty, setAdjustQty] = useState(0);
  const [adjustType, setAdjustType] = useState<'ADJUSTMENT' | 'PURCHASE_IN' | 'ORDER_OUT'>('ADJUSTMENT');
  const [adjustNote, setAdjustNote] = useState('');

  async function loadAll() {
    setLoading(true);
    try {
      const [matRes, srvRes] = await Promise.all([
        apiFetch('/api/raw-materials'),
        apiFetch('/api/services'),
      ]);
      setMaterials(matRes.rawMaterials || []);
      setMovements(matRes.movements || []);
      setServices(srvRes.services || []);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreateMaterial(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/raw-materials', {
        method: 'POST',
        body: JSON.stringify(newMat),
      });
      setShowAddModal(false);
      setNewMat({ code: '', name: '', unit: 'lembar', costPerUnit: 0, stockQty: 0, minStock: 10 });
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustMat) return;
    try {
      await apiFetch(`/api/raw-materials/${adjustMat.id}/adjust`, {
        method: 'POST',
        body: JSON.stringify({
          qtyChange: adjustType === 'ORDER_OUT' ? -Math.abs(adjustQty) : adjustQty,
          movementType: adjustType,
          notes: adjustNote,
        }),
      });
      setAdjustMat(null);
      setAdjustQty(0);
      setAdjustNote('');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  async function handleSaveBom(service: any, rawMaterialId: string, qtyPerUnit: number, wastePct: number) {
    try {
      await apiFetch(`/api/services/${service.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          recipes: rawMaterialId ? [{ rawMaterialId, qtyPerUnit, wasteTolerancePct: wastePct }] : [],
        }),
      });
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Stok Bahan Baku Percetakan & Resep BOM</h1>
          <p className="text-xs text-slate-500">
            Kelola bahan kertas, flexi banner, laminating, tinta, riwayat keluar-masuk, dan resep pengurangan otomatis
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
        >
          <Plus className="h-4 w-4" /> Tambah Bahan Baku
        </button>
      </div>

      {errorMsg && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">{errorMsg}</div>}

      <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1.5 w-fit">
        {[
          { id: 'STOCK', label: 'Persediaan Bahan Baku' },
          { id: 'MOVEMENTS', label: 'Riwayat Pergerakan Stok' },
          { id: 'BOM', label: 'Resep Bahan per Layanan (BOM)' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === t.id ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'STOCK' && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Kode</th>
                <th className="px-4 py-3 font-semibold">Nama Bahan Baku</th>
                <th className="px-4 py-3 text-right font-semibold">Harga Modal</th>
                <th className="px-4 py-3 text-right font-semibold">Stok Tersedia</th>
                <th className="px-4 py-3 text-right font-semibold">Stok Min</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="py-10 text-center text-slate-400">Memuat bahan baku...</td></tr>
              ) : (
                materials.map((m) => {
                  const isLow = Number(m.stockQty) <= Number(m.minStock);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-[#0F294A]">{m.code}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{m.name}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {formatRupiah(m.costPerUnit)} / {m.unit}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <span className={`font-bold ${isLow ? 'text-red-600' : 'text-emerald-700'}`}>
                          {formatNumber(m.stockQty)} {m.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums">
                        {formatNumber(m.minStock)} {m.unit}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setAdjustMat(m)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <SlidersHorizontal className="h-3 w-3" /> Stok Masuk / Keluar
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'MOVEMENTS' && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu</th>
                <th className="px-4 py-3 font-semibold">Jenis</th>
                <th className="px-4 py-3 font-semibold">Tipe Mutasi</th>
                <th className="px-4 py-3 text-right font-semibold">Perubahan</th>
                <th className="px-4 py-3 text-right font-semibold">Stok Akhir</th>
                <th className="px-4 py-3 font-semibold">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((mv) => (
                <tr key={mv.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-slate-500">{formatTanggalWaktu(mv.createdAt)}</td>
                  <td className="px-4 py-2.5 font-medium">{mv.itemType}</td>
                  <td className="px-4 py-2.5 font-mono">{mv.movementType}</td>
                  <td className={`px-4 py-2.5 text-right font-mono font-bold tabular-nums ${Number(mv.qtyChange) >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                    {Number(mv.qtyChange) >= 0 ? `+${formatNumber(mv.qtyChange)}` : formatNumber(mv.qtyChange)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatNumber(mv.stockAfter)}</td>
                  <td className="px-4 py-2.5 text-slate-600">{mv.notes || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'BOM' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {services.map((srv) => {
            const currentRec = srv.recipes?.[0];
            return (
              <BomCard
                key={srv.id}
                service={srv}
                materials={materials}
                initialMaterialId={currentRec?.rawMaterialId || ''}
                initialQty={Number(currentRec?.qtyPerUnit || 1)}
                initialWaste={Number(currentRec?.wasteTolerancePct || 0)}
                onSave={(matId, q, w) => handleSaveBom(srv, matId, q, w)}
              />
            );
          })}
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl text-xs">
            <div className="mb-3 flex items-center justify-between border-b pb-2">
              <h3 className="font-bold text-[#0F294A]">Tambah Bahan Baku Baru</h3>
              <button type="button" onClick={() => setShowAddModal(false)}><X className="h-4 w-4" /></button>
            </div>
            <form onSubmit={handleCreateMaterial} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold">Kode Bahan *</label>
                  <input required value={newMat.code} onChange={(e) => setNewMat({ ...newMat, code: e.target.value })} placeholder="BHN-008" className="mt-1 w-full rounded border px-2.5 py-2 font-mono" />
                </div>
                <div>
                  <label className="font-semibold">Satuan *</label>
                  <input required value={newMat.unit} onChange={(e) => setNewMat({ ...newMat, unit: e.target.value })} placeholder="lembar / m2 / ml" className="mt-1 w-full rounded border px-2.5 py-2" />
                </div>
              </div>
              <div>
                <label className="font-semibold">Nama Bahan *</label>
                <input required value={newMat.name} onChange={(e) => setNewMat({ ...newMat, name: e.target.value })} className="mt-1 w-full rounded border px-2.5 py-2" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-semibold">Modal/Unit</label>
                  <input type="number" min={0} value={newMat.costPerUnit} onChange={(e) => setNewMat({ ...newMat, costPerUnit: Number(e.target.value) })} className="mt-1 w-full rounded border px-2 py-2 font-mono" />
                </div>
                <div>
                  <label className="font-semibold">Stok Awal</label>
                  <input type="number" min={0} value={newMat.stockQty} onChange={(e) => setNewMat({ ...newMat, stockQty: Number(e.target.value) })} className="mt-1 w-full rounded border px-2 py-2 font-mono" />
                </div>
                <div>
                  <label className="font-semibold">Stok Min</label>
                  <input type="number" min={0} value={newMat.minStock} onChange={(e) => setNewMat({ ...newMat, minStock: Number(e.target.value) })} className="mt-1 w-full rounded border px-2 py-2 font-mono" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowAddModal(false)} className="rounded border px-3 py-1.5">Batal</button>
                <button type="submit" className="rounded bg-[#0F294A] px-4 py-1.5 font-bold text-white">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {adjustMat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-5 shadow-xl text-xs">
            <h3 className="font-bold text-[#0F294A]">Mutasi Stok: {adjustMat.name}</h3>
            <form onSubmit={handleAdjust} className="mt-3 space-y-3">
              <select value={adjustType} onChange={(e) => setAdjustType(e.target.value as any)} className="w-full rounded border px-2.5 py-2">
                <option value="PURCHASE_IN">Stok Masuk (+)</option>
                <option value="ORDER_OUT">Stok Keluar (-)</option>
                <option value="ADJUSTMENT">Penyesuaian (+/-)</option>
              </select>
              <input
                type="number"
                step="0.01"
                required
                value={adjustQty}
                onChange={(e) => setAdjustQty(Number(e.target.value))}
                placeholder={`Jumlah (${adjustMat.unit})`}
                className="w-full rounded border px-2.5 py-2 font-mono"
              />
              <input
                required
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="Keterangan mutasi stok"
                className="w-full rounded border px-2.5 py-2"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAdjustMat(null)} className="rounded border px-3 py-1.5">Batal</button>
                <button type="submit" className="rounded bg-[#F97316] px-4 py-1.5 font-bold text-white">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function BomCard({
  service,
  materials,
  initialMaterialId,
  initialQty,
  initialWaste,
  onSave,
}: {
  service: any;
  materials: any[];
  initialMaterialId: string;
  initialQty: number;
  initialWaste: number;
  onSave: (matId: string, qty: number, waste: number) => Promise<void>;
}) {
  const [matId, setMatId] = useState(initialMaterialId);
  const [qty, setQty] = useState(initialQty);
  const [waste, setWaste] = useState(initialWaste);
  const [saving, setSaving] = useState(false);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 text-xs">
      <div className="flex items-center gap-2 font-bold text-[#0F294A]">
        <Layers className="h-4 w-4 text-[#F97316]" />
        <span>{service.name}</span>
        <span className="font-mono text-slate-400">({service.unitLabel})</span>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <select value={matId} onChange={(e) => setMatId(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5 sm:col-span-3">
          <option value="">-- Tidak menggunakan bahan otomatis --</option>
          {materials.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} ({m.unit})
            </option>
          ))}
        </select>
        <div>
          <label className="text-[11px] text-slate-500">Pemakaian / {service.unitLabel}</label>
          <input type="number" step="0.01" min={0} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="mt-0.5 w-full rounded border px-2 py-1.5 font-mono" />
        </div>
        <div>
          <label className="text-[11px] text-slate-500">Toleransi Rusak (%)</label>
          <input type="number" step="0.5" min={0} value={waste} onChange={(e) => setWaste(Number(e.target.value))} className="mt-0.5 w-full rounded border px-2 py-1.5 font-mono" />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              await onSave(matId, qty, waste);
              setSaving(false);
            }}
            className="w-full rounded bg-[#0F294A] py-1.5 font-semibold text-white hover:bg-[#173b69]"
          >
            {saving ? 'Menyimpan...' : 'Simpan Resep'}
          </button>
        </div>
      </div>
    </div>
  );
}
