import React, { useState } from 'react';
import { Printer, Download, X } from 'lucide-react';
import { formatRupiah, formatTanggal, formatTanggalWaktu, PRODUCTION_STATUS_META } from '../lib/formatters';
import { exportThermalReceiptPDF, exportOrderNotaPDF, exportPaymentReceiptPDF } from '../lib/exports';

export function ThermalReceiptModal({
  data,
  defaultPaper = '80mm',
  onClose,
}: {
  data: any;
  defaultPaper?: '58mm' | '80mm';
  onClose: () => void;
}) {
  const [paperSize, setPaperSize] = useState<'58mm' | '80mm'>(defaultPaper);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
        <div className="no-print mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setPaperSize('58mm')}
              className={`rounded px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                paperSize === '58mm' ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Thermal 58 mm
            </button>
            <button
              type="button"
              onClick={() => setPaperSize('80mm')}
              className={`rounded px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                paperSize === '80mm' ? 'bg-[#0F294A] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Thermal 80 mm
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          id="print-section"
          className={`mx-auto border border-dashed border-slate-300 bg-white p-3 font-mono text-xs text-slate-950 ${
            paperSize === '58mm' ? 'w-[58mm]' : 'w-[80mm]'
          }`}
        >
          <div className="text-center">
            <p className="text-sm font-bold tracking-wide">CAHAYA MEDIA</p>
            <p>KRAJAN – KEPANJEN</p>
            <p className="text-[11px]">Buka: 08.00–19.00 WIB</p>
            <div className="my-2 border-t border-dashed border-slate-400" />
          </div>

          <div className="space-y-0.5 text-[11px]">
            <p>No Transaksi : {data.invoiceNo}</p>
            <p>Tanggal      : {formatTanggalWaktu(data.date)}</p>
            <p>Kasir        : {data.cashierName}</p>
            <p>Pelanggan    : {data.customerName || 'Pelanggan Umum'}</p>
          </div>
          <div className="my-2 border-t border-dashed border-slate-400" />

          <div className="space-y-2">
            {(data.items || []).map((it: any, i: number) => (
              <div key={i}>
                <p className="font-semibold">{it.productName}</p>
                <div className="flex justify-between tabular-nums">
                  <span>
                    {Number(it.qty)} {it.unitName} × {formatRupiah(it.unitPrice)}
                  </span>
                  <span>{formatRupiah(it.subtotal)}</span>
                </div>
                {Number(it.discountAmount) > 0 && (
                  <div className="flex justify-between text-[10px]">
                    <span>Diskon item</span>
                    <span>-{formatRupiah(it.discountAmount)}</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="my-2 border-t border-dashed border-slate-400" />
          <div className="space-y-1 tabular-nums">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatRupiah(data.subtotal)}</span>
            </div>
            {Number(data.discountAmount) > 0 && (
              <div className="flex justify-between">
                <span>Diskon Nota</span>
                <span>-{formatRupiah(data.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold">
              <span>TOTAL</span>
              <span>{formatRupiah(data.totalAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span>Bayar ({data.paymentMethod})</span>
              <span>{formatRupiah(data.paidAmount)}</span>
            </div>
            <div className="flex justify-between font-semibold">
              <span>Kembalian</span>
              <span>{formatRupiah(data.changeAmount)}</span>
            </div>
          </div>

          <div className="my-2 border-t border-dashed border-slate-400" />
          <p className="text-center text-[10px] leading-relaxed">
            Terima kasih telah mempercayakan kebutuhan cetak dan ATK Anda kepada CAHAYA MEDIA.
          </p>
        </div>

        <div className="no-print mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#173b69]"
          >
            <Printer className="h-4 w-4" />
            Cetak (USB/Bluetooth)
          </button>
          <button
            type="button"
            onClick={() => exportThermalReceiptPDF({ ...data, paperSize })}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            PDF
          </button>
        </div>
      </div>
    </div>
  );
}

export function OrderNotaModal({ order, onClose }: { order: any; onClose: () => void }) {
  const statusLabel = PRODUCTION_STATUS_META[order.productionStatus]?.label || order.productionStatus;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
        <div className="no-print mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-[#0F294A]">Pratinjau Nota Pesanan Percetakan</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div id="print-section" className="rounded border border-slate-200 bg-white p-6 text-slate-900">
          <div className="flex items-start justify-between border-b border-slate-300 pb-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#0F294A]">CAHAYA MEDIA</h2>
              <p className="text-xs text-slate-600">KRAJAN – KEPANJEN · Jam Operasional 08.00–19.00 WIB</p>
              <p className="text-xs text-slate-600">Percetakan Digital, Fotokopi & Alat Tulis Kantor</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold text-[#0F294A]">NOTA PESANAN CETAK</p>
              <p className="font-mono text-sm font-semibold">{order.orderNo}</p>
            </div>
          </div>

          <div className="my-4 grid grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <p>
                <span className="text-slate-500">Pelanggan:</span>{' '}
                <span className="font-semibold">{order.customerName}</span>
              </p>
              <p>
                <span className="text-slate-500">WhatsApp:</span>{' '}
                <span className="font-mono">{order.customerWhatsapp}</span>
              </p>
              <p>
                <span className="text-slate-500">Status Produksi:</span>{' '}
                <span className="font-semibold">{statusLabel}</span>
              </p>
            </div>
            <div className="space-y-1 text-right">
              <p>
                <span className="text-slate-500">Tanggal Pesan:</span>{' '}
                <span className="font-mono">{formatTanggal(order.orderDate)}</span>
              </p>
              <p>
                <span className="text-slate-500">Estimasi Selesai:</span>{' '}
                <span className="font-mono font-semibold">{formatTanggal(order.dueDate)}</span>
              </p>
            </div>
          </div>

          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-y border-slate-300 bg-slate-50 text-left">
                <th className="py-2 px-2 font-semibold">Layanan & Spesifikasi</th>
                <th className="py-2 px-2 text-right font-semibold">Qty</th>
                <th className="py-2 px-2 text-right font-semibold">Harga</th>
                <th className="py-2 px-2 text-right font-semibold">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(order.items || []).map((item: any, idx: number) => (
                <tr key={idx}>
                  <td className="py-2 px-2">
                    <p className="font-semibold">{item.serviceName}</p>
                    <p className="text-[11px] text-slate-600">
                      {[item.printSize, item.materialType, item.designSpecs].filter(Boolean).join(' · ') || '-'}
                    </p>
                  </td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">{Number(item.qty)}</td>
                  <td className="py-2 px-2 text-right font-mono tabular-nums">{formatRupiah(item.unitPrice)}</td>
                  <td className="py-2 px-2 text-right font-mono font-semibold tabular-nums">
                    {formatRupiah(item.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 flex justify-end border-t border-slate-300 pt-3">
            <div className="w-64 space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span>Total Biaya</span>
                <span className="font-mono font-bold">{formatRupiah(order.totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span>Total Dibayar (DP/Cicilan)</span>
                <span className="font-mono">{formatRupiah(order.paidAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1 text-sm font-bold text-[#0F294A]">
                <span>Sisa Tagihan</span>
                <span className="font-mono">{formatRupiah(order.remainingAmount)}</span>
              </div>
            </div>
          </div>

          <p className="mt-6 border-t border-dashed border-slate-300 pt-3 text-center text-xs italic text-slate-600">
            Terima kasih telah mempercayakan kebutuhan cetak dan ATK Anda kepada CAHAYA MEDIA.
          </p>
        </div>

        <div className="no-print mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-2 rounded-lg bg-[#0F294A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#173b69]"
          >
            <Printer className="h-4 w-4" />
            Cetak Nota
          </button>
          <button
            type="button"
            onClick={() => exportOrderNotaPDF(order, statusLabel)}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </button>
        </div>
      </div>
    </div>
  );
}

export function PaymentReceiptModal({
  payment,
  referenceNo,
  customerName,
  onClose,
}: {
  payment: any;
  referenceNo: string;
  customerName: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
        <div className="no-print mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="text-sm font-bold text-[#0F294A]">Bukti Pembayaran</h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:text-slate-700">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div id="print-section" className="mx-auto w-[72mm] border border-dashed border-slate-300 p-3 font-mono text-xs">
          <div className="text-center">
            <p className="text-sm font-bold">CAHAYA MEDIA</p>
            <p>KRAJAN – KEPANJEN</p>
            <p className="font-semibold">BUKTI PEMBAYARAN</p>
            <div className="my-2 border-t border-dashed border-slate-400" />
          </div>
          <div className="space-y-1 text-[11px]">
            <p>Kwitansi : {payment.receiptNo}</p>
            <p>Ref      : {referenceNo}</p>
            <p>Plg      : {customerName}</p>
            <p>Tgl      : {formatTanggalWaktu(payment.paymentDate)}</p>
            <p>Jenis    : {payment.paymentType}</p>
            <p>Metode   : {payment.paymentMethod}</p>
          </div>
          <div className="my-2 border-t border-dashed border-slate-400" />
          <div className="flex justify-between text-sm font-bold tabular-nums">
            <span>DIBAYAR</span>
            <span>{formatRupiah(payment.amount)}</span>
          </div>
          <div className="my-2 border-t border-dashed border-slate-400" />
          <p className="text-center text-[10px]">
            Terima kasih telah mempercayakan kebutuhan cetak dan ATK Anda kepada CAHAYA MEDIA.
          </p>
        </div>

        <div className="no-print mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#0F294A] py-2 text-xs font-semibold text-white"
          >
            <Printer className="h-4 w-4" /> Cetak
          </button>
          <button
            type="button"
            onClick={() => exportPaymentReceiptPDF(payment, referenceNo, customerName)}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <Download className="h-4 w-4" /> PDF
          </button>
        </div>
      </div>
    </div>
  );
}
