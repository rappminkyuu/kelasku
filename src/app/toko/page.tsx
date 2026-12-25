import { redirect } from 'next/navigation';
import { Header } from '@/components/Header';
import { Shop } from '@/components/Shop';
import { requireMe } from '@/lib/auth';
import { coinBalance, ownedItems } from '@/lib/coin-db';
import { inventory } from '@/lib/event-db';

export default async function TokoPage() {
  const me = await requireMe('/toko');
  if (me.role === 'guest') redirect('/');
  const [balance, owned, { frame, cover }] = await Promise.all([coinBalance(me.id), ownedItems(me.id), inventory(me.id)]);
  return (
    <>
      <Header title="Toko Border" back />
      <Shop me={me} balance={balance} owned={owned} equipped={{ frame, cover }} />
    </>
  );
}
