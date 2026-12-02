import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/src/lib/admin-auth.ts';
import { sendWhatsappTestMessage } from '@/src/lib/whatsapp.ts';

export async function POST(request: Request) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json(
      { error: 'غير مصرح بإرسال رسالة واتساب تجريبية.' },
      { status: 401 }
    );
  }

  try {
    let phone: string | undefined;
    try {
      const body = (await request.json()) as { phone?: unknown };
      if (typeof body.phone === 'string' && body.phone.trim()) {
        phone = body.phone.trim();
      }
    } catch {
      // Allow empty POST body to fall back to saved adminWhatsappNumber
    }

    const result = await sendWhatsappTestMessage(phone);
    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'تعذر إرسال الرسالة التجريبية عبر Whapi.cloud.';
    const status = message.includes('غير صالح') ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
