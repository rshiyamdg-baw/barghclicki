import type { Metadata } from 'next';
import '../globals.css';
import './client.css';

export const metadata: Metadata = {
  title: 'برق کلیک — پروژهٔ من | Client access',
  robots: { index: false, follow: false },
  icons: { icon: '/icon.svg' },
};
export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
