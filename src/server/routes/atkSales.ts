import { Router } from 'express';
import { eq, desc, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  atkSales,
  atkSaleItems,
  products,
  productUnits,
  stockMovements,
  payments,
  activityLogs,
} from '../../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { recordUnifiedPayment, type PaymentMethod } from '../services/paymentService.ts';
import { getJakartaDateKey } from '../../lib/formatters.ts';

const router = Router();

router.get('/', requireAuth, requireRole(['ADMIN', 'CASHIER']), async (req: AuthRequest, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || 'ALL');
    const dateFrom = String(req.query.dateFrom || '');
    const dateTo = String(req.query.dateTo || '');

    const sales = await db.select().from(atkSales).orderBy(desc(atkSales.saleDate));
    const saleIds = sales.map((s) => s.id);
    const items =
      saleIds.length > 0
        ? await db.select().from(atkSaleItems).where(inArray(atkSaleItems.atkSaleId, saleIds))
        : [];

    const itemsBySale = new Map<string, typeof items>();
    for (const it of items) {
      const arr = itemsBySale.get(it.atkSaleId) || [];
      arr.push(it);
      itemsBySale.set(it.atkSaleId, arr);
    }

    const enriched = sales
      .map((s) => ({
        ...s,
        items: itemsBySale.get(s.id) || [],
      }))
      .filter((s) => {
        if (statusFilter !== 'ALL' && s.paymentStatus !== statusFilter) return false;
        if (search) {
          const matchInvoice = s.invoiceNo.toLowerCase().includes(search);
          const matchCust = s.customerName.toLowerCase().includes(search);
          const matchItem = s.items.some((it) => it.productName.toLowerCase().includes(search));
          if (!matchInvoice && !matchCust && !matchItem) return false;
        }
        const dk = getJakartaDateKey(s.saleDate);
        if (dateFrom && dk < dateFrom) return false;
        if (dateTo && dk > dateTo) return false;
        return true;
      });

    res.json({ sales: enriched });
  } catch (error) {
    console.error('List ATK sales error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat transaksi ATK.' });
  }
});

