import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { RefreshCw, AlertTriangle, ArrowUpRight, Printer, ShoppingCart } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRupiah, formatNumber, formatTanggalWaktu, PRODUCTION_STATUS_META } from '../lib/formatters';
import type { PageId } from '../components/Sidebar';

export default function DashboardPage({ onNavigate }: { onNavigate: (p: PageId) => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [chartPeriod, setChartPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/dashboard');
      setData(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-lg border border-slate-200 bg-white p-4" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <p className="font-semibold">Gagal memuat dashboard</p>
        <p className="mt-1">{error}</p>
        <button
          type="button"
          onClick={loadDashboard}
          className="mt-3 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  const kpis = data.kpis;
  const chartData =
    chartPeriod === 'daily'
      ? data.charts.daily
      : chartPeriod === 'weekly'
      ? data.charts.weekly
      : data.charts.monthly;

  const divisionColors = ['#0F294A', '#F97316'];

  return (
    <div className="space-y-6">
      {/* Header & Aksi Cepat */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Dashboard Operasional</h1>
          <p className="text-sm text-slate-500">
            Ringkasan omzet, antrean cetak, piutang, dan stok Toko Cahaya Media · Krajan – Kepanjen
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('kasir')}
            className="flex items-center gap-2 rounded-lg bg-[#0F294A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163a66] whitespace-nowrap shrink-0"
          >
            <ShoppingCart className="h-4 w-4" /> Kasir ATK
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pesanan')}
            className="flex items-center gap-2 rounded-lg bg-[#F97316] px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-600 whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4" /> Pesanan Cetak Baru
          </button>
          <button
            type="button"
            onClick={loadDashboard}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Segarkan
          </button>
        </div>
      </div>

      {/* 8 Kartu KPI Utama */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Omzet Hari Ini</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
            {formatRupiah(kpis.todayOmzet)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            ATK {formatRupiah(kpis.todayAtkOmzet)} · Cetak {formatRupiah(kpis.todayPrintOmzet)}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Transaksi Hari Ini</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {kpis.todayTransactionsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {kpis.todayAtkCount} nota ATK · {kpis.todayOrdersCount} order cetak
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Estimasi Keuntungan Hari Ini</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatRupiah(kpis.todayProfit)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Laba kotor sebelum biaya operasional</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Pesanan Belum Selesai</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#F97316] tabular-nums">
            {kpis.unfinishedOrdersCount}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('produksi')}
            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#0F294A] hover:underline"
          >
            Lihat papan produksi <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Pesanan Siap Diambil</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {kpis.readyOrdersCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Menunggu pengambilan pelanggan</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Piutang Pelanggan</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {formatRupiah(kpis.totalReceivables)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Sisa tagihan order DP / cicilan</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Produk & Bahan Hampir Habis</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              kpis.lowStockCount > 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {kpis.lowStockCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Stok di bawah batas minimum</p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Ringkasan Stok ATK</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-[#0F294A] tabular-nums">
            {kpis.atkStockSummary.skuCount} SKU
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {formatNumber(kpis.atkStockSummary.totalQty)} unit · Nilai {formatRupiah(kpis.atkStockSummary.inventoryValue)}
          </p>
        </div>
      </div>

      {/* Grafik Penjualan & Perbandingan Divisi */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#0F294A]">Grafik Penjualan Gabungan</h2>
              <p className="text-xs text-slate-500">Perbandingan omzet Divisi ATK dan Jasa Percetakan</p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setChartPeriod(p)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    chartPeriod === p ? 'bg-white text-[#0F294A] shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p === 'daily' ? 'Harian' : p === 'weekly' ? 'Mingguan' : 'Bulanan'}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}rb` : String(v))}
                />
                <Tooltip
                  formatter={(value: any) => formatRupiah(Number(value))}
                  contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="atk" name="Divisi ATK" fill="#0F294A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="percetakan" name="Jasa Percetakan" fill="#F97316" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4">
          <h2 className="text-base font-bold text-[#0F294A]">Porsi Pendapatan Divisi</h2>
          <p className="text-xs text-slate-500">Akumulasi ATK vs Jasa Percetakan</p>
          <div className="mt-2 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.charts.divisionComparison}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {data.charts.divisionComparison.map((_: any, idx: number) => (
                    <Cell key={idx} fill={divisionColors[idx % divisionColors.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: any) => formatRupiah(Number(v))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
            {data.charts.divisionComparison.map((item: any, idx: number) => (
              <div key={item.name} className="flex items-center justify-between">
                <span className="font-medium text-slate-700">
                  <span
                    className="mr-2 inline-block h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: divisionColors[idx] }}
                  />
                  {item.name}
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatRupiah(item.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Aktivitas Terbaru & Peringatan Stok */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Transaksi ATK & Pembayaran DP Terbaru */}
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-[#0F294A]">Transaksi ATK & DP Terbaru</h3>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {data.activities.recentAtkSales.length === 0 ? (
              <p className="py-4 text-slate-400">Belum ada transaksi ATK.</p>
            ) : (
              data.activities.recentAtkSales.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-mono font-semibold text-slate-800">{s.invoiceNo}</p>
                    <p className="truncate text-slate-500">
                      {s.customerName} · {formatTanggalWaktu(s.saleDate)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-[#0F294A] tabular-nums">
                    {formatRupiah(s.totalAmount)}
                  </span>
                </div>
              ))
            )}
          </div>

          <h4 className="mt-4 border-t border-slate-100 pt-3 text-xs font-bold text-slate-700">
            Pembayaran DP Terbaru
          </h4>
          <div className="mt-2 divide-y divide-slate-100 text-xs">
            {data.activities.recentDpPayments.length === 0 ? (
              <p className="py-3 text-slate-400">Belum ada pembayaran DP.</p>
            ) : (
              data.activities.recentDpPayments.map((p: any) => (
                <div key={p.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-mono font-semibold text-slate-700">{p.receiptNo}</p>
                    <p className="text-slate-500">
                      {p.paymentMethod} · {formatTanggalWaktu(p.paymentDate)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-amber-700 tabular-nums">
                    {formatRupiah(p.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pesanan Cetak Terbaru & Pesanan Dilunasi */}
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-[#0F294A]">Pesanan Cetak Terbaru</h3>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {data.activities.recentOrders.length === 0 ? (
              <p className="py-4 text-slate-400">Belum ada pesanan cetak.</p>
            ) : (
              data.activities.recentOrders.map((o: any) => (
                <div key={o.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-semibold text-slate-800">
                      {o.customerName} · <span className="font-mono text-slate-500">{o.orderNo}</span>
                    </p>
                    <p className="text-slate-500">
                      {PRODUCTION_STATUS_META[o.productionStatus]?.label || o.productionStatus} ·{' '}
                      {formatRupiah(o.totalAmount)}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-[#F97316]">
                    {o.paymentStatus}
                  </span>
                </div>
              ))
            )}
          </div>

          <h4 className="mt-4 border-t border-slate-100 pt-3 text-xs font-bold text-slate-700">
            Pesanan yang Telah Dilunasi
          </h4>
          <div className="mt-2 divide-y divide-slate-100 text-xs">
            {data.activities.recentlyPaidOrders.length === 0 ? (
              <p className="py-3 text-slate-400">Belum ada pesanan lunas.</p>
            ) : (
              data.activities.recentlyPaidOrders.map((o: any) => (
                <div key={o.id} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-semibold text-slate-800">{o.customerName}</p>
                    <p className="font-mono text-slate-500">{o.orderNo}</p>
                  </div>
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatRupiah(o.totalAmount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Peringatan Stok Menipis */}
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F294A]">
              <AlertTriangle className="h-4 w-4 text-red-600" /> Peringatan Stok Menipis
            </h3>
            <span className="font-mono text-xs font-bold text-red-600 tabular-nums">
              {data.activities.lowStockAlerts.length} item
            </span>
          </div>
          <div className="mt-3 divide-y divide-slate-100 text-xs">
            {data.activities.lowStockAlerts.length === 0 ? (
              <p className="py-6 text-center text-emerald-700">Seluruh stok produk dan bahan baku aman.</p>
            ) : (
              data.activities.lowStockAlerts.map((item: any) => (
                <div key={item.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-semibold text-slate-800">{item.name}</p>
                    <p className="text-slate-500">
                      {item.type} · Min: {formatNumber(item.minStock)} {item.unit}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-red-600 tabular-nums">
                    Sisa {formatNumber(item.stock)} {item.unit}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
