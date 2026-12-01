import type { Request, Response, NextFunction } from 'express';
import { eq, count } from 'drizzle-orm';
import { adminAuth } from '../../lib/firebase-admin.ts';
import { db } from '../../db/index.ts';
import { users, roles } from '../../db/schema.ts';

export type RoleCode = 'ADMIN' | 'CASHIER' | 'PRODUCTION';

export interface AppUser {
  id: string;
  uid: string;
  email: string;
  fullName: string;
  roleCode: RoleCode;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  appUser?: AppUser;
}

async function ensureRolesExist() {
  const existing = await db.select({ total: count() }).from(roles);
  if (Number(existing[0]?.total ?? 0) === 0) {
    await db
      .insert(roles)
      .values([
        {
          code: 'ADMIN',
          name: 'Administrator',
          description: 'Akses penuh ke seluruh fitur, produk, stok, laporan keuangan, dan pengaturan.',
        },
        {
          code: 'CASHIER',
          name: 'Kasir',
          description: 'Melakukan transaksi ATK, pesanan cetak, pembayaran, cetak struk, dan kelola pelanggan.',
        },
        {
          code: 'PRODUCTION',
          name: 'Operator Produksi',
          description: 'Melihat pesanan cetak, spesifikasi desain, dan memperbarui status produksi.',
        },
      ])
      .onConflictDoNothing();
  }
}

export async function syncFirebaseUser(uid: string, email: string, displayName?: string): Promise<AppUser> {
  await ensureRolesExist();
  const normalizedEmail = email.trim().toLowerCase();

  const byUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (byUid.length > 0) {
    const existing = byUid[0];
    if (!existing.isActive || existing.deletedAt) {
      throw new Error('Akun pengguna dinonaktifkan oleh Administrator.');
    }
    return {
      id: existing.id,
      uid: existing.uid || uid,
      email: existing.email,
      fullName: existing.fullName,
      roleCode: existing.roleCode as RoleCode,
      isActive: existing.isActive,
    };
  }

  const byEmail = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
  if (byEmail.length > 0) {
    const preInvited = byEmail[0];
    if (!preInvited.isActive || preInvited.deletedAt) {
      throw new Error('Akun pengguna dinonaktifkan oleh Administrator.');
    }
    const updated = await db
      .update(users)
      .set({
        uid,
        fullName: preInvited.fullName || displayName || normalizedEmail.split('@')[0],
        updatedAt: new Date(),
      })
      .where(eq(users.id, preInvited.id))
      .returning();
    const u = updated[0];
    return {
      id: u.id,
      uid: u.uid || uid,
      email: u.email,
      fullName: u.fullName,
      roleCode: u.roleCode as RoleCode,
      isActive: u.isActive,
    };
  }

  // First user ever becomes ADMIN automatically
  const totalUsers = await db.select({ total: count() }).from(users);
  const isFirstUser = Number(totalUsers[0]?.total ?? 0) === 0;
  const assignedRole: RoleCode = isFirstUser ? 'ADMIN' : 'CASHIER';

  const inserted = await db
    .insert(users)
    .values({
      uid,
      email: normalizedEmail,
      fullName: displayName || normalizedEmail.split('@')[0],
      roleCode: assignedRole,
      isActive: true,
    })
    .onConflictDoUpdate({
      target: users.email,
      set: { uid, updatedAt: new Date() },
    })
    .returning();

  const created = inserted[0];
  return {
    id: created.id,
    uid: created.uid || uid,
    email: created.email,
    fullName: created.fullName,
    roleCode: created.roleCode as RoleCode,
    isActive: created.isActive,
  };
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Sesi tidak valid. Silakan masuk terlebih dahulu.' });
  }

  const token = authHeader.slice(7).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email) {
      return res.status(401).json({ error: 'Akun Google harus memiliki alamat email aktif.' });
    }
    const appUser = await syncFirebaseUser(decoded.uid, decoded.email, decoded.name);
    req.appUser = appUser;
    next();
  } catch (error: any) {
    const message = error?.message?.includes('dinonaktifkan')
      ? error.message
      : 'Autentikasi gagal atau sesi berakhir. Silakan login ulang.';
    return res.status(401).json({ error: message });
  }
};

export const requireRole = (allowed: RoleCode[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.appUser) {
      return res.status(401).json({ error: 'Autentikasi diperlukan.' });
    }
    if (!allowed.includes(req.appUser.roleCode)) {
      return res.status(403).json({
        error: `Akses ditolak. Fitur ini memerlukan peran: ${allowed.join(' atau ')}.`,
      });
    }
    next();
  };
};
