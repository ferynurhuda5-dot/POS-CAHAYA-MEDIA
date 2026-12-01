import { Router } from 'express';
import { desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { payments, atkSales, printingOrders } from '../../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { recordUnifiedPayment, type PaymentMethod } from '../services/paymentService.ts';
import { getJakartaDateKey } from '../../lib/formatters.ts';

const router = Router();

router.get('/', requireAuth, requireRole(['ADMIN', 'CASHIER']), async (req: AuthRequest, res) => {
  try {
    const sourceType = String(req.query.sourceType || 'ALL');
    const methodFilter = String(req.query.method || 'ALL');
    const dateFrom = String(req.query.dateFrom || '');
    const dateTo = String(req.query.dateTo || '');

    const [allPayments, allSales, allOrders] = await Promise.all([
      db.select().from(payments).orderBy(desc(payments.paymentDate)),
      db.select().from(atkSales),
      db.select().from(printingOrders),
    ]);

    const saleMap = new Map(allSales.map((s) => [s.id, s]));
    const orderMap = new Map(allOrders.map((o) => [o.id, o]));

    const enriched = allPayments
      .map((p) => {
        const sale = p.atkSaleId ? saleMap.get(p.atkSaleId) : null;
        const order = p.printingOrderId ? orderMap.get(p.printingOrderId) : null;
        return {
          ...p,
          referenceNo: sale?.invoiceNo || order?.orderNo || '-',
          customerName: sale?.customerName || order?.customerName || 'Pelanggan Umum',
        };
      })
      .filter((p) => {
        if (sourceType !== 'ALL' && p.sourceType !== sourceType) return false;
        if (methodFilter !== 'ALL' && p.paymentMethod !== methodFilter) return false;
        const dk = getJakartaDateKey(p.paymentDate);
        if (dateFrom && dk < dateFrom) return false;
        if (dateTo && dk > dateTo) return false;
        return true;
      });

    res.json({ payments: enriched });
  } catch (error) {
    console.error('List payments error:', error);
    res.status(500).json({ error: 'Gagal memuat data pembayaran terpadu.' });
  }
});

router.post('/', requireAuth, requireRole(['ADMIN', 'CASHIER']), async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const { sourceType, referenceId, amount, tenderedAmount, paymentMethod = 'TUNAI', notes } = req.body;

    if (!sourceType || !referenceId) {
      return res.status(400).json({ error: 'Referensi transaksi atau pesanan wajib diisi.' });
    }

    const result = await db.transaction(async (tx) =>
      recordUnifiedPayment(tx, {
        sourceType,
        referenceId,
        amount: Number(amount),
        tenderedAmount: tenderedAmount !== undefined ? Number(tenderedAmount) : undefined,
        paymentMethod: paymentMethod as PaymentMethod,
        receivedBy: user.id,
        receivedByName: user.fullName,
        notes,
      })
    );

    res.status(201).json(result);
  } catch (error: any) {
    console.error('Unified payment error:', error);
    res.status(400).json({ error: error.message || 'Gagal mencatat pembayaran.' });
  }
});

export default router;
