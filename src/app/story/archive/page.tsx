import { redirect } from 'next/navigation';
import { StoryArchive } from '@/components/StoryArchive';
import { requireMe } from '@/lib/auth';
import { getStories } from '@/lib/stories';

export const dynamic = 'force-dynamic';

export default async function ArchivePage() {
  const me = await requireMe('/story/archive');
  if (me.role === 'guest') redirect('/');
  const stories = (await getStories(me.id, me.id, false)).reverse(); // terbaru dulu
  return <StoryArchive stories={stories} me={me} />;
}