router.post('/', requireAuth, requireRole(['ADMIN', 'CASHIER']), async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const {
      idempotencyKey,
      customerId,
      customerName,
      items,
      discountAmount = 0,
      paidAmount,
      paymentMethod = 'TUNAI',
      notes,
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Keranjang belanja ATK masih kosong.' });
    }

    const result = await db.transaction(async (tx) => {
      if (idempotencyKey) {
        const dup = await tx
          .select()
          .from(atkSales)
          .where(eq(atkSales.idempotencyKey, idempotencyKey))
          .limit(1);
        if (dup.length > 0) {
          return { duplicate: true, sale: dup[0] };
        }
      }

      const dateCompact = getJakartaDateKey().replace(/-/g, '');
      const cntRes = await tx.select({ total: sql<number>`count(*)::int` }).from(atkSales);
      const seq = String((cntRes[0]?.total ?? 0) + 1).padStart(4, '0');
      const rand = Math.floor(100 + Math.random() * 900);
      const invoiceNo = `ATK-${dateCompact}-${seq}-${rand}`;

      let subtotal = 0;
      const preparedItems: Array<{
        productId: string;
        productUnitId: string | null;
        productName: string;
        unitName: string;
        qty: number;
        baseQtyDeducted: number;
        unitPrice: number;
        discountAmount: number;
        hppTotal: number;
        subtotal: number;
        stockAfter: number;
      }> = [];

      for (const item of items) {
        const prodRows = await tx
          .select()
          .from(products)
          .where(eq(products.id, item.productId))
          .for('update');
        if (prodRows.length === 0 || prodRows[0].deletedAt) {
          throw new Error(`Produk ATK tidak ditemukan: ${item.productName || item.productId}`);
        }
        const prod = prodRows[0];

        let factor = 1;
        let resolvedUnitName = prod.baseUnit;
        let resolvedPrice = Number(item.unitPrice ?? prod.sellPrice);

        if (item.productUnitId) {
          const unitRows = await tx
            .select()
            .from(productUnits)
            .where(eq(productUnits.id, item.productUnitId))
            .limit(1);
          if (unitRows.length > 0) {
            factor = Number(unitRows[0].conversionFactor);
            resolvedUnitName = unitRows[0].unitName;
            resolvedPrice = Number(item.unitPrice ?? unitRows[0].sellPrice);
          }
        }

        const qty = Number(item.qty);
        if (qty <= 0) throw new Error(`Jumlah item ${prod.name} harus lebih dari 0.`);
        const baseQtyNeeded = Number((qty * factor).toFixed(4));
        const currentStock = Number(prod.stockQty);

        if (currentStock < baseQtyNeeded) {
          throw new Error(
            `Stok ${prod.name} tidak mencukupi (dibutuhkan ${baseQtyNeeded} ${prod.baseUnit}, tersedia ${currentStock} ${prod.baseUnit}).`
          );
        }

        const stockAfter = Number((currentStock - baseQtyNeeded).toFixed(4));
        await tx
          .update(products)
          .set({ stockQty: String(stockAfter), updatedAt: new Date() })
          .where(eq(products.id, prod.id));

        const itemDiscount = Math.max(0, Number(item.discountAmount || 0));
        const lineSubtotal = Math.max(0, Math.round(qty * resolvedPrice - itemDiscount));
        subtotal += lineSubtotal;

        preparedItems.push({
          productId: prod.id,
          productUnitId: item.productUnitId || null,
          productName: prod.name,
          unitName: item.unitName || resolvedUnitName,
          qty,
          baseQtyDeducted: baseQtyNeeded,
          unitPrice: resolvedPrice,
          discountAmount: itemDiscount,
          hppTotal: Math.round(Number(prod.costPrice) * baseQtyNeeded),
          subtotal: lineSubtotal,
          stockAfter,
        });
      }

      const globalDisc = Math.max(0, Number(discountAmount || 0));
      const totalAmount = Math.max(0, subtotal - globalDisc);
      const tendered = Number(paidAmount ?? totalAmount);
      if (tendered < totalAmount) {
        throw new Error('Uang diterima kurang dari total pembayaran.');
      }
      const changeAmount = paymentMethod === 'TUNAI' ? Math.max(0, tendered - totalAmount) : 0;

      const insertedSales = await tx
        .insert(atkSales)
        .values({
          invoiceNo,
          idempotencyKey: idempotencyKey || null,
          customerId: customerId || null,
          customerName: customerName || 'Pelanggan Umum',
          cashierId: user.id,
          cashierName: user.fullName,
          subtotal: String(subtotal),
          discountAmount: String(globalDisc),
          totalAmount: String(totalAmount),
          paidAmount: String(tendered),
          changeAmount: String(changeAmount),
          paymentMethod,
          paymentStatus: 'LUNAS',
          isStockDeducted: true,
          notes: notes || null,
        })
        .returning();

      const sale = insertedSales[0];

      for (const pi of preparedItems) {
        await tx.insert(atkSaleItems).values({
          atkSaleId: sale.id,
          productId: pi.productId,
          productUnitId: pi.productUnitId,
          productName: pi.productName,
          unitName: pi.unitName,
          qty: String(pi.qty),
          baseQtyDeducted: String(pi.baseQtyDeducted),
          unitPrice: String(pi.unitPrice),
          discountAmount: String(pi.discountAmount),
          hppTotal: String(pi.hppTotal),
          subtotal: String(pi.subtotal),
        });

        await tx.insert(stockMovements).values({
          itemType: 'PRODUCT',
          productId: pi.productId,
          movementType: 'SALE_OUT',
          qtyChange: String(-pi.baseQtyDeducted),
          stockAfter: String(pi.stockAfter),
          referenceType: 'ATK_SALE',
          referenceId: sale.id,
          notes: `Penjualan ATK ${invoiceNo} (${pi.qty} ${pi.unitName})`,
          createdBy: user.id,
        });
      }

      const payResult = await recordUnifiedPayment(tx, {
        sourceType: 'ATK_SALE',
        referenceId: sale.id,
        amount: totalAmount,
        tenderedAmount: tendered,
        paymentMethod: paymentMethod as PaymentMethod,
        receivedBy: user.id,
        receivedByName: user.fullName,
        notes: `Kasir ATK ${invoiceNo}`,
      });

      await tx.insert(activityLogs).values({
        userId: user.id,
        userName: user.fullName,
        action: 'CREATE_ATK_SALE',
        entityType: 'ATK_SALE',
        entityId: sale.id,
        details: { invoiceNo, totalAmount, paymentMethod },
      });

      return { duplicate: false, sale, items: preparedItems, payment: payResult.payment };
    });

    res.status(201).json(result);
  } catch (error: any) {
    console.error('Create ATK sale error:', error);
    res.status(400).json({ error: error.message || 'Gagal menyimpan transaksi ATK.' });
  }
});

