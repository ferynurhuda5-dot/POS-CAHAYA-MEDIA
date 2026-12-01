import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { LogIn, ShieldCheck } from 'lucide-react';
import { auth, googleAuthProvider } from './lib/firebase';
import { apiFetch } from './lib/api';
import Sidebar, { type PageId } from './components/Sidebar';
import DashboardPage from './pages/DashboardPage';
import KasirAtkPage from './pages/KasirAtkPage';
import PesananPercetakanPage from './pages/PesananPercetakanPage';
import ProduksiPage from './pages/ProduksiPage';
import ProdukPage from './pages/ProdukPage';
import BahanBakuPage from './pages/BahanBakuPage';
import { PembelianPage, SupplierPage } from './pages/PembelianSupplierPage';
import PelangganPage from './pages/PelangganPage';
import RiwayatTransaksiPage from './pages/RiwayatTransaksiPage';
import PengeluaranPage from './pages/PengeluaranPage';
import { LaporanPenjualanPage, LaporanKeuanganPage } from './pages/LaporanPages';
import PengaturanPage from './pages/PengaturanPage';
import type { RoleCode } from './server/middleware/auth';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [appUser, setAppUser] = useState<{
    id: string;
    email: string;
    fullName: string;
    roleCode: RoleCode;
  } | null>(null);
  const [storeSettings, setStoreSettings] = useState<Record<string, any>>({});
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  async function loadBootstrap() {
    try {
      const data = await apiFetch('/api/bootstrap');
      setAppUser(data.user);
      setStoreSettings(data.settings || {});
      setAuthError('');
    } catch (err: any) {
      setAuthError(err.message || 'Gagal memverifikasi akun.');
      setAppUser(null);
    }
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        await loadBootstrap();
      } else {
        setAppUser(null);
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  async function handleGoogleLogin() {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleAuthProvider);
      await loadBootstrap();
    } catch (err: any) {
      setAuthError(err.message || 'Login Google dibatalkan atau gagal.');
    } finally {
      setSigningIn(false);
    }
  }

  async function handleLogout() {
    await signOut(auth);
    setAppUser(null);
    setActivePage('dashboard');
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F294A] font-bold text-white">
            CM
          </div>
          <p className="mt-3 text-sm font-medium text-slate-600">Memuat sistem CAHAYA MEDIA...</p>
        </div>
      </div>
    );
  }

  if (!appUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F294A] p-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#F97316] text-base font-bold text-white">
              CM
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#0F294A]">CAHAYA MEDIA</h1>
              <p className="text-xs font-medium text-slate-500">POS & Printing Management System</p>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h2 className="text-base font-bold text-slate-900">Masuk ke Sistem Kasir & Percetakan</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Lokasi: KRAJAN – KEPANJEN · Jam Operasional: 08.00–19.00 WIB. Gunakan akun Google terdaftar untuk mengakses kasir ATK, pesanan cetak, produksi, dan laporan keuangan.
            </p>
          </div>

          {authError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={handleGoogleLogin}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg bg-[#0F294A] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#173b69] disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" />
            {signingIn ? 'Menghubungkan akun...' : 'Masuk dengan Google'}
          </button>

          <div className="mt-5 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F97316]" />
            <span>
              Pengguna pertama yang masuk otomatis menjadi Administrator. Pengaturan peran Kasir dan Operator Produksi dikelola pada menu Pengaturan.
            </span>
          </div>
        </div>
      </div>
    );
  }

  const defaultPaper = storeSettings.printer_config?.defaultPaper === '58mm' ? '58mm' : '80mm';

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        user={appUser}
        onLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: 3 zones */}
        <header className="no-print flex h-14 items-center justify-between gap-8 border-b border-slate-200 bg-white px-6 pl-16 lg:pl-6">
          <span className="truncate text-sm font-bold text-[#0F294A] whitespace-nowrap shrink-0">
            {storeSettings.store_profile?.name || 'CAHAYA MEDIA'}
          </span>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActivePage('dashboard')}
              className="hover:text-[#0F294A] whitespace-nowrap shrink-0"
            >
              Dashboard
            </button>
            {appUser.roleCode !== 'PRODUCTION' && (
              <button
                type="button"
                onClick={() => setActivePage('kasir')}
                className="hover:text-[#0F294A] whitespace-nowrap shrink-0"
              >
                Kasir ATK
              </button>
            )}
            <button
              type="button"
              onClick={() => setActivePage('pesanan')}
              className="hover:text-[#0F294A] whitespace-nowrap shrink-0"
            >
              Pesanan Cetak
            </button>
            <button
              type="button"
              onClick={() => setActivePage('produksi')}
              className="hover:text-[#0F294A] whitespace-nowrap shrink-0"
            >
              Produksi
            </button>
          </nav>

          <div className="shrink-0">
            {appUser.roleCode !== 'PRODUCTION' ? (
              <button
                type="button"
                onClick={() => setActivePage('kasir')}
                className="rounded-lg bg-[#F97316] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-orange-600 whitespace-nowrap shrink-0"
              >
                Buka Kasir ATK
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActivePage('produksi')}
                className="rounded-lg bg-[#0F294A] px-3.5 py-1.5 text-xs font-bold text-white whitespace-nowrap shrink-0"
              >
                Antrean Produksi
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          {activePage === 'dashboard' && <DashboardPage onNavigate={setActivePage} />}
          {activePage === 'kasir' && <KasirAtkPage defaultPaper={defaultPaper} />}
          {activePage === 'pesanan' && <PesananPercetakanPage />}
          {activePage === 'produksi' && <ProduksiPage />}
          {activePage === 'produk' && <ProdukPage userRole={appUser.roleCode} />}
          {activePage === 'bahan-baku' && <BahanBakuPage />}
          {activePage === 'pembelian' && <PembelianPage />}
          {activePage === 'supplier' && <SupplierPage />}
          {activePage === 'pelanggan' && <PelangganPage />}
          {activePage === 'transaksi' && <RiwayatTransaksiPage userRole={appUser.roleCode} />}
          {activePage === 'pengeluaran' && <PengeluaranPage userRole={appUser.roleCode} />}
          {activePage === 'laporan-penjualan' && <LaporanPenjualanPage />}
          {activePage === 'laporan-keuangan' && <LaporanKeuanganPage />}
          {activePage === 'pengaturan' && <PengaturanPage onSettingsChanged={loadBootstrap} />}
        </main>
      </div>
    </div>
  );
}
