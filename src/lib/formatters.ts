export function formatRupiah(amount: number | string | null | undefined): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : Number(amount ?? 0);
  if (Number.isNaN(num)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatNumber(amount: number | string | null | undefined): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : Number(amount ?? 0);
  if (Number.isNaN(num)) return '0';
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatTanggal(date: Date | string | null | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '-';
  const parts = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(d);
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${day}-${month}-${year}`;
}

export function formatTanggalWaktu(date: Date | string | null | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '-';
  const time = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(d)
    .replace('.', ':');
  return `${formatTanggal(d)} ${time} WIB`;
}

export function getJakartaDateKey(date: Date | string = new Date()): string {
  const d = new Date(date);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export const PRODUCTION_STATUS_META: Record<
  string,
  { label: string; colorClass: string; step: number }
> = {
  PESANAN_MASUK: { label: 'Pesanan masuk', colorClass: 'text-slate-700 bg-slate-100 border-slate-200', step: 1 },
  ANTRE_DESAIN: { label: 'Antre desain', colorClass: 'text-amber-800 bg-amber-50 border-amber-200', step: 2 },
  PROSES_DESAIN: { label: 'Proses desain', colorClass: 'text-indigo-800 bg-indigo-50 border-indigo-200', step: 3 },
  PROSES_CETAK: { label: 'Proses cetak', colorClass: 'text-blue-800 bg-blue-50 border-blue-200', step: 4 },
  PROSES_FINISHING: { label: 'Proses finishing', colorClass: 'text-orange-800 bg-orange-50 border-orange-200', step: 5 },
  SIAP_DIAMBIL: { label: 'Siap diambil', colorClass: 'text-emerald-800 bg-emerald-50 border-emerald-200', step: 6 },
  SELESAI: { label: 'Selesai', colorClass: 'text-teal-800 bg-teal-50 border-teal-200', step: 7 },
  CANCELLED: { label: 'Dibatalkan', colorClass: 'text-red-800 bg-red-50 border-red-200', step: 0 },
};

export const PAYMENT_STATUS_META: Record<string, { label: string; colorClass: string }> = {
  BELUM_BAYAR: { label: 'Belum bayar', colorClass: 'text-red-700 bg-red-50 border-red-200' },
  DP: { label: 'DP', colorClass: 'text-amber-700 bg-amber-50 border-amber-200' },
  CICILAN: { label: 'Cicilan', colorClass: 'text-blue-700 bg-blue-50 border-blue-200' },
  LUNAS: { label: 'Lunas', colorClass: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  VOID: { label: 'Dibatalkan', colorClass: 'text-slate-600 bg-slate-100 border-slate-200' },
};
