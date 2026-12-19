import Link from 'next/link';
import { profile } from '@/lib/profile';

export const metadata = {
  title: 'Page not found · ' + profile.name,
  description: 'Return to Sanskar Sharma’s portfolio or browse the project gallery.',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="frame missing">
      <p className="eyebrow">{profile.name} · 404</p>
      <h1>Page not found.</h1>
      <p>The page may have moved, or the link may be incomplete.</p>
      <div>
        <Link className="pill primary" href="/">
          Back home
        </Link>
        <Link className="pill secondary" href="/#work">
          See my work
        </Link>
      </div>
    </main>
  );
}
