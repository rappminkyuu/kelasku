import { WrappedStory } from '@/components/WrappedStory';
import { requireMe } from '@/lib/auth';
import { currentYear, getWrapped } from '@/lib/wrapped';

export const dynamic = 'force-dynamic';

export default async function WrappedPage({ searchParams }: { searchParams: { tahun?: string } }) {
  await requireMe('/wrapped');
  const y = Number(searchParams.tahun);
  const year = Number.isInteger(y) && y >= 2020 && y <= currentYear() ? y : currentYear();
  const data = await getWrapped(year);
  return <WrappedStory data={data} />;
}
