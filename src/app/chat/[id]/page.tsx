import { notFound, redirect } from 'next/navigation';
import { ChatRoom } from '@/components/ChatRoom';
import { requireMe } from '@/lib/auth';
import { getChat, markRead } from '@/lib/social';

export const dynamic = 'force-dynamic';

export default async function ChatRoomPage({ params }: { params: { id: string } }) {
  const me = await requireMe(`/chat/${params.id}`);
  if (me.role === 'guest') redirect('/');
  const data = await getChat(me.id, params.id);
  if (!data) notFound();
  await markRead(me.id, params.id);
  return <ChatRoom chatId={params.id} initialChat={data.chat} initialMessages={data.messages} initialReactions={data.reactions} meId={me.id} initialPresence={data.presence} />;
}
