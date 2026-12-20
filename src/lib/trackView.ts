/** Catat sekali per foto/video per sesi; server juga hanya menghitung satu orang satu kali. */
const sent = new Set<string>();
export function trackView(postId: string) {
  if (sent.has(postId)) return;
  sent.add(postId);
  fetch(`/api/posts/${postId}/view`, { method: 'POST', keepalive: true }).catch(() => sent.delete(postId));
}
