import type { Metadata } from 'next';
import { Cairo, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-cairo',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'نواف سلكت | متجر إلكتروني ولوحة تحكم',
  description:
    'متجر إلكتروني متكامل لإدارة الطلبات والمخزون مع رمز تتبع فريد لكل عملية شراء وتنبيهات بريدية فورية ولوحة تحكم تحليلية.',
  openGraph: {
    title: 'نواف سلكت | متجر إلكتروني ولوحة تحكم',
    description:
      'متجر إلكتروني متكامل لإدارة الطلبات والمخزون مع رمز تتبع فريد لكل عملية شراء وتنبيهات بريدية فورية ولوحة تحكم تحليلية.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'نواف سلكت | متجر إلكتروني ولوحة تحكم',
    description:
      'متجر إلكتروني متكامل لإدارة الطلبات والمخزون مع رمز تتبع فريد لكل عملية شراء وتنبيهات بريدية فورية ولوحة تحكم تحليلية.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${cairo.variable} ${jetbrainsMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="font-[family-name:var(--font-cairo)] bg-[#fafaf9] text-[#141413] selection:bg-[#9a3412]/15 selection:text-[#9a3412]"
      >
        {children}
      </body>
    </html>
  );
}
