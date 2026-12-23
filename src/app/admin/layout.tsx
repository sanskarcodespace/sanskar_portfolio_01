import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { localHost } from '@/lib/portfolio-admin/server';
import '@/components/journal/journal.css';
import './admin.css';
import './workspace.css';

export const metadata: Metadata = {
  title: 'Sanskar Sharma — Portfolio Admin',
  robots: { index: false, follow: false },
};
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!localHost((await headers()).get('host'))) notFound();
  return children;
}
