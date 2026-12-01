import React, { useState } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Printer,
  Cog,
  Package,
  Layers,
  Truck,
  Users,
  UserCheck,
  History,
  Wallet,
  BarChart3,
  PieChart,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import type { RoleCode } from '../server/middleware/auth';

export type PageId =
  | 'dashboard'
  | 'kasir'
  | 'pesanan'
  | 'produksi'
  | 'produk'
  | 'bahan-baku'
  | 'pembelian'
  | 'supplier'
  | 'pelanggan'
  | 'transaksi'
  | 'pengeluaran'
  | 'laporan-penjualan'
  | 'laporan-keuangan'
  | 'pengaturan';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  user: {
    fullName: string;
    email: string;
    roleCode: RoleCode;
  };
  onLogout: () => void;
}

const MENU_ITEMS: Array<{
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: RoleCode[];
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'CASHIER', 'PRODUCTION'] },
  { id: 'kasir', label: 'Kasir / Transaksi', icon: ShoppingCart, roles: ['ADMIN', 'CASHIER'] },
  { id: 'pesanan', label: 'Pesanan Percetakan', icon: Printer, roles: ['ADMIN', 'CASHIER', 'PRODUCTION'] },
  { id: 'produksi', label: 'Produksi', icon: Cog, roles: ['ADMIN', 'CASHIER', 'PRODUCTION'] },
  { id: 'produk', label: 'Data Produk', icon: Package, roles: ['ADMIN', 'CASHIER'] },
  { id: 'bahan-baku', label: 'Stok Bahan Baku', icon: Layers, roles: ['ADMIN', 'PRODUCTION'] },
  { id: 'pembelian', label: 'Pembelian', icon: Truck, roles: ['ADMIN'] },
  { id: 'supplier', label: 'Supplier', icon: Users, roles: ['ADMIN'] },
  { id: 'pelanggan', label: 'Pelanggan', icon: UserCheck, roles: ['ADMIN', 'CASHIER'] },
  { id: 'transaksi', label: 'Riwayat Transaksi', icon: History, roles: ['ADMIN', 'CASHIER'] },
  { id: 'pengeluaran', label: 'Pengeluaran', icon: Wallet, roles: ['ADMIN', 'CASHIER'] },
  { id: 'laporan-penjualan', label: 'Laporan Penjualan', icon: BarChart3, roles: ['ADMIN'] },
  { id: 'laporan-keuangan', label: 'Laporan Keuangan', icon: PieChart, roles: ['ADMIN'] },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings, roles: ['ADMIN'] },
];

const ROLE_LABELS: Record<RoleCode, string> = {
  ADMIN: 'Administrator',
  CASHIER: 'Kasir',
  PRODUCTION: 'Operator Produksi',
};

export default function Sidebar({ activePage, onNavigate, user, onLogout }: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleItems = MENU_ITEMS.filter((item) => item.roles.includes(user.roleCode));

  const renderSidebarBody = () => (
    <div className="flex h-full flex-col bg-[#0F294A] text-white">
      <div className="border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F97316] text-sm font-bold text-white">
            CM
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-wide text-white">CAHAYA MEDIA</p>
            <p className="truncate text-[11px] font-medium text-orange-300">KRAJAN – KEPANJEN</p>
          </div>
        </div>
        <p className="mt-2 text-[11px] text-blue-200/80">Operasional · 08.00–19.00 WIB</p>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                setMobileOpen(false);
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#F97316] text-white'
                  : 'text-blue-100/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <div className="pt-2">
          <button
            type="button"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-200 transition-colors hover:bg-red-500/20 hover:text-white whitespace-nowrap shrink-0"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </nav>

      <div className="border-t border-white/10 bg-[#0A1E38] px-4 py-3 text-xs">
        <p className="truncate font-semibold text-white">{user.fullName}</p>
        <p className="truncate text-blue-200/80">{ROLE_LABELS[user.roleCode]}</p>
      </div>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen(!mobileOpen)}
        className="fixed left-3 top-3 z-40 flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F294A] text-white shadow-md lg:hidden"
        aria-label="Menu Navigasi"
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      <aside className="hidden w-64 shrink-0 border-r border-slate-200 lg:block">
        {renderSidebarBody()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shadow-2xl">{renderSidebarBody()}</div>
          <div className="flex-1 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}
    </>
  );
}
