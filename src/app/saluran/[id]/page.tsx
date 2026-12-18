import { notFound } from 'next/navigation';
import { ChannelPreview } from '@/components/ChannelPreview';
import { ChannelRoom } from '@/components/ChannelRoom';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { getChannel, getMessages } from '@/lib/channels';

export const dynamic = 'force-dynamic';

export default async function ChannelPage({ params }: { params: { id: string } }) {
  const me = await requireMe(`/saluran/${params.id}`);
  const channel = await getChannel(me.id, params.id);
  if (!channel) notFound();

  const messages = me.role === 'guest' || !channel.role ? null : await getMessages(me.id, params.id);
  if (!messages) {
    return (
      <>
        <Header title="Saluran" back />
        <ChannelPreview channel={channel} canFollow={me.role !== 'guest'} />
      </>
    );
  }
  return <ChannelRoom channelId={params.id} initialChannel={channel} initialMessages={messages} appAdmin={me.role === 'admin'} />;
}
