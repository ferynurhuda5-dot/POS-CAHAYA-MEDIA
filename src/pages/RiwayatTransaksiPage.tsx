import React, { useEffect, useState } from 'react';
import { Search, Printer, RotateCcw } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatTanggalWaktu } from '../lib/formatters';
import { ThermalReceiptModal, PaymentReceiptModal } from '../components/ReceiptModals';
import type { RoleCode } from '../server/middleware/auth';

export default function RiwayatTransaksiPage({ userRole }: { userRole: RoleCode }) {
  const [tab, setTab] = useState<'ATK' | 'PAYMENTS'>('ATK');
  const [sales, setSales] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [reprintSale, setReprintSale] = useState<any>(null);
  const [reprintPay, setReprintPay] = useState<any>(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [sRes, pRes] = await Promise.all([
        apiFetch('/api/atk-sales'),
        apiFetch('/api/payments'),
      ]);
      setSales(sRes.sales || []);
      setPayments(pRes.payments || []);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleVoidSale(sale: any) {
    const reason = window.prompt(`Alasan membatalkan nota ${sale.invoiceNo} (stok ATK akan dikembalikan):`);
    if (reason === null) return;
    try {
      await apiFetch(`/api/atk-sales/${sale.id}/void`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  }

  const filteredSales = sales.filter((s) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return s.invoiceNo.toLowerCase().includes(q) || s.customerName.toLowerCase().includes(q);
  });

  const filteredPayments = payments.filter((p) => {
    if (sourceFilter !== 'ALL' && p.sourceType !== sourceFilter) return false;
    if (methodFilter !== 'ALL' && p.paymentMethod !== methodFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.receiptNo.toLowerCase().includes(q) ||
      p.referenceNo.toLowerCase().includes(q) ||
      p.customerName.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Riwayat Transaksi & Pembayaran Terpadu</h1>
        <p className="text-xs text-slate-500">
          Lihat riwayat nota penjualan ATK dan satu buku besar pembayaran masuk (Tunai / Transfer / QRIS) dari ATK maupun Percetakan
        </p>
      </div>

      {errorMsg && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">{errorMsg}</div>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('ATK')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold ${
              tab === 'ATK' ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Riwayat Kasir ATK ({sales.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('PAYMENTS')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold ${
              tab === 'PAYMENTS' ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Buku Besar Pembayaran Terpadu ({payments.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor nota / pelanggan..."
              className="rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs"
            />
          </div>
          {tab === 'PAYMENTS' && (
            <>
              <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
                <option value="ALL">Semua Sumber</option>
                <option value="ATK_SALE">Kasir ATK</option>
                <option value="PRINTING_ORDER">Pesanan Percetakan</option>
              </select>
              <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs">
                <option value="ALL">Semua Metode</option>
                <option value="TUNAI">Tunai</option>
                <option value="TRANSFER">Transfer</option>
                <option value="QRIS">QRIS</option>
              </select>
            </>
          )}
        </div>
      </div>

      {tab === 'ATK' ? (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">No. Invoice</th>
                <th className="px-4 py-3 font-semibold">Waktu & Kasir</th>
                <th className="px-4 py-3 font-semibold">Pelanggan</th>
                <th className="px-4 py-3 font-semibold">Barang ATK</th>
                <th className="px-4 py-3 font-semibold">Metode / Status</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="py-10 text-center text-slate-400">Memuat riwayat...</td></tr>
              ) : (
                filteredSales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-[#0F294A]">{s.invoiceNo}</td>
                    <td className="px-4 py-3">
                      <p className="font-mono">{formatTanggalWaktu(s.saleDate)}</p>
                      <p className="text-slate-500">{s.cashierName}</p>
                    </td>
                    <td className="px-4 py-3">{s.customerName}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {(s.items || []).map((it: any) => `${it.productName} (${Number(it.qty)} ${it.unitName})`).join(', ')}
                    </td>
                    <td className="px-4 py-3">
                      <span className={s.paymentStatus === 'VOID' ? 'font-bold text-red-600' : 'font-semibold text-emerald-700'}>
                        {s.paymentMethod} · {s.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">{formatRupiah(s.totalAmount)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setReprintSale({
                              invoiceNo: s.invoiceNo,
                              date: s.saleDate,
                              cashierName: s.cashierName,
                              customerName: s.customerName,
                              items: s.items,
                              subtotal: Number(s.subtotal),
                              discountAmount: Number(s.discountAmount),
                              totalAmount: Number(s.totalAmount),
                              paidAmount: Number(s.paidAmount),
                              changeAmount: Number(s.changeAmount),
                              paymentMethod: s.paymentMethod,
                            })
                          }
                          className="rounded border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                          title="Cetak Ulang Struk"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        {userRole === 'ADMIN' && s.paymentStatus !== 'VOID' && (
                          <button
                            type="button"
                            onClick={() => handleVoidSale(s)}
                            className="rounded border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            title="Batalkan Transaksi & Kembalikan Stok"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">No. Kwitansi</th>
                <th className="px-4 py-3 font-semibold">Tanggal Bayar</th>
                <th className="px-4 py-3 font-semibold">Sumber & Referensi</th>
                <th className="px-4 py-3 font-semibold">Pelanggan</th>
                <th className="px-4 py-3 font-semibold">Jenis & Metode</th>
                <th className="px-4 py-3 text-right font-semibold">Nominal</th>
                <th className="px-4 py-3 text-right font-semibold">Bukti</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPayments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-bold text-[#0F294A]">{p.receiptNo}</td>
                  <td className="px-4 py-3 font-mono text-slate-600">{formatTanggalWaktu(p.paymentDate)}</td>
                  <td className="px-4 py-3">
                    <span className="font-semibold">{p.sourceType === 'ATK_SALE' ? 'Kasir ATK' : 'Order Cetak'}</span>
                    {' · '}
                    <span className="font-mono text-slate-600">{p.referenceNo}</span>
                  </td>
                  <td className="px-4 py-3">{p.customerName}</td>
                  <td className="px-4 py-3">
                    {p.paymentType} · {p.paymentMethod}
                    {p.status === 'VOID' && <span className="ml-1 font-bold text-red-600">(VOID)</span>}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                    {formatRupiah(p.amount)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setReprintPay({
                          payment: p,
                          referenceNo: p.referenceNo,
                          customerName: p.customerName,
                        })
                      }
                      className="rounded border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                    >
                      <Printer className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {reprintSale && <ThermalReceiptModal data={reprintSale} onClose={() => setReprintSale(null)} />}
      {reprintPay && (
        <PaymentReceiptModal
          payment={reprintPay.payment}
          referenceNo={reprintPay.referenceNo}
          customerName={reprintPay.customerName}
          onClose={() => setReprintPay(null)}
        />
      )}
    </div>
  );
}
