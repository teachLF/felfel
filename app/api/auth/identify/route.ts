import { NextResponse } from 'next/server';
import { isNawafAdminIdentity, signAdminToken } from '@/src/lib/admin-auth.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: unknown;
      email?: unknown;
    };

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';

    if (!name || name.length > 100) {
      return NextResponse.json(
        { error: 'يرجى إدخال الاسم بشكل صحيح.' },
        { status: 400 }
      );
    }

    if (!email || email.length > 160 || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { error: 'يرجى إدخال بريد إلكتروني صحيح.' },
        { status: 400 }
      );
    }

    if (isNawafAdminIdentity(name, email)) {
      const token = signAdminToken('nawaf', 's3904844@mkhb.moe.gov.sa');
      return NextResponse.json({
        isAdmin: true,
        token,
        admin: {
          name: 'nawaf',
          email: 's3904844@mkhb.moe.gov.sa',
        },
      });
    }

    return NextResponse.json({
      isAdmin: false,
      customer: {
        name,
        email: email.toLowerCase(),
      },
    });
  } catch (error) {
    console.error('Failed to verify identity:', error);
    return NextResponse.json(
      { error: 'تعذر التحقق من البيانات المدخلة.' },
      { status: 500 }
    );
  }
}
