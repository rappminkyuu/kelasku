import { GraduationCap } from 'lucide-react';
import { GradAdmin } from '@/components/GradAdmin';
import { GradDates } from '@/components/GradDates';
import { GradMessages } from '@/components/GradMessages';
import { GraduationCountdown } from '@/components/GraduationCountdown';
import { Header } from '@/components/Header';
import { requireMe } from '@/lib/auth';
import { getConfig, listDates, listMessages } from '@/lib/kelulusan';

export const dynamic = 'force-dynamic';

// Hitung mundur menuju kelulusan: tanggal diatur admin; tanggal penting oleh admin; pesan kenangan oleh siswa.
export default async function KelulusanPage() {
  const me = await requireMe('/kelulusan');
  const [config, dates, messages] = await Promise.all([getConfig(), listDates(), listMessages(me)]);
  const isAdmin = me.role === 'admin';

  return (
    <>
      <Header title="Kelulusan" back />
      {config ? (
        <GraduationCountdown title={config.title} gradAt={config.gradAt} />
      ) : (
        <div className="flex flex-col items-center border-b border-white/10 px-6 py-14 text-center text-white/55">
          <GraduationCap size={34} className="mb-3" />
          <p className="font-bold text-white/80">Tanggal kelulusan belum diatur</p>
          <p className="mt-1 text-sm">{isAdmin ? 'Atur tanggalnya lewat panel di bawah.' : 'Admin belum menetapkan tanggalnya.'}</p>
        </div>
      )}
      {isAdmin && <GradAdmin config={config} />}
      <GradDates dates={dates} isAdmin={isAdmin} now={Date.now()} />
      <GradMessages me={me} messages={messages} />
    </>
  );
}
