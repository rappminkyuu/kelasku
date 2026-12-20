import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { LetterComposer } from '@/components/LetterComposer';
import { requireMe } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function TulisSuratPage({ searchParams }: { searchParams: { untuk?: string } }) {
  const me = await requireMe('/apresiasi/tulis');
  if (me.role === 'guest') redirect('/apresiasi');
  const untuk = typeof searchParams.untuk === 'string' && searchParams.untuk !== me.id ? searchParams.untuk : null;
  return (
    <>
      <Header title="Tulis surat" back />
      <LetterComposer meId={me.id} meName={me.name} initialTo={untuk} />
    </>
  );
}
