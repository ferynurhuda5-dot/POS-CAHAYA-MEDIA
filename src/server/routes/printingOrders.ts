import { Router } from 'express';
import { eq, desc, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  printingOrders,
  printingOrderItems,
  orderStatusHistory,
  payments,
  materialRecipes,
  rawMaterials,
  stockMovements,
  activityLogs,
} from '../../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { recordUnifiedPayment, type PaymentMethod } from '../services/paymentService.ts';
import { getJakartaDateKey } from '../../lib/formatters.ts';

const router = Router();

const VALID_STATUSES = [
  'PESANAN_MASUK',
  'ANTRE_DESAIN',
  'PROSES_DESAIN',
  'PROSES_CETAK',
  'PROSES_FINISHING',
  'SIAP_DIAMBIL',
  'SELESAI',
  'CANCELLED',
];

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || 'ALL');
    const paymentFilter = String(req.query.paymentStatus || 'ALL');
    const dateFrom = String(req.query.dateFrom || '');
    const dateTo = String(req.query.dateTo || '');

    const orders = await db
      .select()
      .from(printingOrders)
      .where(isNull(printingOrders.deletedAt))
      .orderBy(desc(printingOrders.orderDate));

    const orderIds = orders.map((o) => o.id);
    const [items, histories, orderPayments] =
      orderIds.length > 0
        ? await Promise.all([
            db.select().from(printingOrderItems).where(inArray(printingOrderItems.printingOrderId, orderIds)),
            db
              .select()
              .from(orderStatusHistory)
              .where(inArray(orderStatusHistory.printingOrderId, orderIds))
              .orderBy(desc(orderStatusHistory.changedAt)),
            db
              .select()
              .from(payments)
              .where(inArray(payments.printingOrderId, orderIds))
              .orderBy(desc(payments.paymentDate)),
          ])
        : [[], [], []];

    const itemsMap = new Map<string, typeof items>();
    for (const it of items) {
      const arr = itemsMap.get(it.printingOrderId) || [];
      arr.push(it);
      itemsMap.set(it.printingOrderId, arr);
    }

    const histMap = new Map<string, typeof histories>();
    for (const h of histories) {
      const arr = histMap.get(h.printingOrderId) || [];
      arr.push(h);
      histMap.set(h.printingOrderId, arr);
    }

    const payMap = new Map<string, typeof orderPayments>();
    for (const p of orderPayments) {
      if (!p.printingOrderId) continue;
      const arr = payMap.get(p.printingOrderId) || [];
      arr.push(p);
      payMap.set(p.printingOrderId, arr);
    }

    const nowMs = Date.now();
    const enriched = orders
      .map((o) => {
        const dueMs = new Date(o.dueDate).getTime();
        const isCompleted = ['SIAP_DIAMBIL', 'SELESAI', 'CANCELLED'].includes(o.productionStatus);
        const hoursLeft = (dueMs - nowMs) / 3600000;
        const isDeadlineSoon = !isCompleted && hoursLeft <= 24;
        const isOverdue = !isCompleted && hoursLeft < 0;

        return {
          ...o,
          isDeadlineSoon,
          isOverdue,
          items: itemsMap.get(o.id) || [],
          statusHistory: histMap.get(o.id) || [],
          payments: payMap.get(o.id) || [],
        };
      })
      .filter((o) => {
        if (statusFilter !== 'ALL' && o.productionStatus !== statusFilter) return false;
        if (paymentFilter !== 'ALL' && o.paymentStatus !== paymentFilter) return false;
        if (search) {
          const matchOrderNo = o.orderNo.toLowerCase().includes(search);
          const matchCust = o.customerName.toLowerCase().includes(search);
          const matchWa = o.customerWhatsapp.toLowerCase().includes(search);
          const matchItem = o.items.some((i) => i.serviceName.toLowerCase().includes(search));
          if (!matchOrderNo && !matchCust && !matchWa && !matchItem) return false;
        }
        const dk = getJakartaDateKey(o.orderDate);
        if (dateFrom && dk < dateFrom) return false;
        if (dateTo && dk > dateTo) return false;
        return true;
      });

    res.json({ orders: enriched });
  } catch (error) {
    console.error('List printing orders error:', error);
    res.status(500).json({ error: 'Gagal memuat daftar pesanan percetakan.' });
  }
});

