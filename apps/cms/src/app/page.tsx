export default function CmsHomePage() {
  return (
    <main style={{ maxWidth: 640, margin: '4rem auto' }}>
      <p style={{ fontSize: 12, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#8c6244' }}>
        cms-ferry-nurul-wedding.vercel.app
      </p>
      <h1 style={{ fontSize: 32, margin: '0.5rem 0 1rem' }}>Wedding CMS — Ready to Build</h1>
      <p style={{ lineHeight: 1.6, color: '#5c4134' }}>
        Workspace Next.js untuk manajemen tamu, link personal <code>?to=</code>, konten undangan, galeri, dan moderasi
        ucapan RSVP (Supabase). Skema database sudah tersedia di <code>supabase/migrations/0001_initial_schema.sql</code>.
      </p>
    </main>
  );
}
