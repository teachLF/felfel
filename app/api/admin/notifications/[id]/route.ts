import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/src/lib/admin-auth.ts';
import {
  markNotificationAsRead,
  updateNotificationMessage,
} from '@/src/lib/mailer.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await verifyAdminRequest(request);
  if (!admin) {
    return NextResponse.json(
      { error: 'غير مصرح بتحديث التنبيه.' },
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
    let body: Record<string, unknown> = {};
    try {
      const text = await request.text();
      if (text.trim()) {
        body = JSON.parse(text) as Record<string, unknown>;
      }
    } catch {
      return NextResponse.json(
        { error: 'صيغة البيانات المرسلة غير صالحة.' },
        { status: 400 }
      );
    }

    const hasMessageEdits =
      body.recipientEmail !== undefined ||
      body.subject !== undefined ||
      body.bodyText !== undefined;

    if (hasMessageEdits) {
      const recipientEmail =
        typeof body.recipientEmail === 'string'
          ? body.recipientEmail.trim()
          : undefined;
      const subject =
        typeof body.subject === 'string' ? body.subject.trim() : undefined;
      const bodyText =
        typeof body.bodyText === 'string' ? body.bodyText.trim() : undefined;

      if (recipientEmail !== undefined && !EMAIL_REGEX.test(recipientEmail)) {
        return NextResponse.json(
          { error: 'صيغة البريد الإلكتروني المستقبل غير صحيحة.' },
          { status: 400 }
        );
      }

      if (subject !== undefined && (!subject || subject.length > 300)) {
        return NextResponse.json(
          { error: 'عنوان الرسالة يجب أن يكون بين 1 و300 حرف.' },
          { status: 400 }
        );
      }

      if (bodyText !== undefined && (!bodyText || bodyText.length > 5000)) {
        return NextResponse.json(
          { error: 'نص الرسالة يجب أن يكون بين 1 و5000 حرف.' },
          { status: 400 }
        );
      }

      const updated = await updateNotificationMessage(notificationId, {
        recipientEmail,
        subject,
        bodyText,
      });

      if (!updated) {
        return NextResponse.json(
          { error: 'سجل التنبيه غير موجود.' },
          { status: 404 }
        );
      }

      return NextResponse.json({ notification: updated });
    }

    const updated = await markNotificationAsRead(notificationId);
    if (!updated) {
      return NextResponse.json(
        { error: 'سجل التنبيه غير موجود.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ notification: updated });
  } catch (error) {
    console.error('Failed to update notification:', error);
    return NextResponse.json(
      { error: 'تعذر تحديث التنبيه.' },
      { status: 500 }
    );
  }
}
