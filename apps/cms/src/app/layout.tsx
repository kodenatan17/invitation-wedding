import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'CMS — Ferry & Nurul Wedding',
  description: 'Dashboard CMS untuk mengelola data undangan, tamu, dan ucapan RSVP.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0, padding: '2rem', background: '#faf6f1', color: '#2f1e17' }}>
        {children}
      </body>
    </html>
  );
}
