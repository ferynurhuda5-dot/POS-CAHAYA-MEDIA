import React, { useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Printer,
  Wallet,
  Clock,
  Calculator,
  Trash2,
  Eye,
  X,
  FileText,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import {
  formatRupiah,
  formatTanggal,
  formatTanggalWaktu,
  PRODUCTION_STATUS_META,
  PAYMENT_STATUS_META,
} from '../lib/formatters';
import {
  calculateBannerPrice,
  calculateTieredPrice,
  calculateCustomServicePrice,
} from '../lib/calculators';
import { OrderNotaModal, PaymentReceiptModal } from '../components/ReceiptModals';

export default function PesananPercetakanPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [detailOrder, setDetailOrder] = useState<any>(null);
  const [notaOrder, setNotaOrder] = useState<any>(null);
  const [payOrder, setPayOrder] = useState<any>(null);
  const [paymentReceipt, setPaymentReceipt] = useState<any>(null);

  // Payment Modal State
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<'TUNAI' | 'TRANSFER' | 'QRIS'>('TUNAI');
  const [payNotes, setPayNotes] = useState('');
  const [paySubmitting, setPaySubmitting] = useState(false);

  // New Order Form State
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [custName, setCustName] = useState('');
  const [custWa, setCustWa] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [orderNotes, setOrderNotes] = useState('');
  const [orderItems, setOrderItems] = useState<any[]>([]);
  const [globalDiscount, setGlobalDiscount] = useState(0);
  const [initialPayment, setInitialPayment] = useState(0);
  const [initialPayMethod, setInitialPayMethod] = useState<'TUNAI' | 'TRANSFER' | 'QRIS'>('TUNAI');
  const [createSubmitting, setCreateSubmitting] = useState(false);

  // Calculator Tabs inside Create Order
  const [calcTab, setCalcTab] = useState<'TIERED' | 'BANNER' | 'CUSTOM' | 'ADDON'>('TIERED');
  const [tieredCode, setTieredCode] = useState('SRV-FC');
  const [tieredQty, setTieredQty] = useState(50);
  const [tieredSpecs, setTieredSpecs] = useState('');

  const [bannerForm, setBannerForm] = useState({
    length: 200,
    width: 100,
    unit: 'cm' as 'cm' | 'm',
    qty: 1,
    materialType: 'Flexi China 280gr',
    designSpecs: '',
    designFileUrl: '',
    designFee: 0,
    finishingFee: 0,
    discount: 0,
  });

  const [customForm, setCustomForm] = useState({
    serviceId: '',
    serviceName: 'Cetak Brosur A4',
    printSize: 'A4 (21x29.7 cm)',
    materialType: 'Art Paper 150gr',
    qty: 100,
    unitPrice: 650,
    designFee: 0,
    finishingFee: 0,
    discount: 0,
    designSpecs: '',
    designFileUrl: '',
  });

  async function loadAll() {
    setLoading(true);
    try {
      const [ordRes, srvRes, custRes] = await Promise.all([
        apiFetch('/api/printing-orders'),
        apiFetch('/api/services'),
        apiFetch('/api/customers'),
      ]);
      setOrders(ordRes.orders || []);
      setServices(srvRes.services || []);
      setCustomers(custRes.customers || []);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function handleSelectExistingCustomer(custId: string) {
    setSelectedCustomerId(custId);
    const found = customers.find((c) => c.id === custId);
    if (found) {
      setCustName(found.name);
      setCustWa(found.whatsapp);
    }
  }

  function addTieredItem() {
    const srv = services.find((s) => s.code === tieredCode);
    if (!srv) return;
    const calc = calculateTieredPrice(tieredQty, srv.tiers || [], Number(srv.basePrice));
    setOrderItems((prev) => [
      ...prev,
      {
        uid: crypto.randomUUID(),
        serviceId: srv.id,
        itemCategory: 'SERVICE',
        serviceName: `${srv.name} (${calc.tierName})`,
        printSize: 'A4 / F4',
        materialType: 'HVS 75gr',
        qty: tieredQty,
        unitPrice: calc.unitPrice,
        designFee: 0,
        finishingFee: 0,
        discountAmount: 0,
        designSpecs: tieredSpecs,
        subtotal: calc.total,
      },
    ]);
    setTieredSpecs('');
  }

  function addBannerItem() {
    const srv = services.find((s) => s.code === 'SRV-BNR');
    const calc = calculateBannerPrice({
      length: bannerForm.length,
      width: bannerForm.width,
      unit: bannerForm.unit,
      pricePerM2: Number(srv?.basePrice || 25000),
      qty: bannerForm.qty,
      designFee: bannerForm.designFee,
      finishingFee: bannerForm.finishingFee,
      discount: bannerForm.discount,
    });

    setOrderItems((prev) => [
      ...prev,
      {
        uid: crypto.randomUUID(),
        serviceId: srv?.id || null,
        itemCategory: 'SERVICE',
        serviceName: 'Cetak Banner / Spanduk',
        printSize: `${calc.lengthM}m × ${calc.widthM}m (${calc.areaM2} m²)`,
        materialType: bannerForm.materialType,
        qty: bannerForm.qty,
        widthM: calc.lengthM,
        heightM: calc.widthM,
        unitPrice: calc.unitPricePerPrint,
        designFee: bannerForm.designFee,
        finishingFee: bannerForm.finishingFee,
        discountAmount: bannerForm.discount,
        designSpecs: bannerForm.designSpecs,
        designFileUrl: bannerForm.designFileUrl,
        subtotal: calc.total,
      },
    ]);
  }

  function addCustomItem() {
    const calc = calculateCustomServicePrice({
      qty: customForm.qty,
      unitPrice: customForm.unitPrice,
      designFee: customForm.designFee,
      finishingFee: customForm.finishingFee,
      discount: customForm.discount,
    });
    const matchedSrv = services.find((s) => s.id === customForm.serviceId);
    setOrderItems((prev) => [
      ...prev,
      {
        uid: crypto.randomUUID(),
        serviceId: matchedSrv?.id || null,
        itemCategory: 'SERVICE',
        serviceName: customForm.serviceName || matchedSrv?.name || 'Layanan Cetak Custom',
        printSize: customForm.printSize,
        materialType: customForm.materialType,
        qty: customForm.qty,
        unitPrice: customForm.unitPrice,
        designFee: customForm.designFee,
        finishingFee: customForm.finishingFee,
        discountAmount: customForm.discount,
        designSpecs: customForm.designSpecs,
        designFileUrl: customForm.designFileUrl,
        subtotal: calc.total,
      },
    ]);
  }

  function addAddonItem(srv: any) {
    setOrderItems((prev) => [
      ...prev,
      {
        uid: crypto.randomUUID(),
        serviceId: srv.id,
        itemCategory: 'ADDON',
        serviceName: srv.name,
        printSize: '-',
        materialType: '-',
        qty: 1,
        unitPrice: Number(srv.basePrice),
        designFee: 0,
        finishingFee: 0,
        discountAmount: 0,
        subtotal: Number(srv.basePrice),
      },
    ]);
  }

  const orderSubtotal = orderItems.reduce((s, it) => s + Number(it.subtotal), 0);
  const orderGrandTotal = Math.max(0, orderSubtotal - Number(globalDiscount || 0));

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    if (createSubmitting || orderItems.length === 0) return;
    setCreateSubmitting(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/printing-orders', {
        method: 'POST',
        body: JSON.stringify({
          idempotencyKey: crypto.randomUUID(),
          customerId: selectedCustomerId || null,
          customerName: custName,
          customerWhatsapp: custWa,
          dueDate,
          items: orderItems,
          discountAmount: globalDiscount,
          initialPayment,
          paymentMethod: initialPayMethod,
          notes: orderNotes,
        }),
      });
      setShowCreateModal(false);
      setOrderItems([]);
      setCustName('');
      setCustWa('');
      setSelectedCustomerId('');
      setGlobalDiscount(0);
      setInitialPayment(0);
      setOrderNotes('');
      await loadAll();
      // Fetch full order for immediate Nota printing
      const updatedList = await apiFetch('/api/printing-orders');
      const createdFull = (updatedList.orders || []).find((o: any) => o.id === res.order.id);
      if (createdFull) setNotaOrder(createdFull);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setCreateSubmitting(false);
    }
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payOrder || paySubmitting) return;
    setPaySubmitting(true);
    setErrorMsg('');
    try {
      const res = await apiFetch('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          sourceType: 'PRINTING_ORDER',
          referenceId: payOrder.id,
          amount: payAmount,
          tenderedAmount: payAmount,
          paymentMethod: payMethod,
          notes: payNotes,
        }),
      });
      const currentOrder = payOrder;
      setPayOrder(null);
      setPayNotes('');
      await loadAll();
      setPaymentReceipt({
        payment: res.payment,
        referenceNo: currentOrder.orderNo,
        customerName: currentOrder.customerName,
      });
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setPaySubmitting(false);
    }
  }

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.productionStatus !== statusFilter) return false;
    if (dateFilter && new Date(o.orderDate).toISOString().slice(0, 10) !== dateFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        o.orderNo.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerWhatsapp.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const paginatedOrders = filteredOrders.slice((page - 1) * pageSize, page * pageSize);

  const bannerPreview = calculateBannerPrice({
    length: bannerForm.length,
    width: bannerForm.width,
    unit: bannerForm.unit,
    pricePerM2: Number(services.find((s) => s.code === 'SRV-BNR')?.basePrice || 25000),
    qty: bannerForm.qty,
    designFee: bannerForm.designFee,
    finishingFee: bannerForm.finishingFee,
    discount: bannerForm.discount,
  });

  const tieredPreview = calculateTieredPrice(
    tieredQty,
    services.find((s) => s.code === tieredCode)?.tiers || [],
    Number(services.find((s) => s.code === tieredCode)?.basePrice || 300)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Pesanan Percetakan</h1>
          <p className="text-xs text-slate-500">
            Manajemen order jasa cetak, kalkulator ukuran/tingkatan, DP/cicilan, dan pengurangan bahan baku otomatis
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 rounded-lg bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" /> Buat Pesanan Cetak
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nomor order, nama pelanggan, atau nomor WhatsApp..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-[#0F294A] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="ALL">Semua Status Produksi</option>
          {Object.entries(PRODUCTION_STATUS_META).map(([key, meta]) => (
            <option key={key} value={key}>
              {meta.label}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {/* Tabel Pesanan */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">No. Order & Tanggal</th>
                <th className="px-4 py-3 font-semibold">Pelanggan & WA</th>
                <th className="px-4 py-3 font-semibold">Target Selesai</th>
                <th className="px-4 py-3 font-semibold">Status Produksi</th>
                <th className="px-4 py-3 text-right font-semibold">Total / Sisa</th>
                <th className="px-4 py-3 font-semibold">Pembayaran</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Memuat pesanan percetakan...
                  </td>
                </tr>
              ) : paginatedOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Tidak ada pesanan percetakan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((o) => {
                  const prodMeta = PRODUCTION_STATUS_META[o.productionStatus] || {
                    label: o.productionStatus,
                    colorClass: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  const payMeta = PAYMENT_STATUS_META[o.paymentStatus] || {
                    label: o.paymentStatus,
                    colorClass: 'bg-slate-100 text-slate-700 border-slate-200',
                  };

                  return (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-mono font-bold text-[#0F294A]">{o.orderNo}</p>
                        <p className="text-slate-500">{formatTanggal(o.orderDate)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{o.customerName}</p>
                        <p className="font-mono text-slate-500">{o.customerWhatsapp}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono font-medium text-slate-800">{formatTanggal(o.dueDate)}</p>
                        {(o.isOverdue || o.isDeadlineSoon) && (
                          <p className="mt-0.5 flex items-center gap-1 font-semibold text-red-600">
                            <Clock className="h-3 w-3" /> {o.isOverdue ? 'Lewat Tenggat' : 'Mendekati Tenggat'}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${prodMeta.colorClass}`}>
                          {prodMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <p className="font-bold text-slate-900">{formatRupiah(o.totalAmount)}</p>
                        {Number(o.remainingAmount) > 0 && (
                          <p className="text-[11px] text-amber-700">Sisa {formatRupiah(o.remainingAmount)}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${payMeta.colorClass}`}>
                          {payMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailOrder(o)}
                            className="rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-100"
                            title="Detail & Riwayat"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setNotaOrder(o)}
                            className="rounded border border-slate-200 px-2 py-1 text-slate-700 hover:bg-slate-100"
                            title="Cetak Nota Pesanan"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          {o.paymentStatus !== 'LUNAS' && o.productionStatus !== 'CANCELLED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayOrder(o);
                                setPayAmount(Number(o.remainingAmount));
                              }}
                              className="inline-flex items-center gap-1 rounded bg-[#0F294A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#163b69]"
                            >
                              <Wallet className="h-3 w-3" /> Bayar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>
            Menampilkan {paginatedOrders.length} dari {filteredOrders.length} pesanan
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <span className="px-2 font-mono">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded border border-slate-300 px-2.5 py-1 disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </div>

      {/* MODAL BUAT PESANAN PERCETAKAN BARU */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#0F294A]">Buat Pesanan Percetakan Baru</h2>
                <p className="text-xs text-slate-500">Gunakan kalkulator otomatis di bawah untuk menambahkan item cetak</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-5">
              {/* Pelanggan & Tenggat */}
              <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Pilih Pelanggan</label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => handleSelectExistingCustomer(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  >
                    <option value="">-- Pelanggan Baru --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.whatsapp})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Nama Pelanggan *</label>
                  <input
                    required
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="Contoh: Ibu Rina / SMKN 1"
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Nomor WhatsApp *</label>
                  <input
                    required
                    value={custWa}
                    onChange={(e) => setCustWa(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Target Selesai *</label>
                  <input
                    type="datetime-local"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              {/* Kalkulator Jasa Percetakan & Add-On */}
              <div className="rounded-lg border border-slate-200 p-4">
                <div className="mb-3 flex flex-wrap gap-1.5 border-b border-slate-100 pb-3">
                  {[
                    { id: 'TIERED', label: 'Fotokopi & Print (Bertingkat)' },
                    { id: 'BANNER', label: 'Kalkulator Banner / Spanduk' },
                    { id: 'CUSTOM', label: 'Brosur / Undangan / Custom' },
                    { id: 'ADDON', label: 'Biaya Tambahan (Add-on)' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCalcTab(t.id as any)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                        calcTab === t.id ? 'bg-[#0F294A] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {calcTab === 'TIERED' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-end">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Jenis Layanan</label>
                      <select
                        value={tieredCode}
                        onChange={(e) => setTieredCode(e.target.value)}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-2 text-xs"
                      >
                        <option value="SRV-FC">Fotokopi</option>
                        <option value="SRV-PBW">Print Hitam Putih</option>
                        <option value="SRV-PCLR">Print Warna</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Jumlah Lembar</label>
                      <input
                        type="number"
                        min={1}
                        value={tieredQty}
                        onChange={(e) => setTieredQty(Math.max(1, Number(e.target.value)))}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-2 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Catatan / File</label>
                      <input
                        value={tieredSpecs}
                        onChange={(e) => setTieredSpecs(e.target.value)}
                        placeholder="Bolak-balik / nama file"
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-2 text-xs"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs">
                        <p className="text-slate-500">{tieredPreview.tierName}</p>
                        <p className="font-mono font-bold text-[#0F294A]">{formatRupiah(tieredPreview.total)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={addTieredItem}
                        className="rounded-lg bg-[#0F294A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#173b69]"
                      >
                        + Tambah
                      </button>
                    </div>
                  </div>
                )}

                {calcTab === 'BANNER' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Panjang</label>
                        <input
                          type="number"
                          min={1}
                          step="0.1"
                          value={bannerForm.length}
                          onChange={(e) => setBannerForm({ ...bannerForm, length: Number(e.target.value) })}
                          className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Lebar</label>
                        <input
                          type="number"
                          min={1}
                          step="0.1"
                          value={bannerForm.width}
                          onChange={(e) => setBannerForm({ ...bannerForm, width: Number(e.target.value) })}
                          className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Satuan</label>
                        <select
                          value={bannerForm.unit}
                          onChange={(e) => setBannerForm({ ...bannerForm, unit: e.target.value as 'cm' | 'm' })}
                          className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                        >
                          <option value="cm">cm (otomatis ke m)</option>
                          <option value="m">meter (m)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Qty</label>
                        <input
                          type="number"
                          min={1}
                          value={bannerForm.qty}
                          onChange={(e) => setBannerForm({ ...bannerForm, qty: Math.max(1, Number(e.target.value)) })}
                          className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Biaya Desain</label>
                        <input
                          type="number"
                          min={0}
                          value={bannerForm.designFee}
                          onChange={(e) => setBannerForm({ ...bannerForm, designFee: Number(e.target.value) })}
                          className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">Biaya Finishing</label>
                        <input
                          type="number"
                          min={0}
                          value={bannerForm.finishingFee}
                          onChange={(e) => setBannerForm({ ...bannerForm, finishingFee: Number(e.target.value) })}
                          className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 items-end">
                      <input
                        placeholder="Jenis Bahan (mis. Flexi 280gr)"
                        value={bannerForm.materialType}
                        onChange={(e) => setBannerForm({ ...bannerForm, materialType: e.target.value })}
                        className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <input
                        placeholder="Nama file desain / tautan Google Drive"
                        value={bannerForm.designFileUrl}
                        onChange={(e) => setBannerForm({ ...bannerForm, designFileUrl: e.target.value })}
                        className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs">
                          <span className="text-slate-500">Luas {bannerPreview.areaM2} m² · </span>
                          <span className="font-mono font-bold text-[#F97316]">{formatRupiah(bannerPreview.total)}</span>
                        </div>
                        <button
                          type="button"
                          onClick={addBannerItem}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0F294A] px-3 py-2 text-xs font-semibold text-white"
                        >
                          <Calculator className="h-3.5 w-3.5" /> + Banner
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {calcTab === 'CUSTOM' && (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 items-end">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Kategori Jasa</label>
                      <select
                        value={customForm.serviceId}
                        onChange={(e) => {
                          const s = services.find((x) => x.id === e.target.value);
                          setCustomForm({
                            ...customForm,
                            serviceId: e.target.value,
                            serviceName: s?.name || customForm.serviceName,
                            unitPrice: s ? Number(s.basePrice) : customForm.unitPrice,
                          });
                        }}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      >
                        <option value="">-- Layanan Custom --</option>
                        {services
                          .filter((s) => !s.isAddon)
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Nama Layanan</label>
                      <input
                        value={customForm.serviceName}
                        onChange={(e) => setCustomForm({ ...customForm, serviceName: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Ukuran</label>
                      <input
                        value={customForm.printSize}
                        onChange={(e) => setCustomForm({ ...customForm, printSize: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Bahan</label>
                      <input
                        value={customForm.materialType}
                        onChange={(e) => setCustomForm({ ...customForm, materialType: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Jumlah</label>
                      <input
                        type="number"
                        min={1}
                        value={customForm.qty}
                        onChange={(e) => setCustomForm({ ...customForm, qty: Math.max(1, Number(e.target.value)) })}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Harga Satuan</label>
                      <input
                        type="number"
                        min={0}
                        value={customForm.unitPrice}
                        onChange={(e) => setCustomForm({ ...customForm, unitPrice: Number(e.target.value) })}
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Desain + Finishing</label>
                      <div className="mt-1 flex gap-1">
                        <input
                          type="number"
                          min={0}
                          placeholder="Desain"
                          value={customForm.designFee}
                          onChange={(e) => setCustomForm({ ...customForm, designFee: Number(e.target.value) })}
                          className="w-1/2 rounded border border-slate-300 px-2 py-1.5 text-xs font-mono"
                        />
                        <input
                          type="number"
                          min={0}
                          placeholder="Finish"
                          value={customForm.finishingFee}
                          onChange={(e) => setCustomForm({ ...customForm, finishingFee: Number(e.target.value) })}
                          className="w-1/2 rounded border border-slate-300 px-2 py-1.5 text-xs font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={addCustomItem}
                        className="w-full rounded-lg bg-[#0F294A] px-3 py-2 text-xs font-semibold text-white"
                      >
                        + Tambah Layanan
                      </button>
                    </div>
                  </div>
                )}

                {calcTab === 'ADDON' && (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {services
                      .filter((s) => s.isAddon)
                      .map((addon) => (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() => addAddonItem(addon)}
                          className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:border-[#F97316] hover:bg-orange-50"
                        >
                          <span className="font-semibold text-slate-800">{addon.name}</span>
                          <span className="font-mono font-bold text-[#F97316]">
                            {formatRupiah(addon.basePrice)}
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* Daftar Item Pesanan */}
              <div className="rounded-lg border border-slate-200">
                <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700">
                  Item Dalam Pesanan ({orderItems.length})
                </div>
                {orderItems.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">Belum ada item ditambahkan.</p>
                ) : (
                  <div className="divide-y divide-slate-100 px-4">
                    {orderItems.map((it) => (
                      <div key={it.uid} className="flex items-center justify-between py-2.5 text-xs">
                        <div>
                          <p className="font-semibold text-slate-900">{it.serviceName}</p>
                          <p className="text-slate-500">
                            Qty: {it.qty} · {it.printSize} · {it.materialType}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-[#0F294A]">{formatRupiah(it.subtotal)}</span>
                          <button
                            type="button"
                            onClick={() => setOrderItems((prev) => prev.filter((x) => x.uid !== it.uid))}
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Pembayaran Awal (DP / Lunas) & Catatan */}
              <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">Catatan Khusus Pesanan</label>
                  <textarea
                    rows={3}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Instruksi warna, margin potong, lubang mata ayam, dll."
                    className="w-full rounded border border-slate-300 bg-white p-2 text-xs"
                  />
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span>Total Pesanan</span>
                    <span className="font-mono text-base font-bold text-[#0F294A]">
                      {formatRupiah(orderGrandTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Diskon (Rp)</span>
                    <input
                      type="number"
                      min={0}
                      value={globalDiscount}
                      onChange={(e) => setGlobalDiscount(Math.max(0, Number(e.target.value)))}
                      className="w-36 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Pembayaran Awal / DP (Rp)</span>
                    <input
                      type="number"
                      min={0}
                      max={orderGrandTotal}
                      value={initialPayment}
                      onChange={(e) => setInitialPayment(Math.max(0, Number(e.target.value)))}
                      className="w-36 rounded border border-[#0F294A] bg-white px-2 py-1 text-right font-mono font-bold"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Metode Bayar</span>
                    <select
                      value={initialPayMethod}
                      onChange={(e) => setInitialPayMethod(e.target.value as any)}
                      className="w-36 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="TUNAI">Tunai</option>
                      <option value="TRANSFER">Transfer Bank</option>
                      <option value="QRIS">QRIS</option>
                    </select>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-amber-700">
                    <span>Sisa Tagihan</span>
                    <span className="font-mono">
                      {formatRupiah(Math.max(0, orderGrandTotal - initialPayment))}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={orderItems.length === 0 || createSubmitting}
                  className="rounded-lg bg-[#F97316] px-6 py-2.5 text-xs font-bold text-white hover:bg-orange-600 disabled:opacity-50"
                >
                  {createSubmitting ? 'Menyimpan...' : 'Simpan Pesanan & Cetak Nota'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PEMBAYARAN TERPADU (DP / CICILAN / PELUNASAN) */}
      {payOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-[#0F294A]">Pembayaran Pesanan {payOrder.orderNo}</h3>
              <button type="button" onClick={() => setPayOrder(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
              <div className="rounded bg-slate-50 p-3 space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span>Pelanggan</span>
                  <span className="font-semibold">{payOrder.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total Tagihan</span>
                  <span className="font-mono font-semibold">{formatRupiah(payOrder.totalAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Sudah Dibayar</span>
                  <span className="font-mono">{formatRupiah(payOrder.paidAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-amber-700">
                  <span>Sisa Pembayaran</span>
                  <span className="font-mono">{formatRupiah(payOrder.remainingAmount)}</span>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700">Nominal Pembayaran (Rp)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={Number(payOrder.remainingAmount)}
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-[#0F294A] px-3 py-2 font-mono text-sm font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700">Metode Pembayaran</label>
                <div className="mt-1 grid grid-cols-3 gap-2">
                  {(['TUNAI', 'TRANSFER', 'QRIS'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`rounded border py-2 font-bold ${
                        payMethod === m ? 'border-[#0F294A] bg-[#0F294A] text-white' : 'border-slate-300 bg-white'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700">Keterangan (Opsional)</label>
                <input
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="Misal: Pelunasan saat pengambilan"
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayOrder(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={paySubmitting}
                  className="rounded-lg bg-[#F97316] px-4 py-2 font-bold text-white hover:bg-orange-600 disabled:opacity-50"
                >
                  {paySubmitting ? 'Memproses...' : 'Simpan & Cetak Bukti Bayar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL PESANAN, FILE DESAIN, RIWAYAT STATUS & RIWAYAT PEMBAYARAN */}
      {detailOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0F294A]">Detail Pesanan {detailOrder.orderNo}</h3>
                <p className="text-xs text-slate-500">
                  {detailOrder.customerName} · {detailOrder.customerWhatsapp}
                </p>
              </div>
              <button type="button" onClick={() => setDetailOrder(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <h4 className="mb-2 font-bold text-slate-800">Rincian Item & Spesifikasi Desain</h4>
                <div className="divide-y divide-slate-100 rounded border border-slate-200">
                  {(detailOrder.items || []).map((it: any) => (
                    <div key={it.id} className="p-3">
                      <div className="flex justify-between font-semibold">
                        <span>{it.serviceName} (Qty: {Number(it.qty)})</span>
                        <span className="font-mono">{formatRupiah(it.subtotal)}</span>
                      </div>
                      <p className="mt-1 text-slate-600">
                        Ukuran: {it.printSize || '-'} · Bahan: {it.materialType || '-'}
                      </p>
                      {it.designSpecs && <p className="text-slate-600">Spek: {it.designSpecs}</p>}
                      {it.designFileUrl && (
                        <p className="mt-0.5 flex items-center gap-1 font-mono text-[#0F294A]">
                          <FileText className="h-3.5 w-3.5" /> File: {it.designFileUrl}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h4 className="mb-2 font-bold text-slate-800">Riwayat Pembayaran</h4>
                {detailOrder.payments?.length ? (
                  <div className="divide-y divide-slate-100 rounded border border-slate-200">
                    {detailOrder.payments.map((p: any) => (
                      <div key={p.id} className="flex items-center justify-between p-2.5">
                        <div>
                          <p className="font-mono font-semibold">{p.receiptNo} · {p.paymentType}</p>
                          <p className="text-slate-500">{p.paymentMethod} · {formatTanggalWaktu(p.paymentDate)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-emerald-700">{formatRupiah(p.amount)}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setPaymentReceipt({
                                payment: p,
                                referenceNo: detailOrder.orderNo,
                                customerName: detailOrder.customerName,
                              })
                            }
                            className="rounded border border-slate-200 px-2 py-1 text-[11px] hover:bg-slate-50"
                          >
                            Cetak Bukti
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400">Belum ada pembayaran tercatat.</p>
                )}
              </div>

              <div>
                <h4 className="mb-2 font-bold text-slate-800">Riwayat Status Produksi</h4>
                <div className="divide-y divide-slate-100 rounded border border-slate-200">
                  {(detailOrder.statusHistory || []).map((h: any) => (
                    <div key={h.id} className="flex items-center justify-between p-2.5">
                      <span>
                        <strong>{PRODUCTION_STATUS_META[h.toStatus]?.label || h.toStatus}</strong>
                        {h.notes ? ` — ${h.notes}` : ''}
                      </span>
                      <span className="font-mono text-slate-500">
                        {formatTanggalWaktu(h.changedAt)} ({h.changedByName})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {notaOrder && <OrderNotaModal order={notaOrder} onClose={() => setNotaOrder(null)} />}
      {paymentReceipt && (
        <PaymentReceiptModal
          payment={paymentReceipt.payment}
          referenceNo={paymentReceipt.referenceNo}
          customerName={paymentReceipt.customerName}
          onClose={() => setPaymentReceipt(null)}
        />
      )}
    </div>
  );
}
