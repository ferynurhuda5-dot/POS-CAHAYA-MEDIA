import { Router } from 'express';
import { isNull, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  atkSales,
  atkSaleItems,
  printingOrders,
  printingOrderItems,
  payments,
  products,
  rawMaterials,
} from '../../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { getJakartaDateKey } from '../../lib/formatters.ts';

const router = Router();

router.get('/', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const todayKey = getJakartaDateKey();

    const [
      allAtkSales,
      allAtkItems,
      allOrders,
      allOrderItems,
      allPayments,
      allProducts,
      allMaterials,
    ] = await Promise.all([
      db.select().from(atkSales).orderBy(desc(atkSales.saleDate)),
      db.select().from(atkSaleItems),
      db.select().from(printingOrders).where(isNull(printingOrders.deletedAt)).orderBy(desc(printingOrders.orderDate)),
      db.select().from(printingOrderItems),
      db.select().from(payments).where(eq(payments.status, 'VALID')).orderBy(desc(payments.paymentDate)),
      db.select().from(products).where(isNull(products.deletedAt)),
      db.select().from(rawMaterials).where(isNull(rawMaterials.deletedAt)),
    ]);

    const atkHppMap = new Map<string, number>();
    for (const item of allAtkItems) {
      atkHppMap.set(item.atkSaleId, (atkHppMap.get(item.atkSaleId) || 0) + Number(item.hppTotal));
    }

    const orderHppMap = new Map<string, number>();
    for (const item of allOrderItems) {
      orderHppMap.set(item.printingOrderId, (orderHppMap.get(item.printingOrderId) || 0) + Number(item.hppTotal));
    }

    const validAtkSales = allAtkSales.filter((s) => s.paymentStatus !== 'VOID');
    const validOrders = allOrders.filter((o) => o.productionStatus !== 'CANCELLED');

    const todayAtk = validAtkSales.filter((s) => getJakartaDateKey(s.saleDate) === todayKey);
    const todayOrders = validOrders.filter((o) => getJakartaDateKey(o.orderDate) === todayKey);

    const todayAtkOmzet = todayAtk.reduce((sum, s) => sum + Number(s.totalAmount), 0);
    const todayAtkHpp = todayAtk.reduce((sum, s) => sum + (atkHppMap.get(s.id) || 0), 0);
    const todayPrintOmzet = todayOrders.reduce((sum, o) => sum + Number(o.totalAmount), 0);
    const todayPrintHpp = todayOrders.reduce((sum, o) => sum + (orderHppMap.get(o.id) || 0), 0);

    const todayOmzet = todayAtkOmzet + todayPrintOmzet;
    const todayProfit = todayOmzet - (todayAtkHpp + todayPrintHpp);
    const todayTransactionsCount = todayAtk.length + todayOrders.length;

    const unfinishedOrdersCount = validOrders.filter(
      (o) => !['SIAP_DIAMBIL', 'SELESAI'].includes(o.productionStatus)
    ).length;
    const readyOrdersCount = validOrders.filter((o) => o.productionStatus === 'SIAP_DIAMBIL').length;
    const totalReceivables = validOrders
      .filter((o) => o.paymentStatus !== 'LUNAS')
      .reduce((sum, o) => sum + Number(o.remainingAmount), 0);

    const lowStockProducts = allProducts.filter((p) => Number(p.stockQty) <= Number(p.minStock));
    const lowStockMaterials = allMaterials.filter((m) => Number(m.stockQty) <= Number(m.minStock));
    const lowStockCount = lowStockProducts.length + lowStockMaterials.length;

    const totalAtkStockQty = allProducts.reduce((sum, p) => sum + Number(p.stockQty), 0);
    const totalAtkStockValue = allProducts.reduce(
      (sum, p) => sum + Number(p.stockQty) * Number(p.costPrice),
      0
    );

    // Daily chart: last 14 days
    const dailyMap = new Map<string, { label: string; atk: number; percetakan: number; total: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = getJakartaDateKey(d);
      const [y, m, day] = key.split('-');
      dailyMap.set(key, { label: `${day}-${m}`, atk: 0, percetakan: 0, total: 0 });
    }
    for (const s of validAtkSales) {
      const k = getJakartaDateKey(s.saleDate);
      const entry = dailyMap.get(k);
      if (entry) {
        entry.atk += Number(s.totalAmount);
        entry.total += Number(s.totalAmount);
      }
    }
    for (const o of validOrders) {
      const k = getJakartaDateKey(o.orderDate);
      const entry = dailyMap.get(k);
      if (entry) {
        entry.percetakan += Number(o.totalAmount);
        entry.total += Number(o.totalAmount);
      }
    }

    // Weekly chart: last 6 weeks
    const weeklyData: { label: string; atk: number; percetakan: number; total: number }[] = [];
    for (let w = 5; w >= 0; w--) {
      const end = new Date(Date.now() - w * 7 * 86400000);
      const start = new Date(end.getTime() - 6 * 86400000);
      const startKey = getJakartaDateKey(start);
      const endKey = getJakartaDateKey(end);
      const atkSum = validAtkSales
        .filter((s) => {
          const k = getJakartaDateKey(s.saleDate);
          return k >= startKey && k <= endKey;
        })
        .reduce((acc, s) => acc + Number(s.totalAmount), 0);
      const printSum = validOrders
        .filter((o) => {
          const k = getJakartaDateKey(o.orderDate);
          return k >= startKey && k <= endKey;
        })
        .reduce((acc, o) => acc + Number(o.totalAmount), 0);
      weeklyData.push({
        label: `Mg ${6 - w}`,
        atk: atkSum,
        percetakan: printSum,
        total: atkSum + printSum,
      });
    }

    // Monthly chart: last 6 months
    const monthlyMap = new Map<string, { label: string; atk: number; percetakan: number; total: number }>();
    const now = new Date();
    for (let m = 5; m >= 0; m--) {
      const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const ym = getJakartaDateKey(d).slice(0, 7);
      const monthLabel = d.toLocaleDateString('id-ID', { month: 'short', year: '2-digit' });
      monthlyMap.set(ym, { label: monthLabel, atk: 0, percetakan: 0, total: 0 });
    }
    for (const s of validAtkSales) {
      const ym = getJakartaDateKey(s.saleDate).slice(0, 7);
      const entry = monthlyMap.get(ym);
      if (entry) {
        entry.atk += Number(s.totalAmount);
        entry.total += Number(s.totalAmount);
      }
    }
    for (const o of validOrders) {
      const ym = getJakartaDateKey(o.orderDate).slice(0, 7);
      const entry = monthlyMap.get(ym);
      if (entry) {
        entry.percetakan += Number(o.totalAmount);
        entry.total += Number(o.totalAmount);
      }
    }

    const totalAtkAll = validAtkSales.reduce((acc, s) => acc + Number(s.totalAmount), 0);
    const totalPrintAll = validOrders.reduce((acc, o) => acc + Number(o.totalAmount), 0);

    // Recent Activity Feeds
    const recentAtkSales = validAtkSales.slice(0, 5);
    const recentOrders = validOrders.slice(0, 5);
    const recentDpPayments = allPayments.filter((p) => p.paymentType === 'DP').slice(0, 5);
    const recentlyPaidOrders = validOrders.filter((o) => o.paymentStatus === 'LUNAS').slice(0, 5);
    const lowStockAlerts = [
      ...lowStockProducts.map((p) => ({
        id: p.id,
        type: 'Produk ATK',
        name: p.name,
        stock: Number(p.stockQty),
        minStock: Number(p.minStock),
        unit: p.baseUnit,
      })),
      ...lowStockMaterials.map((m) => ({
        id: m.id,
        type: 'Bahan Baku',
        name: m.name,
        stock: Number(m.stockQty),
        minStock: Number(m.minStock),
        unit: m.unit,
      })),
    ];

    res.json({
      kpis: {
        todayOmzet,
        todayAtkOmzet,
        todayPrintOmzet,
        todayTransactionsCount,
        todayAtkCount: todayAtk.length,
        todayOrdersCount: todayOrders.length,
        todayProfit,
        unfinishedOrdersCount,
        readyOrdersCount,
        totalReceivables,
        lowStockCount,
        atkStockSummary: {
          skuCount: allProducts.length,
          totalQty: totalAtkStockQty,
          inventoryValue: totalAtkStockValue,
        },
      },
      charts: {
        daily: Array.from(dailyMap.values()),
        weekly: weeklyData,
        monthly: Array.from(monthlyMap.values()),
        divisionComparison: [
          { name: 'Divisi ATK', value: totalAtkAll },
          { name: 'Jasa Percetakan', value: totalPrintAll },
        ],
      },
      activities: {
        recentAtkSales,
        recentOrders,
        recentDpPayments,
        recentlyPaidOrders,
        lowStockAlerts,
      },
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Gagal memuat ringkasan dashboard.' });
  }
});

export default router;
