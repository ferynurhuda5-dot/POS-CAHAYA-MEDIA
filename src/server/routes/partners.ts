import { Router } from 'express';
import { eq, isNull, desc, asc } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  suppliers,
  customers,
  purchases,
  purchaseItems,
  products,
  productUnits,
  rawMaterials,
  stockMovements,
  atkSales,
  printingOrders,
} from '../../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

// --- SUPPLIERS ---
router.get('/suppliers', requireAuth, async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(suppliers)
      .where(isNull(suppliers.deletedAt))
      .orderBy(asc(suppliers.name));
    res.json({ suppliers: rows });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat data supplier.' });
  }
});

router.post('/suppliers', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    const { name, phone, address, notes } = req.body;
    if (!name) return res.status(400).json({ error: 'Nama supplier wajib diisi.' });
    const created = await db
      .insert(suppliers)
      .values({ name, phone: phone || null, address: address || null, notes: notes || null })
      .returning();
    res.status(201).json({ supplier: created[0] });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menyimpan supplier.' });
  }
});

router.put('/suppliers/:id', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    const { name, phone, address, notes } = req.body;
    const updated = await db
      .update(suppliers)
      .set({ name, phone, address, notes, updatedAt: new Date() })
      .where(eq(suppliers.id, String(req.params.id)))
      .returning();
    res.json({ supplier: updated[0] });
  } catch (error) {
    res.status(400).json({ error: 'Gagal memperbarui supplier.' });
  }
});

router.delete('/suppliers/:id', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    await db
      .update(suppliers)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(suppliers.id, String(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Gagal menghapus supplier.' });
  }
});

// --- PURCHASES (PEMBELIAN BARANG & BAHAN BAKU -> AUTO INCREMENT STOK) ---
router.get('/purchases', requireAuth, requireRole(['ADMIN']), async (_req, res) => {
  try {
    const [allPurchases, allItems, allSuppliers] = await Promise.all([
      db.select().from(purchases).orderBy(desc(purchases.purchaseDate), desc(purchases.createdAt)),
      db.select().from(purchaseItems),
      db.select().from(suppliers),
    ]);
    const supMap = new Map(allSuppliers.map((s) => [s.id, s.name]));
    const itemMap = new Map<string, typeof allItems>();
    for (const it of allItems) {
      const arr = itemMap.get(it.purchaseId) || [];
      arr.push(it);
      itemMap.set(it.purchaseId, arr);
    }

    const enriched = allPurchases.map((p) => ({
      ...p,
      supplierName: supMap.get(p.supplierId) || '-',
      items: itemMap.get(p.id) || [],
    }));
    res.json({ purchases: enriched });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat riwayat pembelian.' });
  }
});

router.post('/purchases', requireAuth, requireRole(['ADMIN']), async (req: AuthRequest, res) => {
  try {
    const user = req.appUser!;
    const { invoiceNo, supplierId, purchaseDate, paymentMethod = 'TUNAI', paymentStatus = 'LUNAS', notes, items } = req.body;

    if (!invoiceNo || !supplierId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Nomor faktur, supplier, dan daftar barang wajib diisi.' });
    }

    const created = await db.transaction(async (tx) => {
      let totalAmount = 0;
      const prepared: Array<{
        itemType: 'PRODUCT' | 'RAW_MATERIAL';
        productId: string | null;
        productUnitId: string | null;
        rawMaterialId: string | null;
        itemName: string;
        unitName: string;
        qty: number;
        baseQtyAdded: number;
        buyPrice: number;
        subtotal: number;
        stockAfter: number;
      }> = [];

      for (const item of items) {
        const qty = Math.max(0.0001, Number(item.qty || 1));
        const buyPrice = Math.max(0, Number(item.buyPrice || 0));
        const subtotal = Math.round(qty * buyPrice);
        totalAmount += subtotal;

        if (item.itemType === 'PRODUCT') {
          const prodRows = await tx.select().from(products).where(eq(products.id, item.productId)).for('update');
          if (prodRows.length === 0) throw new Error('Produk tidak ditemukan.');
          const prod = prodRows[0];

          let factor = 1;
          let unitName = prod.baseUnit;
          if (item.productUnitId) {
            const unitRows = await tx
              .select()
              .from(productUnits)
              .where(eq(productUnits.id, item.productUnitId))
              .limit(1);
            if (unitRows.length > 0) {
              factor = Number(unitRows[0].conversionFactor);
              unitName = unitRows[0].unitName;
            }
          }

          const baseAdded = Number((qty * factor).toFixed(4));
          const stockAfter = Number((Number(prod.stockQty) + baseAdded).toFixed(4));
          const newCostPerBase = factor > 0 ? Math.round(buyPrice / factor) : Number(prod.costPrice);

          await tx
            .update(products)
            .set({
              stockQty: String(stockAfter),
              ...(newCostPerBase > 0 ? { costPrice: String(newCostPerBase) } : {}),
              updatedAt: new Date(),
            })
            .where(eq(products.id, prod.id));

          prepared.push({
            itemType: 'PRODUCT',
            productId: prod.id,
            productUnitId: item.productUnitId || null,
            rawMaterialId: null,
            itemName: prod.name,
            unitName,
            qty,
            baseQtyAdded: baseAdded,
            buyPrice,
            subtotal,
            stockAfter,
          });
        } else {
          const matRows = await tx
            .select()
            .from(rawMaterials)
            .where(eq(rawMaterials.id, item.rawMaterialId))
            .for('update');
          if (matRows.length === 0) throw new Error('Bahan baku tidak ditemukan.');
          const mat = matRows[0];

          const stockAfter = Number((Number(mat.stockQty) + qty).toFixed(4));
          await tx
            .update(rawMaterials)
            .set({
              stockQty: String(stockAfter),
              ...(buyPrice > 0 ? { costPerUnit: String(buyPrice) } : {}),
              updatedAt: new Date(),
            })
            .where(eq(rawMaterials.id, mat.id));

          prepared.push({
            itemType: 'RAW_MATERIAL',
            productId: null,
            productUnitId: null,
            rawMaterialId: mat.id,
            itemName: mat.name,
            unitName: mat.unit,
            qty,
            baseQtyAdded: qty,
            buyPrice,
            subtotal,
            stockAfter,
          });
        }
      }

      const insertedPurchase = await tx
        .insert(purchases)
        .values({
          invoiceNo,
          supplierId,
          purchaseDate: purchaseDate || new Date().toISOString().slice(0, 10),
          totalAmount: String(totalAmount),
          paymentMethod,
          paymentStatus,
          notes: notes || null,
          createdBy: user.id,
        })
        .returning();

      const purchase = insertedPurchase[0];

      for (const p of prepared) {
        await tx.insert(purchaseItems).values({
          purchaseId: purchase.id,
          itemType: p.itemType,
          productId: p.productId,
          productUnitId: p.productUnitId,
          rawMaterialId: p.rawMaterialId,
          itemName: p.itemName,
          unitName: p.unitName,
          qty: String(p.qty),
          baseQtyAdded: String(p.baseQtyAdded),
          buyPrice: String(p.buyPrice),
          subtotal: String(p.subtotal),
        });

        await tx.insert(stockMovements).values({
          itemType: p.itemType,
          productId: p.productId,
          rawMaterialId: p.rawMaterialId,
          movementType: 'PURCHASE_IN',
          qtyChange: String(p.baseQtyAdded),
          stockAfter: String(p.stockAfter),
          referenceType: 'PURCHASE',
          referenceId: purchase.id,
          notes: `Pembelian faktur ${invoiceNo}`,
          createdBy: user.id,
        });
      }

      return purchase;
    });

    res.status(201).json({ purchase: created });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal mencatat pembelian.' });
  }
});

