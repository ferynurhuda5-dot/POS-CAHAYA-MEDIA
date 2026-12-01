import { Router } from 'express';
import { eq, isNull, desc } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  expenses,
  atkSales,
  atkSaleItems,
  printingOrders,
  printingOrderItems,
  payments,
  products,
  productCategories,
  rawMaterials,
  stockMovements,
} from '../../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { getJakartaDateKey } from '../../lib/formatters.ts';

const router = Router();

// --- OPERATIONAL EXPENSES ---
router.get('/expenses', requireAuth, requireRole(['ADMIN', 'CASHIER']), async (req, res) => {
  try {
    const dateFrom = String(req.query.dateFrom || '');
    const dateTo = String(req.query.dateTo || '');
    const category = String(req.query.category || 'ALL');

    const rows = await db
      .select()
      .from(expenses)
      .where(isNull(expenses.deletedAt))
      .orderBy(desc(expenses.expenseDate), desc(expenses.createdAt));

    const filtered = rows.filter((e) => {
      if (category !== 'ALL' && e.category !== category) return false;
      if (dateFrom && e.expenseDate < dateFrom) return false;
      if (dateTo && e.expenseDate > dateTo) return false;
      return true;
    });

    res.json({ expenses: filtered });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat data pengeluaran operasional.' });
  }
});

router.post('/expenses', requireAuth, requireRole(['ADMIN', 'CASHIER']), async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const { expenseDate, category, description, amount, paymentMethod = 'TUNAI', proofUrl } = req.body;
    if (!category || !description || !amount || Number(amount) <= 0) {
      return res.status(400).json({ error: 'Kategori, keterangan, dan nominal pengeluaran wajib diisi.' });
    }
    const created = await db
      .insert(expenses)
      .values({
        expenseDate: expenseDate || getJakartaDateKey(),
        category,
        description,
        amount: String(Number(amount)),
        paymentMethod,
        proofUrl: proofUrl || null,
        createdBy: user.id,
      })
      .returning();
    res.status(201).json({ expense: created[0] });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal mencatat pengeluaran.' });
  }
});

