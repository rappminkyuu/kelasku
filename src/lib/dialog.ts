export type DialogReq =
  | { kind: 'confirm'; message: string; resolve: (ok: boolean) => void }
  | { kind: 'link'; message: string; value: string; resolve: () => void };

export const DIALOG_EVENT = 'app-dialog';

function open(req: DialogReq): boolean {
  if (typeof window === 'undefined') return false;
  const ev = new CustomEvent<DialogReq>(DIALOG_EVENT, { detail: req, cancelable: true });
  return !window.dispatchEvent(ev); // true = ada DialogHost yang menangani
}

/** Pengganti window.confirm dengan tampilan sendiri. Pakai: if (!(await confirmBox('Hapus ini?'))) return; */
export function confirmBox(message: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (!open({ kind: 'confirm', message, resolve })) resolve(typeof window !== 'undefined' ? window.confirm(message) : false);
  });
}

/** Pengganti window.prompt untuk menampilkan link yang bisa disalin manual. */
export function linkBox(message: string, value: string): Promise<void> {
  return new Promise((resolve) => {
    if (!open({ kind: 'link', message, value, resolve })) { window.prompt(message, value); resolve(); }
  });
}