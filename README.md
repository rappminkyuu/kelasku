# KelasKu

Timeline kelas ala Twitter: Next.js 14 (App Router), TypeScript, Tailwind. Tema glass hitam putih, navbar bawah seperti HP.

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:3000
```

Pertama kali jalan (setelah database dan R2 diatur, lihat bagian Data), dibuat satu akun admin:

- Admin, PIN `123456` (ganti segera lewat Profil, tab Ubah PIN)

## Alur

- Login: pilih Siswa, Admin, atau Tamu. Siswa dan admin memakai PIN 4–8 angka.
- Admin membuat akun siswa dan PIN awalnya di tab Admin. Siswa lalu mengganti PIN sendiri di Profil.
- Lupa PIN: admin tinggal reset PIN dari tab Admin.
- Tamu hanya bisa melihat, suka, dan komentar. Nama komentarnya selalu Someone.
- Siswa dan admin bisa posting teks, foto, video (file asli, maks 5 GB), dan polling (2–4 pilihan, 1 jam sampai 7 hari, satu suara per orang).

## Fitur sosial

- **Follow**: tombol Ikuti di profil teman dan di tab Teman. Saling follow tampil sebagai "Teman". Beranda punya tab Mengikuti.
- **Jaringan Pertemanan**: pintasan Jaringan di Beranda (`/pertemanan`) menampilkan siapa mengikuti siapa sebagai jaringan interaktif. Geser, cubit untuk memperbesar, seret foto, cari nama, saring Teman saja, dan ketuk foto untuk melihat jumlah teman serta jalur terpendek ke kamu.
- **Profil ala TikTok**: Mengikuti, Pengikut, dan total Suka (dari semua postingan dan balasan). Tap angka Mengikuti/Pengikut untuk melihat daftarnya.
- **Salin link profil**: tombol Salin link membagikan `/u/<id>`. Orang yang belum login diarahkan ke halaman masuk lalu dibawa balik ke profil itu.
- **Foto profil**: tap foto di profil untuk melihatnya membesar ke tengah layar (animasi).
- **Film RPL 1**: tab Film di navbar. Semua siswa dan admin bisa menambah poster (judul, foto poster, deskripsi opsional; judul tampil dengan font film Bebas Neue). Tap Jadikan favorit untuk memposting ulang film ke tab Film favorit di profilmu. Semua orang, termasuk tamu, bisa berkomentar. Pemilik film atau admin bisa menghapusnya.
- **Saluran** (seperti saluran WhatsApp): tab Saluran di halaman Pesan. Siapa pun (bukan tamu) bisa membuat saluran dan otomatis jadi admin. Admin saluran bisa mengirim teks, foto, dan video, mengundang pengikut, mengundang admin lain (jumlah admin dan pengikut tanpa batas), mengubah nama/deskripsi/foto saluran, dan menghapus pesan atau saluran. Pesan saluran tampil di tengah layar. Pengikut hanya membaca. Saluran bisa dibagikan lewat tautan `/saluran/<id>`; yang belum mengikuti melihat pratinjau dan tombol Ikuti. **Pesan anonim**: pengirim tidak ditampilkan dan tidak disimpan di database. Daftar admin hanya terlihat oleh admin saluran.
- **Story** (seperti status WhatsApp): deretan lingkaran di atas Beranda. Tap Ceritamu atau tombol + untuk membuat story dari foto atau video (di APK langsung dari galeri HP), lengkap dengan keterangan opsional. Story tampil 24 jam. Tap kanan = berikutnya, tap kiri = sebelumnya, tahan = jeda, dan otomatis lanjut ke story teman berikutnya. Teman bisa menyukai story (ikon hati); hanya pemilik yang melihat siapa yang melihat dan menyukai. Setelah 24 jam story hilang dari beranda tapi tetap ada di **Arsip story** (tombol Arsip di baris story), dan bisa dihapus dari arsip. Tamu hanya bisa melihat.
- **Stiker** (seperti WhatsApp): di ruang chat, tap ikon stiker di samping tombol foto. Tap **Dari galeri**, pilih foto, pilih Utuh atau Penuh, lalu Simpan. Fotonya diubah jadi stiker 512×512 (WebP transparan) dan masuk ke koleksi **Stikerku**. Tap stiker untuk mengirim; stiker tampil tanpa gelembung. Tap stiker teman lalu **Simpan ke stikerku** untuk menambah ke koleksimu. **Kelola** untuk menghapus stiker. Berlaku di chat pribadi dan grup (belum di saluran).
- **Pesan**: tab Pesan di navbar. Chat pribadi (lewat tombol Pesan di profil atau tombol + di daftar pesan) dan grup. Di grup, siapa pun bisa menambah teman atau keluar; pembuat grup bisa mengganti nama, mengganti foto grup, dan mengeluarkan anggota. Anggota baru hanya melihat pesan sejak ia ditambahkan. **Pesan suara**: di chat pribadi dan grup, saat kolom ketik kosong tombol kirim berubah jadi mikrofon. Ketuk untuk mulai merekam (tanpa batas durasi; bisa dijeda, dibatalkan lewat tong sampah, atau dikirim), lalu ketuk kirim. Pesan suara punya gelombang, bisa diketuk untuk melompat, dan kecepatannya bisa 1x/1,5x/2x. File diunggah asli langsung ke R2 (WebM/Opus di Android dan Chrome, M4A di iPhone), sekitar 30 MB per jam. Di APK, izin mikrofon ditambahkan otomatis oleh workflow dan diminta saat pertama merekam. Jalankan ulang `supabase/schema.sql` (kolom `media_dur`, `media_wave`, dan tipe media `audio`).

**Instant** (foto sekali lihat seperti Instagram Instants): baris Instant di Beranda. Tombol kamera untuk menjepret (persegi berbingkai lengkung, tanpa galeri dan tanpa edit, keterangan diisi sebelum jepret), langsung terkirim ke semua siswa dan admin. Foto masuk tampil menumpuk, geser untuk lanjut, masing-masing hanya bisa dibuka sekali dan hilang setelah 24 jam. Penerima bisa bereaksi dan berkomentar; reaksinya beterbangan di layar pemilik. Pemilik menyimpan semua fotonya di **Instant-ku** (`/instant/arsip`) dan bisa mengunduh atau menghapusnya. Dari Instant-ku bisa **Buat rekap** (kolase sampai 9 foto) ke story. Di APK baru, screenshot dan rekam layar diblokir saat foto dibuka; di browser tidak bisa diblokir. Set `INSTANT_WAJIB_APK = true` di `src/lib/instantShared.ts` kalau instant hanya boleh dibuka di APK.

**Balas & reaksi**: di chat pribadi dan grup, geser pesan ke kanan untuk membalas (atau tahan lama lalu pilih Balas; di komputer klik kanan atau tombol di samping pesan). Pesan yang dibalas tampil sebagai kutipan, ketuk kutipan untuk melompat ke pesan aslinya. Tahan lama pada pesan juga membuka reaksi emoji (6 cepat + daftar lain) dan Salin. Satu orang satu reaksi per pesan; ketuk emoji yang sama untuk melepasnya. Pemilik pesan dapat notifikasi saat ada reaksi. Jalankan ulang `supabase/schema.sql` (kolom `reply_to` dan tabel `message_reactions`). Pesan diperbarui lewat polling tiap 2,5 detik dan badge belum-dibaca muncul di navbar. Tamu tidak bisa follow atau chat.

- **Event Live** (`/live`, pintasan Live di Beranda): admin memulai dan mengakhiri siaran acara; siswa dan admin mengirim teks, foto, atau video selama acara berlangsung; tamu hanya melihat. Feed diperbarui tiap 4 detik dan acara lama tetap bisa dibuka. Tabel dibuat otomatis. **Live kamera** (tombol Mulai live kamera dan Tonton live, dengan komentar) memakai LiveKit: isi `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` di Vercel. Video live tidak direkam.

## Werewolf (`/werewolf`)

Game Werewolf di dalam KelasKu (pintasan Werewolf di Beranda). Siswa dan admin saja, 6-15 pemain, 31 role. Chat game terpisah dari Pesan sehari-hari (chat Desa, Serigala, Hipnotis, Pasangan, Arwah, dan pesan pribadi dari game). Room publik atau privat, undang lewat kode atau link `/werewolf/<KODE>`, ada peringkat, riwayat, dan replay. Host bisa memasang lagu room dari daftar lagu admin.

Memakai database Supabase yang sama; tabel `ww_*` dibuat otomatis saat pertama dibuka. Tidak perlu server atau deploy terpisah: waktu fase dimajukan saat pemain memuat data (tiap 1,5 detik), jadi kalau semua pemain menutup web, game berhenti sementara dan dibubarkan setelah 3 menit.

## Data dan penyimpanan

- **Database**: Supabase (Postgres). Jalankan `supabase/schema.sql` di SQL Editor (aman dijalankan ulang untuk menambah tabel/kolom baru; update ini menambah kolom `avatar` di tabel `chats` dan `channels`, jadi wajib dijalankan ulang; tabel/kolom story dan stiker juga ditambah lewat file ini), lalu isi `DATABASE_URL` dengan connection string **Transaction pooler** (port 6543).
- **Foto/video**: Cloudflare R2. File asli diunggah langsung dari browser ke R2 (tidak lewat Vercel), batas teknis 5 GB per file. Foto profil lewat server, maks 4 MB.
- Salin `.env.example` menjadi `.env.local` dan isi semua nilainya (juga di Vercel).
- CORS bucket R2 (ganti domainnya):

```json
[{"AllowedOrigins":["https://domainmu.vercel.app","http://localhost:3000"],"AllowedMethods":["PUT","GET","HEAD"],"AllowedHeaders":["*"],"MaxAgeSeconds":3600}]
```

Data lama di `data/` tidak ikut pindah. Login pertama: akun Admin dengan PIN `123456` dibuat otomatis.

## Notifikasi push (APK)

Pesan chat/grup, balasan, suka (postingan, balasan, story), dan pengikut baru masuk ke HP lewat Firebase Cloud Messaging, termasuk saat APK ditutup. Siswa dan admin saja (tamu tidak).

Pengaturan sekali saja:

1. [Firebase Console](https://console.firebase.google.com) → buat proyek → **Add app → Android** dengan package name `app.kelasku` → unduh `google-services.json`.
2. GitHub: Settings → Secrets and variables → Actions → **Secrets** → `GOOGLE_SERVICES_JSON` = seluruh isi file `google-services.json`.
3. Firebase: Project settings → Service accounts → **Generate new private key**. Isi file JSON itu jadi `FIREBASE_SERVICE_ACCOUNT` di Vercel (dan `.env.local`), satu baris.
4. Jalankan ulang `supabase/schema.sql` (menambah tabel `push_tokens`), deploy ulang web, lalu **Build APK** lagi dan pasang. Saat pertama dibuka, izinkan notifikasi.

Ketuk notifikasi membuka chat, postingan, story, atau profil terkait. Logout melepas HP itu dari akun. Kalau `FIREBASE_SERVICE_ACCOUNT` kosong, push mati dan aplikasi tetap berjalan normal.

## Produksi

```bash
npm run build && npm start
```

Set `SESSION_SECRET` (string acak panjang) di environment. Kalau lewat HTTPS, set juga `COOKIE_SECURE=1`.

## APK Android (galeri bawaan)

Folder `mobile/` membungkus web KelasKu jadi APK (Capacitor). Di APK, tombol pilih foto langsung membuka galeri HP, tanpa pengelola file. Foto dan video sama-sama dipilih dari galeri HP (plugin Camera dan File Picker). Kalau galeri gagal dibaca, aplikasi otomatis memakai pemilih file biasa.

1. Di GitHub: Settings → Secrets and variables → Actions → Variables → tambah `APP_URL` = alamat Vercel-mu (mis. `https://kelasku.vercel.app`).
2. Tab Actions → **Build APK** → Run workflow.
3. Setelah selesai, unduh artifact `kelasku-apk` (berisi `app-debug.apk`), lalu pasang di HP.

Web harus sudah di-deploy dengan versi terbaru ini; APK hanya membuka web tersebut, jadi update web otomatis ikut tanpa bangun APK ulang.