router.post('/', requireAuth, requireRole(['ADMIN', 'CASHIER']), async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const {
      idempotencyKey,
      customerId,
      customerName,
      customerWhatsapp,
      dueDate,
      items,
      discountAmount = 0,
      initialPayment = 0,
      paymentMethod = 'TUNAI',
      notes,
    } = req.body;

    if (!customerName || !customerWhatsapp) {
      return res.status(400).json({ error: 'Nama pelanggan dan nomor WhatsApp wajib diisi.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Minimal 1 layanan cetak harus ditambahkan.' });
    }

    const result = await db.transaction(async (tx) => {
      if (idempotencyKey) {
        const dup = await tx
          .select()
          .from(printingOrders)
          .where(eq(printingOrders.idempotencyKey, idempotencyKey))
          .limit(1);
        if (dup.length > 0) {
          return { duplicate: true, order: dup[0] };
        }
      }

      const dateCompact = getJakartaDateKey().replace(/-/g, '');
      const cntRes = await tx.select({ total: sql<number>`count(*)::int` }).from(printingOrders);
      const seq = String((cntRes[0]?.total ?? 0) + 1).padStart(4, '0');
      const rand = Math.floor(100 + Math.random() * 900);
      const orderNo = `ORD-${dateCompact}-${seq}-${rand}`;

      let subtotal = 0;
      const preparedItems: Array<{
        serviceId: string | null;
        itemCategory: string;
        serviceName: string;
        printSize: string | null;
        materialType: string | null;
        qty: number;
        widthM: number | null;
        heightM: number | null;
        designSpecs: string | null;
        designFileUrl: string | null;
        unitPrice: number;
        designFee: number;
        finishingFee: number;
        discountAmount: number;
        hppTotal: number;
        subtotal: number;
        bomLogs: Array<{ rawMaterialId: string; usedQty: number; stockAfter: number }>;
      }> = [];

      for (const item of items) {
        const qty = Math.max(1, Number(item.qty || 1));
        const unitPrice = Math.max(0, Number(item.unitPrice || 0));
        const designFee = Math.max(0, Number(item.designFee || 0));
        const finishingFee = Math.max(0, Number(item.finishingFee || 0));
        const itemDiscount = Math.max(0, Number(item.discountAmount || 0));
        const lineSubtotal = Math.max(0, Math.round(qty * unitPrice + designFee + finishingFee - itemDiscount));
        subtotal += lineSubtotal;

        let hppTotal = 0;
        const bomLogs: Array<{ rawMaterialId: string; usedQty: number; stockAfter: number }> = [];

        if (item.serviceId) {
          const recipes = await tx
            .select()
            .from(materialRecipes)
            .where(eq(materialRecipes.serviceId, item.serviceId));

          const areaMultiplier =
            item.widthM && item.heightM ? Number(item.widthM) * Number(item.heightM) * qty : qty;

          for (const rec of recipes) {
            const matRows = await tx
              .select()
              .from(rawMaterials)
              .where(eq(rawMaterials.id, rec.rawMaterialId))
              .for('update');
            if (matRows.length > 0 && !matRows[0].deletedAt) {
              const mat = matRows[0];
              const toleranceFactor = 1 + Number(rec.wasteTolerancePct) / 100;
              const usedQty = Number((areaMultiplier * Number(rec.qtyPerUnit) * toleranceFactor).toFixed(4));
              const currentStock = Number(mat.stockQty);
              if (currentStock < usedQty) {
                throw new Error(
                  `Bahan baku ${mat.name} tidak cukup (butuh ${usedQty} ${mat.unit}, sisa ${currentStock} ${mat.unit}).`
                );
              }
              const stockAfter = Number((currentStock - usedQty).toFixed(4));
              await tx
                .update(rawMaterials)
                .set({ stockQty: String(stockAfter), updatedAt: new Date() })
                .where(eq(rawMaterials.id, mat.id));

              hppTotal += usedQty * Number(mat.costPerUnit);
              bomLogs.push({ rawMaterialId: mat.id, usedQty, stockAfter });
            }
          }
        }

        preparedItems.push({
          serviceId: item.serviceId || null,
          itemCategory: item.itemCategory || 'SERVICE',
          serviceName: item.serviceName,
          printSize: item.printSize || null,
          materialType: item.materialType || null,
          qty,
          widthM: item.widthM ? Number(item.widthM) : null,
          heightM: item.heightM ? Number(item.heightM) : null,
          designSpecs: item.designSpecs || null,
          designFileUrl: item.designFileUrl || null,
          unitPrice,
          designFee,
          finishingFee,
          discountAmount: itemDiscount,
          hppTotal: Math.round(hppTotal),
          subtotal: lineSubtotal,
          bomLogs,
        });
      }

      const globalDiscount = Math.max(0, Number(discountAmount || 0));
      const totalAmount = Math.max(0, subtotal - globalDiscount);
      const resolvedDue = dueDate ? new Date(dueDate) : new Date(Date.now() + 24 * 60 * 60 * 1000);

      const insertedOrders = await tx
        .insert(printingOrders)
        .values({
          orderNo,
          idempotencyKey: idempotencyKey || null,
          customerId: customerId || null,
          customerName,
          customerWhatsapp,
          createdBy: user.id,
          dueDate: resolvedDue,
          productionStatus: 'PESANAN_MASUK',
          paymentStatus: 'BELUM_BAYAR',
          subtotal: String(subtotal),
          discountAmount: String(globalDiscount),
          totalAmount: String(totalAmount),
          paidAmount: '0',
          remainingAmount: String(totalAmount),
          isStockDeducted: true,
          notes: notes || null,
        })
        .returning();

      const order = insertedOrders[0];

      for (const pi of preparedItems) {
        await tx.insert(printingOrderItems).values({
          printingOrderId: order.id,
          serviceId: pi.serviceId,
          itemCategory: pi.itemCategory,
          serviceName: pi.serviceName,
          printSize: pi.printSize,
          materialType: pi.materialType,
          qty: String(pi.qty),
          widthM: pi.widthM !== null ? String(pi.widthM) : null,
          heightM: pi.heightM !== null ? String(pi.heightM) : null,
          designSpecs: pi.designSpecs,
          designFileUrl: pi.designFileUrl,
          unitPrice: String(pi.unitPrice),
          designFee: String(pi.designFee),
          finishingFee: String(pi.finishingFee),
          discountAmount: String(pi.discountAmount),
          hppTotal: String(pi.hppTotal),
          subtotal: String(pi.subtotal),
        });

        for (const bom of pi.bomLogs) {
          await tx.insert(stockMovements).values({
            itemType: 'RAW_MATERIAL',
            rawMaterialId: bom.rawMaterialId,
            movementType: 'ORDER_OUT',
            qtyChange: String(-bom.usedQty),
            stockAfter: String(bom.stockAfter),
            referenceType: 'PRINTING_ORDER',
            referenceId: order.id,
            notes: `Pemakaian bahan ${orderNo} (${pi.serviceName})`,
            createdBy: user.id,
          });
        }
      }

      await tx.insert(orderStatusHistory).values({
        printingOrderId: order.id,
        fromStatus: null,
        toStatus: 'PESANAN_MASUK',
        changedBy: user.id,
        changedByName: user.fullName,
        notes: 'Pesanan cetak dibuat',
      });

      let paymentRecord = null;
      if (Number(initialPayment) > 0) {
        const payRes = await recordUnifiedPayment(tx, {
          sourceType: 'PRINTING_ORDER',
          referenceId: order.id,
          amount: Number(initialPayment),
          tenderedAmount: Number(initialPayment),
          paymentMethod: paymentMethod as PaymentMethod,
          receivedBy: user.id,
          receivedByName: user.fullName,
          notes: `Pembayaran awal ${orderNo}`,
        });
        paymentRecord = payRes.payment;
      }

      const freshRows = await tx
        .select()
        .from(printingOrders)
        .where(eq(printingOrders.id, order.id))
        .limit(1);

      await tx.insert(activityLogs).values({
        userId: user.id,
        userName: user.fullName,
        action: 'CREATE_PRINTING_ORDER',
        entityType: 'PRINTING_ORDER',
        entityId: order.id,
        details: { orderNo, customerName, totalAmount, initialPayment },
      });

      return { duplicate: false, order: freshRows[0], payment: paymentRecord };
    });

    res.status(201).json(result);
  } catch (error: any) {
    console.error('Create printing order error:', error);
    res.status(400).json({ error: error.message || 'Gagal membuat pesanan percetakan.' });
  }
});