// --- CUSTOMERS (MANAJEMEN PELANGGAN) ---
router.get('/customers', requireAuth, async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const [allCust, allAtk, allOrders] = await Promise.all([
      db.select().from(customers).where(isNull(customers.deletedAt)).orderBy(asc(customers.name)),
      db.select().from(atkSales),
      db.select().from(printingOrders).where(isNull(printingOrders.deletedAt)),
    ]);

    const enriched = allCust
      .map((c) => {
        const custAtk = allAtk.filter((s) => s.customerId === c.id && s.paymentStatus !== 'VOID');
        const custOrders = allOrders.filter(
          (o) => o.customerId === c.id && o.productionStatus !== 'CANCELLED'
        );
        const totalPurchase =
          custAtk.reduce((acc, s) => acc + Number(s.totalAmount), 0) +
          custOrders.reduce((acc, o) => acc + Number(o.totalAmount), 0);
        const totalReceivables = custOrders
          .filter((o) => o.paymentStatus !== 'LUNAS')
          .reduce((acc, o) => acc + Number(o.remainingAmount), 0);

        return {
          ...c,
          atkCount: custAtk.length,
          orderCount: custOrders.length,
          totalPurchase,
          totalReceivables,
          recentAtkSales: custAtk.slice(0, 5),
          recentOrders: custOrders.slice(0, 5),
        };
      })
      .filter((c) => {
        if (!search) return true;
        return c.name.toLowerCase().includes(search) || c.whatsapp.toLowerCase().includes(search);
      });

    res.json({ customers: enriched });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat data pelanggan.' });
  }
});

router.post('/customers', requireAuth, requireRole(['ADMIN', 'CASHIER']), async (req, res) => {
  try {
    const { name, whatsapp, address, notes } = req.body;
    if (!name || !whatsapp) return res.status(400).json({ error: 'Nama dan nomor WhatsApp wajib diisi.' });
    const created = await db
      .insert(customers)
      .values({ name, whatsapp, address: address || null, notes: notes || null })
      .returning();
    res.status(201).json({ customer: created[0] });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menambah pelanggan.' });
  }
});

router.put('/customers/:id', requireAuth, requireRole(['ADMIN', 'CASHIER']), async (req, res) => {
  try {
    const { name, whatsapp, address, notes } = req.body;
    const updated = await db
      .update(customers)
      .set({ name, whatsapp, address, notes, updatedAt: new Date() })
      .where(eq(customers.id, String(req.params.id)))
      .returning();
    res.json({ customer: updated[0] });
  } catch (error) {
    res.status(400).json({ error: 'Gagal memperbarui pelanggan.' });
  }
});

router.delete('/customers/:id', requireAuth, requireRole(['ADMIN']), async (req, res) => {
  try {
    await db
      .update(customers)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(customers.id, String(req.params.id)));
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Gagal menghapus pelanggan.' });
  }
});

export default router;
