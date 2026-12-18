import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/LoginForm';
import { getMe, safeNext } from '@/lib/auth';

export default async function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  const next = safeNext(searchParams.next);
  if (await getMe()) redirect(next ?? '/');
  return <LoginForm next={next ?? '/'} />;
}
