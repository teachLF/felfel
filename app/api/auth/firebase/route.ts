import { NextResponse } from 'next/server';
import { ensureDatabaseTables } from '@/src/db/bootstrap.ts';
import { db } from '@/src/db/index.ts';
import { users } from '@/src/db/schema.ts';
import { adminAuth } from '@/src/lib/firebase-admin.ts';
import { isAllowedAdminEmail } from '@/src/lib/admin-auth.ts';

export async function POST(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return NextResponse.json(
      { error: 'رمز المصادقة مفقود.' },
      { status: 401 }
    );
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  try {
    await ensureDatabaseTables();
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email || '').trim().toLowerCase();
    const isAdmin = isAllowedAdminEmail(email);
    const role = isAdmin ? 'admin' : 'customer';

    const [savedUser] = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        name: decoded.name || null,
        role,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          name: decoded.name || null,
          role,
        },
      })
      .returning();

    return NextResponse.json({
      user: savedUser,
      isAdmin,
    });
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    return NextResponse.json(
      { error: 'فشل التحقق من جلسة Google.' },
      { status: 401 }
    );
  }
}
