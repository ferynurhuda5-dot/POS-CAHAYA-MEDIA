import React, { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatTanggal, formatNumber } from '../lib/formatters';

export function PembelianPage() {
  const [purchases, setPurchases] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [invoiceNo, setInvoiceNo] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState('TUNAI');
  const [paymentStatus, setPaymentStatus] = useState('LUNAS');
  const [items, setItems] = useState<any[]>([]);

  // Item builder
  const [itemType, setItemType] = useState<'PRODUCT' | 'RAW_MATERIAL'>('PRODUCT');
  const [selectedId, setSelectedId] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [qty, setQty] = useState(1);
  const [buyPrice, setBuyPrice] = useState(0);

  async function loadAll() {
    try {
      const [purRes, supRes, prodRes, matRes] = await Promise.all([
        apiFetch('/api/purchases'),
        apiFetch('/api/suppliers'),
        apiFetch('/api/products'),
        apiFetch('/api/raw-materials'),
      ]);
      setPurchases(purRes.purchases || []);
      setSuppliers(supRes.suppliers || []);
      setProducts(prodRes.products || []);
      setMaterials(matRes.rawMaterials || []);
      if (supRes.suppliers?.[0] && !supplierId) setSupplierId(supRes.suppliers[0].id);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function addItemToPurchase() {
    if (!selectedId || qty <= 0) return;
    if (itemType === 'PRODUCT') {
      const p = products.find((x) => x.id === selectedId);
      if (!p) return;
      const u = p.units?.find((x: any) => x.id === selectedUnitId);
      setItems((prev) => [
        ...prev,
        {
          uid: crypto.randomUUID(),
          itemType: 'PRODUCT',
          productId: p.id,
          productUnitId: u?.id || null,
          itemName: `${p.name} (${u?.unitName || p.baseUnit})`,
          qty,
          buyPrice,
          subtotal: qty * buyPrice,
        },
      ]);
    } else {
      const m = materials.find((x) => x.id === selectedId);
      if (!m) return;
      setItems((prev) => [
        ...prev,
        {
          uid: crypto.randomUUID(),
          itemType: 'RAW_MATERIAL',
          rawMaterialId: m.id,
          itemName: `${m.name} (${m.unit})`,
          qty,
          buyPrice,
          subtotal: qty * buyPrice,
        },
      ]);
    }
    setQty(1);
    setBuyPrice(0);
  }

  async function handleSubmitPurchase(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0) return;
    try {
      await apiFetch('/api/purchases', {
        method: 'POST',
        body: JSON.stringify({
          invoiceNo,
          supplierId,
          purchaseDate,
          paymentMethod,
          paymentStatus,
          items,
        }),
      });
      setShowModal(false);
      setItems([]);
      setInvoiceNo('');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  const chosenProduct = itemType === 'PRODUCT' ? products.find((p) => p.id === selectedId) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Pembelian Barang & Bahan Baku</h1>
          <p className="text-xs text-slate-500">
            Setelah faktur pembelian disimpan, stok produk ATK (sesuai konversi satuan) atau bahan baku bertambah otomatis
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
        >
          <Plus className="h-4 w-4" /> Catat Pembelian Baru
        </button>
      </div>

      {errorMsg && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">{errorMsg}</div>}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">No. Faktur</th>
              <th className="px-4 py-3 font-semibold">Tanggal</th>
              <th className="px-4 py-3 font-semibold">Supplier</th>
              <th className="px-4 py-3 font-semibold">Daftar Barang</th>
              <th className="px-4 py-3 font-semibold">Metode / Status</th>
              <th className="px-4 py-3 text-right font-semibold">Total Pembelian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {purchases.length === 0 ? (
              <tr><td colSpan={6} className="py-10 text-center text-slate-400">Belum ada riwayat pembelian tercatat.</td></tr>
            ) : (
              purchases.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-bold text-[#0F294A]">{p.invoiceNo}</td>
                  <td className="px-4 py-3 font-mono">{formatTanggal(p.purchaseDate)}</td>
                  <td className="px-4 py-3 font-semibold">{p.supplierName}</td>
                  <td className="px-4 py-3">
                    {(p.items || []).map((it: any) => (
                      <p key={it.id} className="text-slate-600">
                        {it.itemName} · {formatNumber(it.qty)} {it.unitName} (+{formatNumber(it.baseQtyAdded)} dasar)
                      </p>
                    ))}
                  </td>
                  <td className="px-4 py-3">{p.paymentMethod} · {p.paymentStatus}</td>
                  <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">{formatRupiah(p.totalAmount)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-6 shadow-xl text-xs">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-[#0F294A]">Catat Pembelian Dari Supplier</h3>
              <button type="button" onClick={() => setShowModal(false)}><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSubmitPurchase} className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <label className="font-semibold">Nomor Faktur *</label>
                  <input required value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="INV-SUP-001" className="mt-1 w-full rounded border px-2.5 py-2 font-mono" />
                </div>
                <div>
                  <label className="font-semibold">Supplier *</label>
                  <select required value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="mt-1 w-full rounded border px-2.5 py-2">
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold">Tanggal</label>
                  <input type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} className="mt-1 w-full rounded border px-2.5 py-2" />
                </div>
              </div>

              <div className="rounded border border-slate-200 bg-slate-50 p-3 space-y-3">
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setItemType('PRODUCT'); setSelectedId(''); }} className={`rounded px-3 py-1 font-semibold ${itemType === 'PRODUCT' ? 'bg-[#0F294A] text-white' : 'bg-white border'}`}>
                    Produk ATK
                  </button>
                  <button type="button" onClick={() => { setItemType('RAW_MATERIAL'); setSelectedId(''); }} className={`rounded px-3 py-1 font-semibold ${itemType === 'RAW_MATERIAL' ? 'bg-[#0F294A] text-white' : 'bg-white border'}`}>
                    Bahan Baku Cetak
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 items-end">
                  <div className="col-span-2">
                    <label className="font-medium">Pilih Item</label>
                    <select value={selectedId} onChange={(e) => { setSelectedId(e.target.value); setSelectedUnitId(''); }} className="mt-1 w-full rounded border bg-white px-2 py-1.5">
                      <option value="">-- Pilih --</option>
                      {itemType === 'PRODUCT'
                        ? products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)
                        : materials.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>)}
                    </select>
                  </div>
                  {itemType === 'PRODUCT' && (
                    <div>
                      <label className="font-medium">Satuan Beli</label>
                      <select value={selectedUnitId} onChange={(e) => setSelectedUnitId(e.target.value)} className="mt-1 w-full rounded border bg-white px-2 py-1.5">
                        <option value="">{chosenProduct?.baseUnit || 'dasar'}</option>
                        {(chosenProduct?.units || []).map((u: any) => (
                          <option key={u.id} value={u.id}>{u.unitName} ({Number(u.conversionFactor)})</option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="font-medium">Qty</label>
                    <input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="mt-1 w-full rounded border bg-white px-2 py-1.5 font-mono" />
                  </div>
                  <div>
                    <label className="font-medium">Harga Beli/Unit</label>
                    <input type="number" min={0} value={buyPrice} onChange={(e) => setBuyPrice(Number(e.target.value))} className="mt-1 w-full rounded border bg-white px-2 py-1.5 font-mono" />
                  </div>
                </div>
                <button type="button" onClick={addItemToPurchase} className="rounded bg-[#0F294A] px-3 py-1.5 font-semibold text-white">
                  + Tambah ke Daftar Beli
                </button>
              </div>

              <div className="divide-y rounded border border-slate-200 px-3">
                {items.map((it) => (
                  <div key={it.uid} className="flex items-center justify-between py-2">
                    <span>{it.itemName} · {it.qty} × {formatRupiah(it.buyPrice)}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold">{formatRupiah(it.subtotal)}</span>
                      <button type="button" onClick={() => setItems((prev) => prev.filter((x) => x.uid !== it.uid))} className="text-red-500"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="rounded border px-2.5 py-2">
                  <option value="TUNAI">Tunai</option>
                  <option value="TRANSFER">Transfer Bank</option>
                </select>
                <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className="rounded border px-2.5 py-2">
                  <option value="LUNAS">Lunas</option>
                  <option value="HUTANG">Hutang Supplier</option>
                </select>
              </div>

              <div className="flex justify-between items-center border-t pt-3">
                <span className="font-bold text-sm text-[#0F294A]">
                  Total: {formatRupiah(items.reduce((s, i) => s + i.subtotal, 0))}
                </span>
                <button type="submit" disabled={items.length === 0} className="rounded-lg bg-[#F97316] px-5 py-2 font-bold text-white disabled:opacity-50">
                  Simpan Pembelian & Tambah Stok
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function SupplierPage() {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', phone: '', address: '', notes: '' });
  const [showAdd, setShowAdd] = useState(false);

  async function load() {
    const res = await apiFetch('/api/suppliers');
    setSuppliers(res.suppliers || []);
  }
  useEffect(() => {
    load();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch('/api/suppliers', { method: 'POST', body: JSON.stringify(form) });
    setShowAdd(false);
    setForm({ name: '', phone: '', address: '', notes: '' });
    await load();
  }

  async function handleDelete(s: any) {
    if (!window.confirm(`Hapus supplier "${s.name}"?`)) return;
    await apiFetch(`/api/suppliers/${s.id}`, { method: 'DELETE' });
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Data Supplier</h1>
          <p className="text-xs text-slate-500">Daftar pemasok barang ATK dan bahan baku percetakan</p>
        </div>
        <button type="button" onClick={() => setShowAdd(true)} className="flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2 text-sm font-semibold text-white">
          <Plus className="h-4 w-4" /> Tambah Supplier
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Nama Supplier</th>
              <th className="px-4 py-3 font-semibold">Telepon</th>
              <th className="px-4 py-3 font-semibold">Alamat</th>
              <th className="px-4 py-3 font-semibold">Catatan</th>
              <th className="px-4 py-3 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {suppliers.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-semibold text-slate-900">{s.name}</td>
                <td className="px-4 py-3 font-mono">{s.phone || '-'}</td>
                <td className="px-4 py-3 text-slate-600">{s.address || '-'}</td>
                <td className="px-4 py-3 text-slate-500">{s.notes || '-'}</td>
                <td className="px-4 py-3 text-right">
                  <button type="button" onClick={() => handleDelete(s)} className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5" />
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
            <h3 className="mb-3 font-bold text-[#0F294A]">Tambah Supplier</h3>
            <form onSubmit={handleAdd} className="space-y-3">
              <input required placeholder="Nama Supplier *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded border px-3 py-2" />
              <input placeholder="Nomor Telepon / WA" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded border px-3 py-2 font-mono" />
              <input placeholder="Alamat" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded border px-3 py-2" />
              <input placeholder="Catatan" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded border px-3 py-2" />
              <div className="flex justify-end gap-2">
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
