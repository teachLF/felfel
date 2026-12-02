import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/src/lib/admin-auth.ts';
import { resendWhatsappNotification } from '@/src/lib/whatsapp.ts';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json(
      { error: 'غير مصرح بإعادة إرسال إشعار واتساب.' },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const notificationId = Number(id);
  if (!Number.isInteger(notificationId) || notificationId <= 0) {
    return NextResponse.json(
      { error: 'معرف الإشعار غير صالح.' },
      { status: 400 }
    );
  }

  try {
    const updated = await resendWhatsappNotification(notificationId);
    if (!updated) {
      return NextResponse.json(
        { error: 'سجل إشعار واتساب غير موجود.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ notification: updated });
  } catch (error) {
    console.error('Failed to resend WhatsApp notification:', error);
    return NextResponse.json(
      { error: 'تعذر إعادة إرسال رسالة واتساب.' },
      { status: 500 }
    );
  }
}
