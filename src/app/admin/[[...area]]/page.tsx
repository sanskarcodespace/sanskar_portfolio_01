import { redirect, notFound } from 'next/navigation';
import { owner } from '@/lib/portfolio-admin/server';
import { loadPortfolioAdmin } from '@/lib/portfolio-admin/data';
import { management, type Screen } from '@/lib/portfolio-admin/types';
import { PortfolioAdmin } from '../PortfolioAdmin';

export default async function AdminPage({ params }: { params: Promise<{ area?: string[] }> }) {
  const { area = [] } = await params;
  const screen = area[0] ?? 'dashboard';
  if (
    area.length > 1 ||
    ![
      'dashboard',
      'analytics',
      'seo',
      'automation',
      'articles',
      'drafts',
      'categories',
      'media',
      'settings',
      ...management,
    ].includes(screen)
  )
    notFound();
  const account = await owner();
  if (!account) redirect('/admin/login');
  const data = await loadPortfolioAdmin(account.db).catch(() => null);
  if (!data)
    return (
      <main className="portfolio-admin s-login">
        <div className="s-box">
          <h1>Journal unavailable</h1>
          <p>Check the local database connection.</p>
          <a href="/admin">Try again</a>
        </div>
      </main>
    );
  return <PortfolioAdmin data={data} screen={screen as Screen} expires={account.expires} />;
}
