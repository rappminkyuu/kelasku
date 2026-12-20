import { bad, needUser, ok } from '@/lib/api';
import { listActivities, markActivitiesRead } from '@/lib/activity';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  const raw = Number(new URL(req.url).searchParams.get('limit') ?? 50);
  const limit = Number.isFinite(raw) ? Math.min(Math.max(1, Math.round(raw)), 100) : 50;
  return ok(await listActivities(me.id, limit));
}

export async function POST() {
  const me = await needUser();
  if (!me) return bad('Belum login', 401);
  await markActivitiesRead(me.id);
  return ok();
}
