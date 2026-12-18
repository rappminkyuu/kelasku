import { NextResponse } from 'next/server';
import { listUsers } from '@/lib/queries';

export const dynamic = 'force-dynamic';

// Daftar nama untuk layar login (tanpa PIN, tanpa data sensitif).
export async function GET() {
  const users = await listUsers();
  return NextResponse.json(users.map(({ id, name, role, avatar }) => ({ id, name, role, avatar })));
}