router.post('/:id/void', requireAuth, requireRole(['ADMIN']), async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const saleId = String(req.params.id);
    const reason = String(req.body.reason || 'Pembatalan transaksi oleh Admin');

    const result = await db.transaction(async (tx) => {
      const saleRows = await tx
        .select()
        .from(atkSales)
        .where(eq(atkSales.id, saleId))
        .for('update');
      if (saleRows.length === 0) throw new Error('Transaksi ATK tidak ditemukan.');
      const sale = saleRows[0];

      if (sale.paymentStatus === 'VOID' || !sale.isStockDeducted) {
        throw new Error('Transaksi ini sudah dibatalkan sebelumnya.');
      }

      const items = await tx
        .select()
        .from(atkSaleItems)
        .where(eq(atkSaleItems.atkSaleId, sale.id));

      for (const item of items) {
        const prodRows = await tx
          .select()
          .from(products)
          .where(eq(products.id, item.productId))
          .for('update');
        if (prodRows.length > 0) {
          const returnQty = Number(item.baseQtyDeducted);
          const newStock = Number((Number(prodRows[0].stockQty) + returnQty).toFixed(4));
          await tx
            .update(products)
            .set({ stockQty: String(newStock), updatedAt: new Date() })
            .where(eq(products.id, item.productId));

          await tx.insert(stockMovements).values({
            itemType: 'PRODUCT',
            productId: item.productId,
            movementType: 'VOID_REVERSAL',
            qtyChange: String(returnQty),
            stockAfter: String(newStock),
            referenceType: 'ATK_SALE',
            referenceId: sale.id,
            notes: `Pembatalan ${sale.invoiceNo}: ${reason}`,
            createdBy: user.id,
          });
        }
      }

      await tx
        .update(payments)
        .set({ status: 'VOID', notes: `Dibatalkan: ${reason}` })
        .where(eq(payments.atkSaleId, sale.id));

      await tx
        .update(atkSales)
        .set({
          paymentStatus: 'VOID',
          isStockDeducted: false,
          voidReason: reason,
          voidedBy: user.id,
          voidedAt: new Date(),
        })
        .where(eq(atkSales.id, sale.id));

      await tx.insert(activityLogs).values({
        userId: user.id,
        userName: user.fullName,
        action: 'VOID_ATK_SALE',
        entityType: 'ATK_SALE',
        entityId: sale.id,
        details: { invoiceNo: sale.invoiceNo, reason },
      });

      return { voided: true, invoiceNo: sale.invoiceNo };
    });

    res.json(result);
  } catch (error: any) {
    console.error('Void ATK sale error:', error);
    res.status(400).json({ error: error.message || 'Gagal membatalkan transaksi ATK.' });
  }
});

export default router;
