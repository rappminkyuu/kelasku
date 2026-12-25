import type { Metadata, Viewport } from 'next';
import { BirthdayPoster } from '@/components/BirthdayPoster';
import { BottomNav } from '@/components/BottomNav';
import { getMe } from '@/lib/auth';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/bebas-neue';
import { ImageCache } from '@/components/ImageCache';
import { DialogHost } from '@/components/DialogHost';
import { NoImageMenu } from '@/components/NoImageMenu';
import { NativeGalleryBridge } from '@/components/NativeGalleryBridge';
import { PresencePing } from '@/components/PresencePing';
import { PushRegistrar } from '@/components/PushRegistrar';
import { ReplyDialog } from '@/components/ReplyDialog';
import { FrameProvider } from '@/components/Frames';
import { allFrames } from '@/lib/event-db';
import './globals.css';

export const metadata: Metadata = {
  title: 'KelasKu',
  description: 'Timeline kelas: kabar, foto, dan video teman sekelas.',
  icons: { icon: [{ url: '/logo.png', type: 'image/png' }], shortcut: '/logo.png', apple: '/logo.png' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#000000' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  const frames = me ? await allFrames().catch(() => ({})) : {};
  return (
    <html lang="id">
      <body>
        <FrameProvider frames={frames}>
        <div className={`mx-auto min-h-dvh max-w-xl border-x border-white/10 ${me ? 'pb-32' : ''}`}>{children}</div>
        {me && <BottomNav me={me} />}
        {me && <ReplyDialog me={me} />}
        {me && <BirthdayPoster canPost={me.role !== 'guest'} />}
        {me && me.role !== 'guest' && <PushRegistrar />}
        {me && me.role !== 'guest' && <PresencePing />}
        <NativeGalleryBridge />
        <DialogHost />
        <NoImageMenu />
        <ImageCache />
        </FrameProvider>
      </body>
    </html>
  );
}