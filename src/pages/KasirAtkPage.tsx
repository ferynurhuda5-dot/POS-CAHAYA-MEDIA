import React, { useEffect, useRef, useState } from 'react';
import { Barcode, Search, Trash2, CheckCircle2, User, Plus, Minus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatNumber } from '../lib/formatters';
import { ThermalReceiptModal } from '../components/ReceiptModals';

interface AtkCartItem {
  uid: string;
  productId: string;
  productUnitId: string | null;
  productName: string;
  unitName: string;
  conversionFactor: number;
  maxBaseStock: number;
  qty: number;
  unitPrice: number;
  discountAmount: number;
  availableUnits: any[];
}

export default function KasirAtkPage({ defaultPaper = '80mm' }: { defaultPaper?: '58mm' | '80mm' }) {
  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string>('ALL');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [cart, setCart] = useState<AtkCartItem[]>([]);
  const [globalDiscount, setGlobalDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<'TUNAI' | 'TRANSFER' | 'QRIS'>('TUNAI');
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [receiptData, setReceiptData] = useState<any>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  async function loadCatalog() {
    setLoading(true);
    try {
      const [prodRes, custRes, catRes] = await Promise.all([
        apiFetch('/api/products'),
        apiFetch('/api/customers'),
        apiFetch('/api/categories'),
      ]);
      setProducts(prodRes.products || []);
      setCustomers(custRes.customers || []);
      setCategories(catRes.categories || []);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCatalog();
  }, []);

  function addProductToCart(product: any, unitObj?: any) {
    setErrorMsg('');
    const chosenUnit = unitObj || product.units?.[0];
    const unitId = chosenUnit?.id || null;
    const unitName = chosenUnit?.unitName || product.baseUnit;
    const factor = Number(chosenUnit?.conversionFactor || 1);
    const price = Number(chosenUnit?.sellPrice ?? product.sellPrice);

    setCart((prev) => {
      const existing = prev.find(
        (c) => c.productId === product.id && c.productUnitId === unitId
      );
      if (existing) {
        return prev.map((c) => (c.uid === existing.uid ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        {
          uid: crypto.randomUUID(),
          productId: product.id,
          productUnitId: unitId,
          productName: product.name,
          unitName,
          conversionFactor: factor,
          maxBaseStock: Number(product.stockQty),
          qty: 1,
          unitPrice: price,
          discountAmount: 0,
          availableUnits: product.units || [],
        },
      ];
    });
  }

  function handleBarcodeEnter(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return;
    const code = search.trim();
    if (!code) return;

    for (const p of products) {
      if (p.barcode === code || p.code.toLowerCase() === code.toLowerCase()) {
        addProductToCart(p);
        setSearch('');
        return;
      }
      const matchedUnit = (p.units || []).find((u: any) => u.barcode === code);
      if (matchedUnit) {
        addProductToCart(p, matchedUnit);
        setSearch('');
        return;
      }
    }
  }

  function changeCartUnit(uid: string, unitId: string) {
    setCart((prev) =>
      prev.map((item) => {
        if (item.uid !== uid) return item;
        const found = item.availableUnits.find((u) => u.id === unitId);
        if (!found) return item;
        return {
          ...item,
          productUnitId: found.id,
          unitName: found.unitName,
          conversionFactor: Number(found.conversionFactor),
          unitPrice: Number(found.sellPrice),
        };
      })
    );
  }

  const subtotal = cart.reduce(
    (sum, item) => sum + Math.max(0, Math.round(item.qty * item.unitPrice - item.discountAmount)),
    0
  );
  const grandTotal = Math.max(0, subtotal - Number(globalDiscount || 0));
  const effectivePaid = paymentMethod === 'TUNAI' ? paidAmount : grandTotal;
  const changeAmount = paymentMethod === 'TUNAI' ? Math.max(0, paidAmount - grandTotal) : 0;

  async function handleCheckout() {
    if (cart.length === 0 || submitting) return;
    if (paymentMethod === 'TUNAI' && paidAmount < grandTotal) {
      setErrorMsg('Uang diterima kurang dari total pembayaran.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const cust = customers.find((c) => c.id === selectedCustomerId);
      const res = await apiFetch('/api/atk-sales', {
        method: 'POST',
        body: JSON.stringify({
          idempotencyKey: crypto.randomUUID(),
          customerId: cust?.id || null,
          customerName: cust?.name || 'Pelanggan Umum',
          items: cart.map((c) => ({
            productId: c.productId,
            productUnitId: c.productUnitId,
            productName: c.productName,
            unitName: c.unitName,
            qty: c.qty,
            unitPrice: c.unitPrice,
            discountAmount: c.discountAmount,
          })),
          discountAmount: globalDiscount,
          paidAmount: effectivePaid,
          paymentMethod,
          notes,
        }),
      });

      setReceiptData({
        invoiceNo: res.sale.invoiceNo,
        date: res.sale.saleDate,
        cashierName: res.sale.cashierName,
        customerName: res.sale.customerName,
        items: res.items,
        subtotal: Number(res.sale.subtotal),
        discountAmount: Number(res.sale.discountAmount),
        totalAmount: Number(res.sale.totalAmount),
        paidAmount: Number(res.sale.paidAmount),
        changeAmount: Number(res.sale.changeAmount),
        paymentMethod: res.sale.paymentMethod,
      });

      setCart([]);
      setGlobalDiscount(0);
      setPaidAmount(0);
      setNotes('');
      await loadCatalog();
      searchInputRef.current?.focus();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const filteredProducts = products.filter((p) => {
    if (selectedCatId !== 'ALL' && String(p.categoryId) !== selectedCatId) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.code.toLowerCase().includes(q) ||
      (p.barcode && p.barcode.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Kasir Transaksi ATK</h1>
          <p className="text-xs text-slate-500">
            Khusus penjualan retail alat tulis & perlengkapan kantor · Stok terpotong otomatis berdasarkan konversi satuan
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* KIRI: Pencarian, Scanner Barcode, & Katalog ATK */}
        <div className="flex flex-col rounded-lg border border-slate-200 bg-white lg:col-span-7">
          <div className="border-b border-slate-200 p-4 space-y-3">
            <div className="relative">
              <Barcode className="absolute left-3 top-2.5 h-5 w-5 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleBarcodeEnter}
                placeholder="Scan barcode (tekan Enter) atau cari nama / kode barang ATK..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-10 pr-4 text-sm focus:border-[#0F294A] focus:bg-white focus:outline-none"
                autoFocus
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCatId('ALL')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  selectedCatId === 'ALL'
                    ? 'bg-[#0F294A] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Semua Kategori
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCatId(String(cat.id))}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    selectedCatId === String(cat.id)
                      ? 'bg-[#0F294A] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid max-h-[62vh] grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2 xl:grid-cols-3">
            {loading ? (
              <p className="col-span-full py-10 text-center text-sm text-slate-400">Memuat katalog ATK...</p>
            ) : filteredProducts.length === 0 ? (
              <p className="col-span-full py-10 text-center text-sm text-slate-400">
                Produk ATK tidak ditemukan.
              </p>
            ) : (
              filteredProducts.map((p) => {
                const isLow = Number(p.stockQty) <= Number(p.minStock);
                const units = p.units?.length
                  ? p.units
                  : [{ id: null, unitName: p.baseUnit, sellPrice: p.sellPrice, conversionFactor: 1 }];
                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-3 transition hover:border-[#F97316]"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-mono">{p.code}</span>
                        <span>{p.categoryName}</span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900 line-clamp-2">{p.name}</h3>
                      <p className={`mt-1 text-xs tabular-nums ${isLow ? 'font-semibold text-red-600' : 'text-slate-500'}`}>
                        Stok: {formatNumber(p.stockQty)} {p.baseUnit}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {units.map((u: any, idx: number) => (
                        <button
                          key={u.id || idx}
                          type="button"
                          disabled={Number(p.stockQty) < Number(u.conversionFactor)}
                          onClick={() => addProductToCart(p, u.id ? u : undefined)}
                          className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-[#0F294A] transition hover:border-[#F97316] hover:bg-[#F97316] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          + {u.unitName} · {formatRupiah(u.sellPrice)}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* KANAN: Keranjang Kasir & Pembayaran Tunai/Transfer/QRIS */}
        <div className="flex flex-col rounded-lg border border-slate-200 bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 bg-[#0F294A] px-4 py-3 text-white rounded-t-lg">
            <h2 className="text-sm font-bold">Keranjang Kasir ATK</h2>
            <span className="font-mono text-xs text-orange-300 tabular-nums">{cart.length} item</span>
          </div>

          <div className="border-b border-slate-100 px-4 py-2.5 bg-slate-50">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <User className="h-3.5 w-3.5" />
              <span>Pelanggan:</span>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
              >
                <option value="">Pelanggan Umum</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.whatsapp})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="max-h-[34vh] flex-1 divide-y divide-slate-100 overflow-y-auto px-4">
            {cart.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                <Search className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                Pilih barang ATK di sebelah kiri atau scan barcode untuk memulai transaksi.
              </div>
            ) : (
              cart.map((item) => {
                const lineSub = Math.max(0, item.qty * item.unitPrice - item.discountAmount);
                return (
                  <div key={item.uid} className="py-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-slate-900">{item.productName}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-slate-500">
                          {item.availableUnits.length > 1 ? (
                            <select
                              value={item.productUnitId || ''}
                              onChange={(e) => changeCartUnit(item.uid, e.target.value)}
                              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-medium text-slate-800"
                            >
                              {item.availableUnits.map((u: any) => (
                                <option key={u.id} value={u.id}>
                                  {u.unitName} ({formatRupiah(u.sellPrice)})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span>
                              {formatRupiah(item.unitPrice)} / {item.unitName}
                            </span>
                          )}
                          <span>·</span>
                          <label className="inline-flex items-center gap-1">
                            <span>Diskon Rp</span>
                            <input
                              type="number"
                              min={0}
                              value={item.discountAmount}
                              onChange={(e) =>
                                setCart((prev) =>
                                  prev.map((c) =>
                                    c.uid === item.uid
                                      ? { ...c, discountAmount: Math.max(0, Number(e.target.value)) }
                                      : c
                                  )
                                )
                              }
                              className="w-16 rounded border border-slate-200 px-1.5 py-0.5 text-right font-mono tabular-nums"
                            />
                          </label>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setCart((prev) => prev.filter((c) => c.uid !== item.uid))}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Hapus item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev.map((c) => (c.uid === item.uid ? { ...c, qty: Math.max(1, c.qty - 1) } : c))
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-slate-50 hover:bg-slate-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          value={item.qty}
                          onChange={(e) =>
                            setCart((prev) =>
                              prev.map((c) =>
                                c.uid === item.uid ? { ...c, qty: Math.max(1, Number(e.target.value)) } : c
                              )
                            )
                          }
                          className="h-7 w-14 rounded border border-slate-300 text-center font-mono font-semibold tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev.map((c) => (c.uid === item.uid ? { ...c, qty: c.qty + 1 } : c))
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-slate-50 hover:bg-slate-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <span className="font-mono text-sm font-bold text-[#0F294A] tabular-nums">
                        {formatRupiah(lineSub)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Ringkasan Pembayaran */}
          <div className="border-t border-slate-200 bg-slate-50 p-4 space-y-3 rounded-b-lg">
            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono font-semibold text-slate-900">{formatRupiah(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Diskon Nota (Rp)</span>
                <input
                  type="number"
                  min={0}
                  value={globalDiscount}
                  onChange={(e) => setGlobalDiscount(Math.max(0, Number(e.target.value)))}
                  className="w-32 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono"
                />
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-[#0F294A]">
                <span>Total Pembayaran</span>
                <span className="font-mono text-lg text-[#F97316]">{formatRupiah(grandTotal)}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['TUNAI', 'TRANSFER', 'QRIS'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(m);
                    if (m !== 'TUNAI') setPaidAmount(grandTotal);
                  }}
                  className={`rounded-lg border py-2 text-xs font-bold transition ${
                    paymentMethod === m
                      ? 'border-[#0F294A] bg-[#0F294A] text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {paymentMethod === 'TUNAI' && (
              <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">Uang Diterima</span>
                  <input
                    type="number"
                    min={0}
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(Math.max(0, Number(e.target.value)))}
                    className="w-36 rounded border border-[#0F294A] px-2.5 py-1.5 text-right font-mono text-sm font-bold tabular-nums"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[grandTotal, 10000, 20000, 50000, 100000].map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPaidAmount(preset)}
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-mono font-medium text-slate-700 hover:bg-slate-200"
                    >
                      {idx === 0 ? 'Uang Pas' : formatRupiah(preset)}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-1.5 text-xs font-bold text-emerald-700 tabular-nums">
                  <span>Kembalian</span>
                  <span className="font-mono text-sm">{formatRupiah(changeAmount)}</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleCheckout}
              disabled={cart.length === 0 || submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#F97316] py-3 text-sm font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Menyimpan Transaksi...' : 'Proses Bayar & Cetak Struk ATK'}
            </button>
          </div>
        </div>
      </div>

      {receiptData && (
        <ThermalReceiptModal
          data={receiptData}
          defaultPaper={defaultPaper}
          onClose={() => setReceiptData(null)}
        />
      )}
    </div>
  );
}
