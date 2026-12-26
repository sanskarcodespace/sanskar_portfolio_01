import { redirect } from 'next/navigation';
import { owner, configured, hosted } from '@/lib/portfolio-admin/server';
import { Login } from '../Login';
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ recover?: string; setup?: string; code?: string; reset?: string }>;
}) {
  const params = await searchParams;
  const mode = params.recover === '1' ? 'recover' : params.setup === '1' ? 'setup' : 'login';
  if (mode === 'login' && (await owner())) redirect('/admin');
  return (
    <Login
      hosted={hosted}
      reset={hosted && mode === 'recover' ? params.reset : undefined}
      initial={mode}
      code={params.code === '1'}
      enabled={configured()}
    />
  );
}
