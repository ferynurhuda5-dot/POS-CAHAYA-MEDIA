import React, { useEffect, useState } from 'react';
import { Clock, ArrowRight, FileText, RefreshCw } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatTanggal, formatTanggalWaktu, PRODUCTION_STATUS_META } from '../lib/formatters';

const WORKFLOW_STAGES = [
  'PESANAN_MASUK',
  'ANTRE_DESAIN',
  'PROSES_DESAIN',
  'PROSES_CETAK',
  'PROSES_FINISHING',
  'SIAP_DIAMBIL',
  'SELESAI',
] as const;

export default function ProduksiPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedStage, setSelectedStage] = useState<string>('ACTIVE');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  async function loadOrders() {
    setLoading(true);
    try {
      const res = await apiFetch('/api/printing-orders');
      setOrders(res.orders || []);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  async function changeStatus(orderId: string, toStatus: string) {
    setUpdatingId(orderId);
    setErrorMsg('');
    try {
      await apiFetch(`/api/printing-orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ toStatus }),
      });
      await loadOrders();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setUpdatingId(null);
    }
  }

  const filtered = orders.filter((o) => {
    if (o.productionStatus === 'CANCELLED') return false;
    if (selectedStage === 'ACTIVE') return o.productionStatus !== 'SELESAI';
    if (selectedStage === 'ALL') return true;
    return o.productionStatus === selectedStage;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">Papan & Antrean Produksi</h1>
          <p className="text-xs text-slate-500">
            Alur pengerjaan percetakan dari pesanan masuk hingga siap diambil dan selesai
          </p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Segarkan Antrean
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Filter Tahapan */}
      <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-200 bg-white p-2">
        <button
          type="button"
          onClick={() => setSelectedStage('ACTIVE')}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
            selectedStage === 'ACTIVE' ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Sedang Diproses ({orders.filter((o) => !['SELESAI', 'CANCELLED'].includes(o.productionStatus)).length})
        </button>
        {WORKFLOW_STAGES.map((st) => {
          const count = orders.filter((o) => o.productionStatus === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setSelectedStage(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                selectedStage === st ? 'bg-[#F97316] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {PRODUCTION_STATUS_META[st].label} ({count})
            </button>
          );
        })}
      </div>

      {/* Daftar Kartu Produksi */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {loading ? (
          <p className="col-span-full py-10 text-center text-sm text-slate-400">Memuat antrean produksi...</p>
        ) : filtered.length === 0 ? (
          <p className="col-span-full rounded-lg border border-slate-200 bg-white py-12 text-center text-sm text-slate-400">
            Tidak ada antrean pekerjaan di tahap ini.
          </p>
        ) : (
          filtered.map((order) => {
            const currentIdx = WORKFLOW_STAGES.indexOf(order.productionStatus);
            const nextStage = currentIdx >= 0 && currentIdx < WORKFLOW_STAGES.length - 1 ? WORKFLOW_STAGES[currentIdx + 1] : null;
            const meta = PRODUCTION_STATUS_META[order.productionStatus];

            return (
              <div key={order.id} className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-xs font-bold text-[#0F294A]">{order.orderNo}</p>
                      <h3 className="text-sm font-bold text-slate-900">{order.customerName}</h3>
                      <p className="text-xs text-slate-500">WA: {order.customerWhatsapp}</p>
                    </div>
                    <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${meta?.colorClass}`}>
                      {meta?.label}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2 rounded bg-slate-50 p-3 text-xs">
                    {(order.items || []).map((it: any) => (
                      <div key={it.id} className="border-b border-slate-200/60 pb-2 last:border-none last:pb-0">
                        <p className="font-semibold text-slate-800">
                          {it.serviceName} · Qty {Number(it.qty)}
                        </p>
                        <p className="text-slate-600">
                          Ukuran: {it.printSize || '-'} · Bahan: {it.materialType || '-'}
                        </p>
                        {it.designSpecs && <p className="text-slate-600">Catatan: {it.designSpecs}</p>}
                        {it.designFileUrl && (
                          <p className="mt-0.5 flex items-center gap-1 font-mono text-[#0F294A]">
                            <FileText className="h-3 w-3" /> {it.designFileUrl}
                          </p>
                        )}
                      </div>
                    ))}
                    {order.notes && <p className="italic text-slate-600">Note order: {order.notes}</p>}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <Clock className={`h-3.5 w-3.5 ${order.isOverdue || order.isDeadlineSoon ? 'text-red-600' : 'text-slate-400'}`} />
                    <span className={order.isOverdue ? 'font-bold text-red-600' : 'text-slate-600'}>
                      Target: {formatTanggal(order.dueDate)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={order.productionStatus}
                      disabled={updatingId === order.id}
                      onChange={(e) => changeStatus(order.id, e.target.value)}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      {WORKFLOW_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {PRODUCTION_STATUS_META[st].label}
                        </option>
                      ))}
                    </select>

                    {nextStage && (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => changeStatus(order.id, nextStage)}
                        className="inline-flex items-center gap-1 rounded bg-[#0F294A] px-3 py-1.5 font-semibold text-white hover:bg-[#163b69] disabled:opacity-50"
                      >
                        {PRODUCTION_STATUS_META[nextStage].label}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
