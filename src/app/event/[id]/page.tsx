import { notFound } from 'next/navigation';
import { EventGallery } from '@/components/EventGallery';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { sql } from '@/lib/db';
import { ensureEvents } from '@/lib/event-db';
import { eventStatus, findEvent, isEventOpen } from '@/lib/events';

export const dynamic = 'force-dynamic';

export default async function EventPage({ params }: { params: { id: string } }) {
  const event = findEvent(params.id);
  if (!event) notFound();
  const me = await requireMe(`/event/${event.id}`);
  await ensureEvents();
  const posts = await sql`select p.id, p.user_id, p.caption, p.media, u.name from event_posts p
    join users u on u.id = p.user_id where p.event_id = ${event.id} order by p.created_at desc limit 300`;
  const [claim] = await sql`select 1 from event_claims where event_id = ${event.id} and user_id = ${me.id}`;
  return (
    <main className="pb-28">
      <Header title={event.title} back />
      <EventGallery
        event={event}
        open={isEventOpen(event)}
        status={eventStatus(event)}
        meId={me.id}
        role={me.role}
        claimed={!!claim}
        posts={posts.map((p) => ({ id: p.id, userId: p.userId, caption: p.caption, media: p.media, name: p.name }))}
      />
    </main>
  );
}
