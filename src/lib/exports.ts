import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { formatRupiah, formatTanggal, formatTanggalWaktu } from './formatters';

export function exportThermalReceiptPDF(data: {
  invoiceNo: string;
  date: string;
  cashierName: string;
  customerName: string;
  items: Array<{ productName: string; qty: number; unitName: string; unitPrice: number; discountAmount?: number; subtotal: number }>;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  changeAmount: number;
  paymentMethod: string;
  paperSize: '58mm' | '80mm';
}) {
  const widthMm = data.paperSize === '58mm' ? 58 : 80;
  const heightMm = Math.max(120, 75 + data.items.length * 14);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [widthMm, heightMm],
  });

  let y = 7;
  const centerX = widthMm / 2;
  const marginX = 4;
  const rightX = widthMm - 4;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('CAHAYA MEDIA', centerX, y, { align: 'center' });
  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('KRAJAN – KEPANJEN', centerX, y, { align: 'center' });
  y += 3.5;
  doc.text('Jam Operasional: 08.00–19.00 WIB', centerX, y, { align: 'center' });
  y += 4;
  doc.line(marginX, y, rightX, y);
  y += 4;

  doc.setFontSize(7.5);
  doc.text(`No: ${data.invoiceNo}`, marginX, y);
  y += 3.5;
  doc.text(`Tgl: ${formatTanggalWaktu(data.date)}`, marginX, y);
  y += 3.5;
  doc.text(`Kasir: ${data.cashierName}`, marginX, y);
  y += 3.5;
  doc.text(`Plg: ${data.customerName}`, marginX, y);
  y += 3.5;
  doc.line(marginX, y, rightX, y);
  y += 4;

  for (const it of data.items) {
    doc.setFont('helvetica', 'bold');
    doc.text(String(it.productName).slice(0, data.paperSize === '58mm' ? 28 : 40), marginX, y);
    y += 3.5;
    doc.setFont('helvetica', 'normal');
    doc.text(`${Number(it.qty)} ${it.unitName} x ${formatRupiah(it.unitPrice)}`, marginX, y);
    doc.text(formatRupiah(it.subtotal), rightX, y, { align: 'right' });
    y += 4.5;
  }

  doc.line(marginX, y, rightX, y);
  y += 4;

  doc.text('Subtotal', marginX, y);
  doc.text(formatRupiah(data.subtotal), rightX, y, { align: 'right' });
  y += 3.5;
  if (Number(data.discountAmount) > 0) {
    doc.text('Diskon', marginX, y);
    doc.text(`-${formatRupiah(data.discountAmount)}`, rightX, y, { align: 'right' });
    y += 3.5;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('TOTAL', marginX, y);
  doc.text(formatRupiah(data.totalAmount), rightX, y, { align: 'right' });
  y += 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(`Bayar (${data.paymentMethod})`, marginX, y);
  doc.text(formatRupiah(data.paidAmount), rightX, y, { align: 'right' });
  y += 3.5;
  doc.text('Kembalian', marginX, y);
  doc.text(formatRupiah(data.changeAmount), rightX, y, { align: 'right' });
  y += 5;

  doc.line(marginX, y, rightX, y);
  y += 4;
  doc.setFontSize(7);
  const footerLines = doc.splitTextToSize(
    'Terima kasih telah mempercayakan kebutuhan cetak dan ATK Anda kepada CAHAYA MEDIA.',
    widthMm - 8
  );
  doc.text(footerLines, centerX, y, { align: 'center' });

  doc.save(`${data.invoiceNo}.pdf`);
}

