import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { SaranForm } from '@/components/SaranForm';
import { SaranInbox, type SaranItem } from '@/components/SaranInbox';
import { requireMe } from '@/lib/auth';
import { sql } from '@/lib/db';
import { ensureExtras } from '@/lib/extras';

export const dynamic = 'force-dynamic';

export default async function SaranPage() {
  const me = await requireMe('/saran');
  if (me.role === 'guest') redirect('/');
  await ensureExtras();
  const items = me.role === 'admin' ? await sql<SaranItem[]>`select id, text, created_at from saran order by created_at desc limit 200` : [];
  return (
    <>
      <Header title="Kotak Saran" back />
      <SaranForm />
      {me.role === 'admin' && (
        <>
          <h2 className="px-4 pt-4 text-base font-extrabold">Saran masuk ({items.length})</h2>
          <SaranInbox items={[...items]} />
        </>
      )}
    </>
  );
}