router.delete('/expenses/:id', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    await db
      .update(expenses)
      .set({ deletedAt: new Date() })
      .where(eq(expenses.id, String(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Gagal menghapus data pengeluaran.' });
  }
});

// --- SALES REPORT ---
router.get('/reports/sales', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    const start = String(req.query.start || '2000-01-01');
    const end = String(req.query.end || '2099-12-31');

    const [allAtk, allAtkItems, allOrders, allOrderItems, allProducts, allCats] = await Promise.all([
      db.select().from(atkSales),
      db.select().from(atkSaleItems),
      db.select().from(printingOrders).where(isNull(printingOrders.deletedAt)),
      db.select().from(printingOrderItems),
      db.select().from(products),
      db.select().from(productCategories),
    ]);

    const validAtk = allAtk.filter((s) => {
      if (s.paymentStatus === 'VOID') return false;
      const dk = getJakartaDateKey(s.saleDate);
      return dk >= start && dk <= end;
    });

    const validOrders = allOrders.filter((o) => {
      if (o.productionStatus === 'CANCELLED') return false;
      const dk = getJakartaDateKey(o.orderDate);
      return dk >= start && dk <= end;
    });

    const validAtkIds = new Set(validAtk.map((s) => s.id));
    const validOrderIds = new Set(validOrders.map((o) => o.id));
    const prodMap = new Map(allProducts.map((p) => [p.id, p]));
    const catMap = new Map(allCats.map((c) => [c.id, c.name]));

    // By Product (ATK) & By Service (Printing)
    const productStats = new Map<string, { name: string; category: string; qty: number; omzet: number }>();
    for (const item of allAtkItems) {
      if (!validAtkIds.has(item.atkSaleId)) continue;
      const prod = prodMap.get(item.productId);
      const catName = prod?.categoryId ? catMap.get(prod.categoryId) || 'Lainnya' : 'Lainnya';
      const cur = productStats.get(item.productId) || {
        name: item.productName,
        category: catName,
        qty: 0,
        omzet: 0,
      };
      cur.qty += Number(item.baseQtyDeducted);
      cur.omzet += Number(item.subtotal);
      productStats.set(item.productId, cur);
    }

    const categoryStats = new Map<string, { category: string; omzet: number; qty: number }>();
    for (const p of productStats.values()) {
      const cur = categoryStats.get(p.category) || { category: p.category, omzet: 0, qty: 0 };
      cur.omzet += p.omzet;
      cur.qty += p.qty;
      categoryStats.set(p.category, cur);
    }

    const serviceStats = new Map<string, { name: string; qty: number; omzet: number }>();
    for (const item of allOrderItems) {
      if (!validOrderIds.has(item.printingOrderId)) continue;
      const cur = serviceStats.get(item.serviceName) || { name: item.serviceName, qty: 0, omzet: 0 };
      cur.qty += Number(item.qty);
      cur.omzet += Number(item.subtotal);
      serviceStats.set(item.serviceName, cur);
    }

    // Daily trend in range
    const dailyMap = new Map<string, { date: string; atk: number; percetakan: number; total: number }>();
    for (const s of validAtk) {
      const dk = getJakartaDateKey(s.saleDate);
      const cur = dailyMap.get(dk) || { date: dk, atk: 0, percetakan: 0, total: 0 };
      cur.atk += Number(s.totalAmount);
      cur.total += Number(s.totalAmount);
      dailyMap.set(dk, cur);
    }
    for (const o of validOrders) {
      const dk = getJakartaDateKey(o.orderDate);
      const cur = dailyMap.get(dk) || { date: dk, atk: 0, percetakan: 0, total: 0 };
      cur.percetakan += Number(o.totalAmount);
      cur.total += Number(o.totalAmount);
      dailyMap.set(dk, cur);
    }

    const atkTotal = validAtk.reduce((acc, s) => acc + Number(s.totalAmount), 0);
    const printTotal = validOrders.reduce((acc, o) => acc + Number(o.totalAmount), 0);

    res.json({
      period: { start, end },
      totals: {
        atkSalesTotal: atkTotal,
        atkTransactionCount: validAtk.length,
        printingOrderTotal: printTotal,
        printingOrderCount: validOrders.length,
        grandTotal: atkTotal + printTotal,
      },
      byProduct: Array.from(productStats.values()).sort((a, b) => b.omzet - a.omzet),
      byCategory: Array.from(categoryStats.values()).sort((a, b) => b.omzet - a.omzet),
      byService: Array.from(serviceStats.values()).sort((a, b) => b.omzet - a.omzet),
      dailyTrend: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat laporan penjualan.' });
  }
});

// --- UNIFIED FINANCIAL & STOCK REPORT ---
router.get('/reports/financial', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    const start = String(req.query.start || getJakartaDateKey().slice(0, 7) + '-01');
    const end = String(req.query.end || getJakartaDateKey());

    const [
      allAtk,
      allAtkItems,
      allOrders,
      allOrderItems,
      allPayments,
      allExpenses,
      allProducts,
      allMaterials,
      allMovements,
    ] = await Promise.all([
      db.select().from(atkSales),
      db.select().from(atkSaleItems),
      db.select().from(printingOrders).where(isNull(printingOrders.deletedAt)),
      db.select().from(printingOrderItems),
      db.select().from(payments).where(eq(payments.status, 'VALID')),
      db.select().from(expenses).where(isNull(expenses.deletedAt)),
      db.select().from(products).where(isNull(products.deletedAt)),
      db.select().from(rawMaterials).where(isNull(rawMaterials.deletedAt)),
      db.select().from(stockMovements),
    ]);

    const periodAtk = allAtk.filter((s) => {
      if (s.paymentStatus === 'VOID') return false;
      const dk = getJakartaDateKey(s.saleDate);
      return dk >= start && dk <= end;
    });
    const periodAtkIds = new Set(periodAtk.map((s) => s.id));

    const periodOrders = allOrders.filter((o) => {
      if (o.productionStatus === 'CANCELLED') return false;
      const dk = getJakartaDateKey(o.orderDate);
      return dk >= start && dk <= end;
    });
    const periodOrderIds = new Set(periodOrders.map((o) => o.id));

    const atkOmzet = periodAtk.reduce((sum, s) => sum + Number(s.totalAmount), 0);
    const atkHpp = allAtkItems
      .filter((it) => periodAtkIds.has(it.atkSaleId))
      .reduce((sum, it) => sum + Number(it.hppTotal), 0);

    // Printing order revenue recognized once by order total_amount (NOT double-counting DP!)
    const printOmzet = periodOrders.reduce((sum, o) => sum + Number(o.totalAmount), 0);
    const printHpp = allOrderItems
      .filter((it) => periodOrderIds.has(it.printingOrderId))
      .reduce((sum, it) => sum + Number(it.hppTotal), 0);

    const periodExpenses = allExpenses.filter((e) => e.expenseDate >= start && e.expenseDate <= end);
    const totalExpenses = periodExpenses.reduce((sum, e) => sum + Number(e.amount), 0);

    const totalOmzet = atkOmzet + printOmzet;
    const totalHpp = atkHpp + printHpp;
    const labaKotor = totalOmzet - totalHpp;
    const labaBersih = labaKotor - totalExpenses;

    // Payment ledger summary (cashflow)
    const periodPayments = allPayments.filter((p) => {
      const dk = getJakartaDateKey(p.paymentDate);
      return dk >= start && dk <= end;
    });

    const cashTunai = periodPayments
      .filter((p) => p.paymentMethod === 'TUNAI')
      .reduce((s, p) => s + Number(p.amount), 0);
    const cashTransfer = periodPayments
      .filter((p) => p.paymentMethod === 'TRANSFER')
      .reduce((s, p) => s + Number(p.amount), 0);
    const cashQris = periodPayments
      .filter((p) => p.paymentMethod === 'QRIS')
      .reduce((s, p) => s + Number(p.amount), 0);
    const totalDp = periodPayments
      .filter((p) => p.paymentType === 'DP')
      .reduce((s, p) => s + Number(p.amount), 0);
    const totalPelunasan = periodPayments
      .filter((p) => ['PELUNASAN', 'FULL', 'CICILAN'].includes(p.paymentType))
      .reduce((s, p) => s + Number(p.amount), 0);

    const totalReceivables = allOrders
      .filter((o) => o.productionStatus !== 'CANCELLED' && o.paymentStatus !== 'LUNAS')
      .reduce((s, o) => s + Number(o.remainingAmount), 0);

    // Stock report
    const periodMovements = allMovements.filter((m) => {
      const dk = getJakartaDateKey(m.createdAt);
      return dk >= start && dk <= end;
    });
    const stockInCount = periodMovements
      .filter((m) => Number(m.qtyChange) > 0)
      .reduce((s, m) => s + Number(m.qtyChange), 0);
    const stockOutCount = periodMovements
      .filter((m) => Number(m.qtyChange) < 0)
      .reduce((s, m) => s + Math.abs(Number(m.qtyChange)), 0);

    const productInventoryValue = allProducts.reduce(
      (s, p) => s + Number(p.stockQty) * Number(p.costPrice),
      0
    );
    const materialInventoryValue = allMaterials.reduce(
      (s, m) => s + Number(m.stockQty) * Number(m.costPerUnit),
      0
    );

    const topSellingMap = new Map<string, { name: string; qty: number; omzet: number }>();
    for (const it of allAtkItems) {
      if (!periodAtkIds.has(it.atkSaleId)) continue;
      const cur = topSellingMap.get(it.productId) || { name: it.productName, qty: 0, omzet: 0 };
      cur.qty += Number(it.baseQtyDeducted);
      cur.omzet += Number(it.subtotal);
      topSellingMap.set(it.productId, cur);
    }

    res.json({
      period: { start, end },
      divisions: {
        atk: {
          omzet: atkOmzet,
          hpp: atkHpp,
          labaKotor: atkOmzet - atkHpp,
          transactionCount: periodAtk.length,
        },
        printing: {
          omzet: printOmzet,
          hpp: printHpp,
          labaKotor: printOmzet - printHpp,
          orderCount: periodOrders.length,
        },
      },
      summary: {
        omzet: totalOmzet,
        hpp: totalHpp,
        labaKotor,
        biayaOperasional: totalExpenses,
        labaBersih,
        piutangPelanggan: totalReceivables,
      },
      paymentBreakdown: {
        tunai: cashTunai,
        transfer: cashTransfer,
        qris: cashQris,
        totalKasMasuk: cashTunai + cashTransfer + cashQris,
        totalDp,
        totalPelunasan,
      },
      stockReport: {
        stockInQty: stockInCount,
        stockOutQty: stockOutCount,
        productInventoryValue,
        materialInventoryValue,
        totalInventoryValue: productInventoryValue + materialInventoryValue,
        lowStockProducts: allProducts.filter((p) => Number(p.stockQty) <= Number(p.minStock)),
        lowStockMaterials: allMaterials.filter((m) => Number(m.stockQty) <= Number(m.minStock)),
        topSellingProducts: Array.from(topSellingMap.values())
          .sort((a, b) => b.qty - a.qty)
          .slice(0, 10),
      },
    });
  } catch (error) {
    console.error('Financial report error:', error);
    res.status(500).json({ error: 'Gagal menghitung laporan keuangan.' });
  }
});

export default router;
