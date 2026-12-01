import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatNumber, getJakartaDateKey } from '../lib/formatters';
import {
  exportFinancialReportExcel,
  exportFinancialReportPDF,
  exportSalesReportExcel,
} from '../lib/exports';

export function LaporanPenjualanPage() {
  const today = getJakartaDateKey();
  const [start, setStart] = useState(today.slice(0, 7) + '-01');
  const [end, setEnd] = useState(today);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/reports/sales?start=${start}&end=${end}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [start, end]);

  function setPreset(mode: 'TODAY' | 'WEEK' | 'MONTH' | 'YEAR') {
    const now = new Date();
    if (mode === 'TODAY') {
      setStart(today);
      setEnd(today);
    } else if (mode === 'WEEK') {
      setStart(getJakartaDateKey(new Date(Date.now() - 6 * 86400000)));
      setEnd(today);
    } else if (mode === 'MONTH') {
      setStart(today.slice(0, 7) + '-01');
      setEnd(today);
    } else {
      setStart(`${now.getFullYear()}-01-01`);
      setEnd(today);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Laporan Penjualan Terpadu</h1>
          <p className="text-xs text-slate-500">Rekap penjualan Divisi ATK dan Jasa Percetakan per produk, kategori, dan layanan</p>
        </div>
        {data && (
          <button
            type="button"
            onClick={() => exportSalesReportExcel(data)}
            className="flex items-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 text-xs font-semibold text-white"
          >
            <FileSpreadsheet className="h-4 w-4" /> Ekspor Excel
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-4 text-xs">
        <button type="button" onClick={() => setPreset('TODAY')} className="rounded border px-3 py-1.5 font-semibold hover:bg-slate-50">Hari Ini</button>
        <button type="button" onClick={() => setPreset('WEEK')} className="rounded border px-3 py-1.5 font-semibold hover:bg-slate-50">Mingguan</button>
        <button type="button" onClick={() => setPreset('MONTH')} className="rounded border px-3 py-1.5 font-semibold hover:bg-slate-50">Bulan Ini</button>
        <button type="button" onClick={() => setPreset('YEAR')} className="rounded border px-3 py-1.5 font-semibold hover:bg-slate-50">Tahun Ini</button>
        <div className="ml-auto flex items-center gap-2">
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="rounded border px-2.5 py-1.5" />
          <span>s/d</span>
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="rounded border px-2.5 py-1.5" />
        </div>
      </div>

      {loading || !data ? (
        <div className="rounded-lg border bg-white p-10 text-center text-sm text-slate-400">Memuat laporan penjualan...</div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Penjualan Divisi ATK</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
                {formatRupiah(data.totals.atkSalesTotal)}
              </p>
              <p className="mt-1 text-xs text-slate-500">{data.totals.atkTransactionCount} transaksi kasir ATK</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Penjualan Jasa Percetakan</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#F97316] tabular-nums">
                {formatRupiah(data.totals.printingOrderTotal)}
              </p>
              <p className="mt-1 text-xs text-slate-500">{data.totals.printingOrderCount} pesanan percetakan</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="text-xs text-slate-500">Total Penjualan Gabungan</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                {formatRupiah(data.totals.grandTotal)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Akumulasi ATK + Percetakan</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-3 text-sm font-bold text-[#0F294A]">Penjualan Berdasarkan Produk ATK</h3>
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-slate-50 text-slate-600">
                  <tr>
                    <th className="py-2 px-2">Produk</th>
                    <th className="py-2 px-2">Kategori</th>
                    <th className="py-2 px-2 text-right">Qty</th>
                    <th className="py-2 px-2 text-right">Omzet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.byProduct.map((p: any, i: number) => (
                    <tr key={i}>
                      <td className="py-2 px-2 font-medium">{p.name}</td>
                      <td className="py-2 px-2 text-slate-500">{p.category}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{formatNumber(p.qty)}</td>
                      <td className="py-2 px-2 text-right font-mono font-semibold tabular-nums">{formatRupiah(p.omzet)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="mb-3 text-sm font-bold text-[#0F294A]">Penjualan Berdasarkan Jasa Percetakan</h3>
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-slate-50 text-slate-600">
                  <tr>
                    <th className="py-2 px-2">Layanan Cetak</th>
                    <th className="py-2 px-2 text-right">Qty</th>
                    <th className="py-2 px-2 text-right">Omzet</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.byService.map((s: any, i: number) => (
                    <tr key={i}>
                      <td className="py-2 px-2 font-medium">{s.name}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{formatNumber(s.qty)}</td>
                      <td className="py-2 px-2 text-right font-mono font-semibold tabular-nums">{formatRupiah(s.omzet)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function LaporanKeuanganPage() {
  const today = getJakartaDateKey();
  const [start, setStart] = useState(today.slice(0, 7) + '-01');
  const [end, setEnd] = useState(today);
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/reports/financial?start=${start}&end=${end}`);
      setReport(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [start, end]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Laporan Keuangan Terpadu</h1>
          <p className="text-xs text-slate-500">
            Menyatukan keuntungan Divisi ATK & Percetakan (tanpa hitung ganda DP), arus kas Tunai/Transfer/QRIS, piutang, dan valuasi stok
          </p>
        </div>
        {report && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => exportFinancialReportExcel(report)}
              className="flex items-center gap-1.5 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white"
            >
              <FileSpreadsheet className="h-4 w-4" /> Ekspor Excel
            </button>
            <button
              type="button"
              onClick={() => exportFinancialReportPDF(report)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
            >
              <Download className="h-4 w-4" /> Ekspor PDF
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-4 text-xs">
        <span className="font-semibold text-slate-700">Filter Periode:</span>
        <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="rounded border px-2.5 py-1.5" />
        <span>s/d</span>
        <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="rounded border px-2.5 py-1.5" />
      </div>

      {loading || !report ? (
        <div className="rounded-lg border bg-white p-10 text-center text-sm text-slate-400">Menghitung laporan keuangan...</div>
      ) : (
        <>
          {/* Perbandingan Laba Divisi ATK vs Percetakan vs Gabungan */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-[#0F294A]">Divisi ATK ({report.divisions.atk.transactionCount} Nota)</h3>
              <div className="mt-3 space-y-2 text-xs tabular-nums">
                <div className="flex justify-between"><span>Omzet ATK</span><span className="font-mono font-semibold">{formatRupiah(report.divisions.atk.omzet)}</span></div>
                <div className="flex justify-between"><span>HPP Barang ATK</span><span className="font-mono text-red-700">-{formatRupiah(report.divisions.atk.hpp)}</span></div>
                <div className="flex justify-between border-t pt-2 text-sm font-bold text-emerald-700">
                  <span>Laba Kotor ATK</span><span className="font-mono">{formatRupiah(report.divisions.atk.labaKotor)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-[#F97316]">Divisi Percetakan ({report.divisions.printing.orderCount} Order)</h3>
              <div className="mt-3 space-y-2 text-xs tabular-nums">
                <div className="flex justify-between"><span>Omzet Order Cetak</span><span className="font-mono font-semibold">{formatRupiah(report.divisions.printing.omzet)}</span></div>
                <div className="flex justify-between"><span>HPP Bahan Baku (BOM)</span><span className="font-mono text-red-700">-{formatRupiah(report.divisions.printing.hpp)}</span></div>
                <div className="flex justify-between border-t pt-2 text-sm font-bold text-emerald-700">
                  <span>Laba Kotor Percetakan</span><span className="font-mono">{formatRupiah(report.divisions.printing.labaKotor)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-[#0F294A]/20 bg-[#0F294A] p-5 text-white">
              <h3 className="text-sm font-bold text-orange-300">Total Gabungan Toko</h3>
              <div className="mt-3 space-y-2 text-xs tabular-nums">
                <div className="flex justify-between"><span>Total Omzet</span><span className="font-mono font-semibold">{formatRupiah(report.summary.omzet)}</span></div>
                <div className="flex justify-between"><span>Total HPP</span><span className="font-mono text-red-200">-{formatRupiah(report.summary.hpp)}</span></div>
                <div className="flex justify-between"><span>Laba Kotor</span><span className="font-mono font-semibold">{formatRupiah(report.summary.labaKotor)}</span></div>
                <div className="flex justify-between"><span>Biaya Operasional</span><span className="font-mono text-red-200">-{formatRupiah(report.summary.biayaOperasional)}</span></div>
                <div className="flex justify-between border-t border-white/20 pt-2 text-base font-bold text-orange-300">
                  <span>Laba Bersih</span><span className="font-mono">{formatRupiah(report.summary.labaBersih)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Laporan Pembayaran & Laporan Stok */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-bold text-[#0F294A]">Rekap Arus Kas Pembayaran Terpadu</h3>
              <div className="space-y-2 text-xs tabular-nums">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span>Pembayaran Tunai</span>
                  <span className="font-mono font-semibold">{formatRupiah(report.paymentBreakdown.tunai)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span>Transfer Bank</span>
                  <span className="font-mono font-semibold">{formatRupiah(report.paymentBreakdown.transfer)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span>QRIS</span>
                  <span className="font-mono font-semibold">{formatRupiah(report.paymentBreakdown.qris)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span>Total DP Diterima</span>
                  <span className="font-mono">{formatRupiah(report.paymentBreakdown.totalDp)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span>Total Pelunasan / Penuh / Cicilan</span>
                  <span className="font-mono">{formatRupiah(report.paymentBreakdown.totalPelunasan)}</span>
                </div>
                <div className="flex justify-between pt-2 text-sm font-bold text-amber-700">
                  <span>Total Piutang Pelanggan (Belum Lunas)</span>
                  <span className="font-mono">{formatRupiah(report.summary.piutangPelanggan)}</span>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-bold text-[#0F294A]">Laporan Persediaan & Stok</h3>
              <div className="space-y-2 text-xs tabular-nums">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span>Total Stok Masuk Periode Ini</span>
                  <span className="font-mono font-semibold text-emerald-700">+{formatNumber(report.stockReport.stockInQty)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span>Total Stok Keluar Periode Ini</span>
                  <span className="font-mono font-semibold text-red-600">-{formatNumber(report.stockReport.stockOutQty)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span>Nilai Persediaan Produk ATK</span>
                  <span className="font-mono">{formatRupiah(report.stockReport.productInventoryValue)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span>Nilai Persediaan Bahan Baku Cetak</span>
                  <span className="font-mono">{formatRupiah(report.stockReport.materialInventoryValue)}</span>
                </div>
                <div className="flex justify-between pt-2 text-sm font-bold text-[#0F294A]">
                  <span>Total Nilai Persediaan</span>
                  <span className="font-mono">{formatRupiah(report.stockReport.totalInventoryValue)}</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
