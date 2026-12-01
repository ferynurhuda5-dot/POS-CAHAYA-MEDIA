import { Router } from 'express';
import { eq, desc, asc } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  settings,
  users,
  roles,
  activityLogs,
  products,
  rawMaterials,
  services,
  customers,
  suppliers,
  atkSales,
  printingOrders,
  payments,
  expenses,
} from '../../db/schema.ts';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';

const router = Router();

router.get('/', requireAuth, async (_req, res) => {
  try {
    const rows = await db.select().from(settings);
    const map: Record<string, any> = {};
    for (const r of rows) {
      map[r.key] = r.value;
    }
    res.json({ settings: map });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat pengaturan aplikasi.' });
  }
});

router.put('/', requireAuth, requireRole(['ADMIN']), async (req: AuthRequest, res) => {
  try {
    const { key, value } = req.body;
    if (!key) return res.status(400).json({ error: 'Key pengaturan wajib diisi.' });
    await db
      .insert(settings)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: settings.key,
        set: { value, updatedAt: new Date() },
      });

    await db.insert(activityLogs).values({
      userId: req.appUser!.id,
      userName: req.appUser!.fullName,
      action: 'UPDATE_SETTING',
      entityType: 'SETTING',
      entityId: key,
      details: value,
    });
    res.json({ updated: true });
  } catch (error) {
    res.status(400).json({ error: 'Gagal menyimpan pengaturan.' });
  }
});

router.get('/users', requireAuth, requireRole(['ADMIN']), async (_req, res) => {
  try {
    const [allUsers, allRoles] = await Promise.all([
      db.select().from(users).orderBy(asc(users.fullName)),
      db.select().from(roles),
    ]);
    res.json({ users: allUsers, roles: allRoles });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat daftar pengguna.' });
  }
});

router.post('/users', requireAuth, requireRole(['ADMIN']), async (req: AuthRequest, res) => {
  try {
    const { email, fullName, roleCode = 'CASHIER' } = req.body;
    if (!email || !fullName) {
      return res.status(400).json({ error: 'Email Google dan nama lengkap wajib diisi.' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const created = await db
      .insert(users)
      .values({
        email: normalizedEmail,
        fullName: String(fullName).trim(),
        roleCode,
        isActive: true,
      })
      .returning();

    await db.insert(activityLogs).values({
      userId: req.appUser!.id,
      userName: req.appUser!.fullName,
      action: 'ADD_USER',
      entityType: 'USER',
      entityId: created[0].id,
      details: { email: normalizedEmail, roleCode },
    });

    res.status(201).json({ user: created[0] });
  } catch (error: any) {
    res.status(400).json({ error: error.message || 'Gagal menambah pengguna.' });
  }
});

router.put('/users/:id', requireAuth, requireRole(['ADMIN']), async (req: AuthRequest, res) => {
  try {
    const userId = String(req.params.id);
    const { fullName, roleCode, isActive } = req.body;

    if (userId === req.appUser!.id && isActive === false) {
      return res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Anda sendiri.' });
    }

    const updated = await db
      .update(users)
      .set({
        ...(fullName !== undefined ? { fullName } : {}),
        ...(roleCode !== undefined ? { roleCode } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();

    res.json({ user: updated[0] });
  } catch (error) {
    res.status(400).json({ error: 'Gagal memperbarui pengguna.' });
  }
});

router.get('/activity-logs', requireAuth, requireRole(['ADMIN']), async (_req, res) => {
  try {
    const logs = await db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(80);
    res.json({ logs });
  } catch (error) {
    res.status(500).json({ error: 'Gagal memuat riwayat aktivitas.' });
  }
});

router.get('/backup', requireAuth, requireRole(['ADMIN']), async (_req, res) => {
  try {
    const [
      allUsers,
      allSuppliers,
      allCustomers,
      allProducts,
      allRaw,
      allServices,
      allAtk,
      allOrders,
      allPayments,
      allExpenses,
      allSettings,
    ] = await Promise.all([
      db.select().from(users),
      db.select().from(suppliers),
      db.select().from(customers),
      db.select().from(products),
      db.select().from(rawMaterials),
      db.select().from(services),
      db.select().from(atkSales),
      db.select().from(printingOrders),
      db.select().from(payments),
      db.select().from(expenses),
      db.select().from(settings),
    ]);

    res.json({
      exportedAt: new Date().toISOString(),
      app: 'CAHAYA MEDIA – POS & Printing Management System',
      tables: {
        users: allUsers,
        suppliers: allSuppliers,
        customers: allCustomers,
        products: allProducts,
        rawMaterials: allRaw,
        services: allServices,
        atkSales: allAtk,
        printingOrders: allOrders,
        payments: allPayments,
        expenses: allExpenses,
        settings: allSettings,
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Gagal mengekspor cadangan database.' });
  }
});

export default router;
