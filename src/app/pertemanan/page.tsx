import { Header } from '@/components/Header';
import { SocialGraph } from '@/components/SocialGraph';
import { requireMe } from '@/lib/auth';
import { getSocialGraph } from '@/lib/graph';

export const dynamic = 'force-dynamic';

export default async function PertemananPage() {
  const me = await requireMe('/pertemanan');
  const data = await getSocialGraph();
  return (
    <main>
      <Header title="Jaringan Pertemanan" back />
      <SocialGraph data={data} meId={me.id} />
    </main>
  );
}