export function exportOrderNotaPDF(order: any, statusLabel: string) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  let y = 14;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('CAHAYA MEDIA', 14, y);
  doc.setFontSize(11);
  doc.text('NOTA PESANAN PERCETAKAN', 134, y, { align: 'right' });
  y += 5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('KRAJAN – KEPANJEN · Buka 08.00–19.00 WIB', 14, y);
  doc.text(`No. Order: ${order.orderNo}`, 134, y, { align: 'right' });
  y += 4;
  doc.line(14, y, 134, y);
  y += 6;

  doc.text(`Pelanggan : ${order.customerName}`, 14, y);
  doc.text(`Tgl Pesan : ${formatTanggal(order.orderDate)}`, 85, y);
  y += 5;
  doc.text(`WhatsApp  : ${order.customerWhatsapp}`, 14, y);
  doc.text(`Target Selesai : ${formatTanggal(order.dueDate)}`, 85, y);
  y += 5;
  doc.text(`Status Produksi : ${statusLabel}`, 14, y);
  y += 6;

  doc.setFont('helvetica', 'bold');
  doc.text('Detail Layanan / Ukuran / Bahan', 14, y);
  doc.text('Qty', 92, y, { align: 'right' });
  doc.text('Subtotal', 134, y, { align: 'right' });
  y += 2;
  doc.line(14, y, 134, y);
  y += 5;

  doc.setFont('helvetica', 'normal');
  for (const item of order.items || []) {
    doc.setFont('helvetica', 'bold');
    doc.text(String(item.serviceName), 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(Number(item.qty)), 92, y, { align: 'right' });
    doc.text(formatRupiah(item.subtotal), 134, y, { align: 'right' });
    y += 4;
    const specParts = [item.printSize, item.materialType, item.designSpecs].filter(Boolean).join(' · ');
    if (specParts) {
      const lines = doc.splitTextToSize(specParts, 74);
      doc.setFontSize(7.5);
      doc.text(lines, 14, y);
      y += lines.length * 3.5;
      doc.setFontSize(8.5);
    }
    y += 2;
  }

  doc.line(14, y, 134, y);
  y += 5;

  doc.text('Total Biaya:', 85, y);
  doc.setFont('helvetica', 'bold');
  doc.text(formatRupiah(order.totalAmount), 134, y, { align: 'right' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.text('Sudah Dibayar (DP/Cicilan):', 85, y);
  doc.text(formatRupiah(order.paidAmount), 134, y, { align: 'right' });
  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.text('Sisa Tagihan:', 85, y);
  doc.text(formatRupiah(order.remainingAmount), 134, y, { align: 'right' });
  y += 12;

  doc.line(14, y, 134, y);
  y += 5;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  const footer = doc.splitTextToSize(
    'Terima kasih telah mempercayakan kebutuhan cetak dan ATK Anda kepada CAHAYA MEDIA.',
    120
  );
  doc.text(footer, 74, y, { align: 'center' });

  doc.save(`${order.orderNo}.pdf`);
}

export function exportPaymentReceiptPDF(payment: any, referenceNo: string, customerName: string) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 120] });
  let y = 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('CAHAYA MEDIA', 40, y, { align: 'center' });
  y += 4;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('BUKTI PEMBAYARAN RESMI', 40, y, { align: 'center' });
  y += 4;
  doc.line(5, y, 75, y);
  y += 5;

  doc.text(`No. Kwitansi : ${payment.receiptNo}`, 5, y);
  y += 4;
  doc.text(`Referensi    : ${referenceNo}`, 5, y);
  y += 4;
  doc.text(`Pelanggan    : ${customerName}`, 5, y);
  y += 4;
  doc.text(`Tanggal      : ${formatTanggalWaktu(payment.paymentDate)}`, 5, y);
  y += 4;
  doc.text(`Jenis Bayar  : ${payment.paymentType}`, 5, y);
  y += 4;
  doc.text(`Metode       : ${payment.paymentMethod}`, 5, y);
  y += 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Jumlah: ${formatRupiah(payment.amount)}`, 5, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.line(5, y, 75, y);
  y += 4;
  const lines = doc.splitTextToSize(
    'Terima kasih telah mempercayakan kebutuhan cetak dan ATK Anda kepada CAHAYA MEDIA.',
    70
  );
  doc.text(lines, 40, y, { align: 'center' });

  doc.save(`${payment.receiptNo}.pdf`);
}

export function exportFinancialReportExcel(report: any) {
  const wb = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.json_to_sheet([
    { Keterangan: 'Periode Laporan', Nilai: `${report.period.start} s/d ${report.period.end}` },
    { Keterangan: 'Omzet Divisi ATK', Nilai: report.divisions.atk.omzet },
    { Keterangan: 'HPP Divisi ATK', Nilai: report.divisions.atk.hpp },
    { Keterangan: 'Laba Kotor ATK', Nilai: report.divisions.atk.labaKotor },
    { Keterangan: 'Omzet Divisi Percetakan', Nilai: report.divisions.printing.omzet },
    { Keterangan: 'HPP Divisi Percetakan', Nilai: report.divisions.printing.hpp },
    { Keterangan: 'Laba Kotor Percetakan', Nilai: report.divisions.printing.labaKotor },
    { Keterangan: 'Total Omzet Gabungan', Nilai: report.summary.omzet },
    { Keterangan: 'Total HPP Gabungan', Nilai: report.summary.hpp },
    { Keterangan: 'Laba Kotor Gabungan', Nilai: report.summary.labaKotor },
    { Keterangan: 'Biaya Operasional', Nilai: report.summary.biayaOperasional },
    { Keterangan: 'Laba Bersih Sederhana', Nilai: report.summary.labaBersih },
    { Keterangan: 'Piutang Pelanggan', Nilai: report.summary.piutangPelanggan },
    { Keterangan: 'Kas Masuk Tunai', Nilai: report.paymentBreakdown.tunai },
    { Keterangan: 'Kas Masuk Transfer', Nilai: report.paymentBreakdown.transfer },
    { Keterangan: 'Kas Masuk QRIS', Nilai: report.paymentBreakdown.qris },
    { Keterangan: 'Total DP Diterima', Nilai: report.paymentBreakdown.totalDp },
    { Keterangan: 'Total Pelunasan / Penuh', Nilai: report.paymentBreakdown.totalPelunasan },
  ]);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Laporan Keuangan');

  if (report.stockReport?.topSellingProducts?.length) {
    const topSheet = XLSX.utils.json_to_sheet(report.stockReport.topSellingProducts);
    XLSX.utils.book_append_sheet(wb, topSheet, 'Produk Terlaris');
  }

  XLSX.writeFile(wb, `Laporan_Keuangan_Cahaya_Media_${report.period.start}_${report.period.end}.xlsx`);
}

export function exportFinancialReportPDF(report: any) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = 16;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('CAHAYA MEDIA – LAPORAN KEUANGAN TERPADU', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`KRAJAN – KEPANJEN · Periode: ${formatTanggal(report.period.start)} s/d ${formatTanggal(report.period.end)}`, 14, y);
  y += 4;
  doc.line(14, y, 196, y);
  y += 8;

  const rows: [string, string][] = [
    ['Omzet Divisi ATK', formatRupiah(report.divisions.atk.omzet)],
    ['HPP Divisi ATK', formatRupiah(report.divisions.atk.hpp)],
    ['Laba Kotor Divisi ATK', formatRupiah(report.divisions.atk.labaKotor)],
    ['Omzet Divisi Percetakan', formatRupiah(report.divisions.printing.omzet)],
    ['HPP Divisi Percetakan', formatRupiah(report.divisions.printing.hpp)],
    ['Laba Kotor Divisi Percetakan', formatRupiah(report.divisions.printing.labaKotor)],
    ['Total Omzet Gabungan', formatRupiah(report.summary.omzet)],
    ['Total HPP Gabungan', formatRupiah(report.summary.hpp)],
    ['Laba Kotor Gabungan', formatRupiah(report.summary.labaKotor)],
    ['Biaya Operasional', formatRupiah(report.summary.biayaOperasional)],
    ['LABA BERSIH SEDERHANA', formatRupiah(report.summary.labaBersih)],
    ['Total Piutang Pelanggan', formatRupiah(report.summary.piutangPelanggan)],
    ['Pembayaran Tunai', formatRupiah(report.paymentBreakdown.tunai)],
    ['Pembayaran Transfer Bank', formatRupiah(report.paymentBreakdown.transfer)],
    ['Pembayaran QRIS', formatRupiah(report.paymentBreakdown.qris)],
    ['Nilai Persediaan Total', formatRupiah(report.stockReport.totalInventoryValue)],
  ];

  for (const [label, val] of rows) {
    const isBold = label.includes('LABA BERSIH') || label.includes('Total Omzet');
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.text(label, 14, y);
    doc.text(val, 196, y, { align: 'right' });
    y += 7;
  }

  doc.save(`Laporan_Keuangan_Cahaya_Media_${report.period.start}.pdf`);
}

export function exportSalesReportExcel(salesReport: any) {
  const wb = XLSX.utils.book_new();
  if (salesReport.byProduct?.length) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(salesReport.byProduct), 'Penjualan Produk ATK');
  }
  if (salesReport.byService?.length) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(salesReport.byService), 'Penjualan Jasa Cetak');
  }
  if (salesReport.dailyTrend?.length) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(salesReport.dailyTrend), 'Tren Harian');
  }
  XLSX.writeFile(wb, `Laporan_Penjualan_Cahaya_Media_${salesReport.period.start}.xlsx`);
}
