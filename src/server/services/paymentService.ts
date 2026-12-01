import { eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { atkSales, printingOrders, payments } from '../../db/schema.ts';
import { getJakartaDateKey } from '../../lib/formatters.ts';

export type PaymentMethod = 'TUNAI' | 'TRANSFER' | 'QRIS';

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function recordUnifiedPayment(
  tx: DbTransaction,
  params: {
    sourceType: 'ATK_SALE' | 'PRINTING_ORDER';
    referenceId: string;
    amount: number;
    tenderedAmount?: number;
    paymentMethod: PaymentMethod;
    receivedBy: string;
    receivedByName: string;
    notes?: string;
  }
) {
  const payAmount = Math.round(Number(params.amount || 0));
  if (!payAmount || payAmount <= 0) {
    throw new Error('Nominal pembayaran harus lebih besar dari Rp 0');
  }

  const dateCompact = getJakartaDateKey().replace(/-/g, '');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const countRes = await tx
    .select({ total: sql<number>`count(*)::int` })
    .from(payments);
  const seq = String((countRes[0]?.total ?? 0) + 1).padStart(4, '0');
  const receiptNo = `PAY-${dateCompact}-${seq}-${randomSuffix}`;

  if (params.sourceType === 'ATK_SALE') {
    const saleRows = await tx
      .select()
      .from(atkSales)
      .where(eq(atkSales.id, params.referenceId))
      .for('update');
    if (saleRows.length === 0) throw new Error('Transaksi ATK tidak ditemukan.');
    const sale = saleRows[0];
    const totalAmount = Number(sale.totalAmount);
    const tendered = Math.round(Number(params.tenderedAmount ?? payAmount));

    if (tendered < totalAmount) {
      throw new Error('Pembayaran transaksi ATK harus lunas.');
    }
    const change = params.paymentMethod === 'TUNAI' ? Math.max(0, tendered - totalAmount) : 0;

    const inserted = await tx
      .insert(payments)
      .values({
        receiptNo,
        sourceType: 'ATK_SALE',
        atkSaleId: sale.id,
        printingOrderId: null,
        paymentType: 'FULL',
        paymentMethod: params.paymentMethod,
        amount: String(totalAmount),
        tenderedAmount: String(tendered),
        changeAmount: String(change),
        status: 'VALID',
        receivedBy: params.receivedBy,
        receivedByName: params.receivedByName,
        notes: params.notes || `Pembayaran ${sale.invoiceNo}`,
      })
      .returning();

    return { payment: inserted[0], statusAfter: 'LUNAS' as const, remainingAfter: 0 };
  }

  // PRINTING_ORDER (DP, Cicilan, atau Pelunasan)
  const orderRows = await tx
    .select()
    .from(printingOrders)
    .where(eq(printingOrders.id, params.referenceId))
    .for('update');
  if (orderRows.length === 0) throw new Error('Pesanan percetakan tidak ditemukan.');
  const order = orderRows[0];

  if (order.deletedAt || order.productionStatus === 'CANCELLED') {
    throw new Error('Pesanan telah dibatalkan.');
  }
  if (order.paymentStatus === 'LUNAS') {
    throw new Error('Pesanan ini sudah lunas.');
  }

  const currentPaid = Number(order.paidAmount);
  const totalAmount = Number(order.totalAmount);
  const remaining = Math.max(0, totalAmount - currentPaid);
  const tendered = Math.round(Number(params.tenderedAmount ?? payAmount));

  if (params.paymentMethod !== 'TUNAI' && payAmount > remaining) {
    throw new Error(`Nominal ${params.paymentMethod} melebihi sisa tagihan (Rp ${remaining.toLocaleString('id-ID')}).`);
  }

  const appliedAmount = Math.min(payAmount, remaining);
  const change = params.paymentMethod === 'TUNAI' ? Math.max(0, tendered - appliedAmount) : 0;
  const newPaid = currentPaid + appliedAmount;
  const newRemaining = Math.max(0, totalAmount - newPaid);

  let paymentStatus: 'DP' | 'CICILAN' | 'LUNAS' = 'CICILAN';
  let paymentType: 'FULL' | 'DP' | 'CICILAN' | 'PELUNASAN' = 'CICILAN';

  if (newRemaining <= 0) {
    paymentStatus = 'LUNAS';
    paymentType = currentPaid === 0 ? 'FULL' : 'PELUNASAN';
  } else if (currentPaid === 0) {
    paymentStatus = 'DP';
    paymentType = 'DP';
  }

  const inserted = await tx
    .insert(payments)
    .values({
      receiptNo,
      sourceType: 'PRINTING_ORDER',
      atkSaleId: null,
      printingOrderId: order.id,
      paymentType,
      paymentMethod: params.paymentMethod,
      amount: String(appliedAmount),
      tenderedAmount: String(tendered),
      changeAmount: String(change),
      status: 'VALID',
      receivedBy: params.receivedBy,
      receivedByName: params.receivedByName,
      notes: params.notes || `${paymentType} ${order.orderNo}`,
    })
    .returning();

  await tx
    .update(printingOrders)
    .set({
      paidAmount: String(newPaid),
      remainingAmount: String(newRemaining),
      paymentStatus,
      updatedAt: new Date(),
    })
    .where(eq(printingOrders.id, order.id));

  return { payment: inserted[0], statusAfter: paymentStatus, remainingAfter: newRemaining };
}
