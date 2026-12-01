import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/src/lib/admin-auth.ts';
import { resendNotificationViaResend } from '@/src/lib/mailer.ts';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json(
      { error: 'غير مصرح بإعادة إرسال التنبيه.' },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const notificationId = Number(id);
  if (!Number.isInteger(notificationId) || notificationId <= 0) {
    return NextResponse.json(
      { error: 'معرف التنبيه غير صالح.' },
      { status: 400 }
    );
  }

  try {
    const updated = await resendNotificationViaResend(notificationId);
    if (!updated) {
      return NextResponse.json(
        { error: 'سجل التنبيه غير موجود.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ notification: updated });
  } catch (error) {
    console.error('Failed to resend via Resend:', error);
    return NextResponse.json(
      { error: 'تعذر إرسال التنبيه عبر Resend.' },
      { status: 500 }
    );
  }
}