router.patch('/:id', requireAuth, requireRole(['ADMIN', 'CASHIER']), async (req: AuthRequest, res) => {
  try {
    const orderId = String(req.params.id);
    const { customerName, customerWhatsapp, dueDate, notes } = req.body;

    const updated = await db
      .update(printingOrders)
      .set({
        ...(customerName ? { customerName } : {}),
        ...(customerWhatsapp ? { customerWhatsapp } : {}),
        ...(dueDate ? { dueDate: new Date(dueDate) } : {}),
        ...(notes !== undefined ? { notes } : {}),
        updatedAt: new Date(),
      })
      .where(eq(printingOrders.id, orderId))
      .returning();

    if (updated.length === 0) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
    }
    res.json({ order: updated[0] });
  } catch (error: any) {
    console.error('Update order error:', error);
    res.status(400).json({ error: error.message || 'Gagal memperbarui pesanan.' });
  }
});

router.patch('/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const orderId = String(req.params.id);
    const { toStatus, notes } = req.body;

    if (!VALID_STATUSES.includes(toStatus)) {
      return res.status(400).json({ error: 'Status produksi tidak valid.' });
    }

    if (toStatus === 'CANCELLED' && user.roleCode !== 'ADMIN') {
      return res.status(403).json({ error: 'Hanya Administrator yang dapat membatalkan pesanan.' });
    }

    const result = await db.transaction(async (tx) => {
      const ordRows = await tx
        .select()
        .from(printingOrders)
        .where(eq(printingOrders.id, orderId))
        .for('update');
      if (ordRows.length === 0 || ordRows[0].deletedAt) {
        throw new Error('Pesanan tidak ditemukan.');
      }
      const order = ordRows[0];
      const fromStatus = order.productionStatus;

      if (fromStatus === 'CANCELLED') {
        throw new Error('Pesanan sudah dibatalkan.');
      }

      if (toStatus === 'CANCELLED' && order.isStockDeducted) {
        const movements = await tx
          .select()
          .from(stockMovements)
          .where(eq(stockMovements.referenceId, order.id));

        for (const mv of movements) {
          if (mv.movementType === 'ORDER_OUT' && mv.rawMaterialId) {
            const returnQty = Math.abs(Number(mv.qtyChange));
            const matRows = await tx
              .select()
              .from(rawMaterials)
              .where(eq(rawMaterials.id, mv.rawMaterialId))
              .for('update');
            if (matRows.length > 0) {
              const newStock = Number((Number(matRows[0].stockQty) + returnQty).toFixed(4));
              await tx
                .update(rawMaterials)
                .set({ stockQty: String(newStock), updatedAt: new Date() })
                .where(eq(rawMaterials.id, mv.rawMaterialId));

              await tx.insert(stockMovements).values({
                itemType: 'RAW_MATERIAL',
                rawMaterialId: mv.rawMaterialId,
                movementType: 'VOID_REVERSAL',
                qtyChange: String(returnQty),
                stockAfter: String(newStock),
                referenceType: 'PRINTING_ORDER',
                referenceId: order.id,
                notes: `Pengembalian bahan batal order ${order.orderNo}`,
                createdBy: user.id,
              });
            }
          }
        }

        await tx
          .update(payments)
          .set({ status: 'VOID', notes: `Pesanan ${order.orderNo} dibatalkan` })
          .where(eq(payments.printingOrderId, order.id));
      }

      await tx
        .update(printingOrders)
        .set({
          productionStatus: toStatus,
          ...(toStatus === 'CANCELLED' ? { isStockDeducted: false } : {}),
          updatedAt: new Date(),
        })
        .where(eq(printingOrders.id, order.id));

      await tx.insert(orderStatusHistory).values({
        printingOrderId: order.id,
        fromStatus,
        toStatus,
        changedBy: user.id,
        changedByName: user.fullName,
        notes: notes || null,
      });

      await tx.insert(activityLogs).values({
        userId: user.id,
        userName: user.fullName,
        action: 'UPDATE_ORDER_STATUS',
        entityType: 'PRINTING_ORDER',
        entityId: order.id,
        details: { orderNo: order.orderNo, fromStatus, toStatus },
      });

      return { id: order.id, fromStatus, toStatus };
    });

    res.json(result);
  } catch (error: any) {
    console.error('Update order status error:', error);
    res.status(400).json({ error: error.message || 'Gagal memperbarui status produksi.' });
  }
});

router.delete('/:id', requireAuth, requireRole(['ADMIN']), async (req: AuthRequest, res) => {
  try {
    const orderId = String(req.params.id);
    await db
      .update(printingOrders)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(printingOrders.id, orderId));
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Gagal menghapus pesanan.' });
  }
});

export default router;
