# Rencana WhatsApp Service (Baileys)

## Tujuan

Menambahkan layanan WhatsApp multi-akun per workspace dengan Baileys, dimulai dari
pasangan QR, menerima dan mengirim pesan teks 1:1, lalu menjaga status koneksi dan
pesan tetap konsisten dengan kotak masuk yang sudah ada.

**Fokus awal:** koneksi yang aman dan persisten, kemudian alur pesan dasar. Media,
grup, sinkronisasi riwayat, dan fitur WhatsApp lanjutan belum masuk MVP.

## Temuan proyek

- `@whiskeysockets/baileys` sudah tercantum di `package.json` sebagai `^7.2.4`;
  versi yang terpasang dan terkunci di `bun.lock` adalah **7.2.4**. Proyek
  menggunakan ESM dan Bun; versi Bun lokal saat analisis **1.4.4**.
- Tabel `channels` sudah memiliki `workspace_id`, `provider`, `identifier`,
  `is_connected`, dan `config`. Aksi tambah kanal saat ini menandai kanal
  langsung terhubung, sehingga nilai ini belum mewakili koneksi WhatsApp nyata.
- `messages.external_message_id` sudah dilindungi unique index per workspace
  ketika nilainya tidak null. Inbound saat ini memeriksa duplikat sebelum insert,
  tetapi pemeriksaan tersebut sendiri belum tahan terhadap dua event serentak.
- `processInboundCustomerMessage()` sudah menangani pencarian kontak, pembuatan
  percakapan, assignment, auto-reply jam kerja, serta notifikasi. Trigger DB
  memperbarui preview, waktu pesan terakhir, dan unread count.
- `POST /api/webhooks/incoming` adalah integrasi inbound untuk provider eksternal,
  bukan koneksi WhatsApp. Aksi `sendMessage` saat ini hanya menyimpan pesan agent;
  belum mengirimkannya ke provider.
- Halaman Kotak Masuk dan Percakapan mendengarkan perubahan `messages` dan
  `conversations` melalui Supabase Realtime.

## Keputusan arsitektur awal

1. **Pisahkan worker WhatsApp dari request SvelteKit.** Jalankan satu proses Bun
   worker jangka panjang yang memiliki socket Baileys; SvelteKit tetap menangani
   login, otorisasi, halaman pengaturan, dan API internal. Jangan membuka socket di
   hook server atau di handler request: socket harus tetap hidup, tetapi tidak
   boleh ikut tergandakan oleh HMR, restart web, atau beberapa replica.
2. **Satu pemilik socket untuk setiap kanal/nomor.** Worker mengambil lease/lock
   per `channel_id` sebelum memuat sesi dan membuka socket. Lease harus diperbarui
   berkala dan dilepas saat shutdown. Jika belum ada kebutuhan scale-out, MVP bisa
   dijalankan dengan satu worker, tetapi kepemilikan kanal tetap dibuat eksplisit.
3. **Gunakan Supabase sebagai sumber data, bukan sebagai pemilik socket.**
   Gunakan tabel status/kontrol untuk mengarahkan operasi ke worker. Jangan
   menganggap Supabase Realtime sebagai durable queue; command yang perlu dijamin
   harus dapat diambil ulang oleh worker setelah restart.
4. **Jangan simpan kredensial Baileys di `channels.config` atau skema publik.**
   Kredensial dan Signal keys dapat memberi kemampuan mengirim pesan sebagai
   nomor tersebut. Sediakan penyimpanan sesi khusus yang hanya dapat diakses
   backend/worker, enkripsi sebelum disimpan, dan simpan kunci enkripsi di secret
   manager/environment worker—bukan di database.
5. **Status koneksi berbeda dari status aktif kanal.** Tambahkan status koneksi
   nyata (misalnya `disconnected`, `qr_pending`, `connecting`, `connected`,
   `reconnecting`, `logged_out`, `error`) dan pisahkan dari flag kanal diaktifkan.
   Jangan mengembalikan arti “terhubung” palsu hanya karena kanal baru dibuat.
6. **Gunakan jalur inbound yang ada.** Normalisasi pesan WhatsApp ke
   `IncomingCustomerMessage`, kemudian panggil `processInboundCustomerMessage()`.
   Simpan ID eksternal dengan namespace kanal agar deduplikasi tidak bertabrakan
   antar nomor.
7. **Pairing dimulai secara manual.** Membuat channel hanya menyimpan nama dan
   pengaturan opsional; worker/socket tidak dimulai sampai admin memilih
   **Generate QR**. Identitas akun WhatsApp diisi dari sesi setelah pairing,
   bukan diwajibkan saat membuat channel. Team tujuan boleh kosong.
8. **Pisahkan live traffic dari backfill.** Pesan baru harus diproses dengan
   prioritas di atas impor kontak/riwayat. Backfill dapat dijeda dan dilanjutkan,
   harus idempoten, dan tidak memicu notifikasi atau auto-reply pesan baru.

## Tahapan implementasi

### Tahap 0 — Pagar teknis dan keputusan operasional

- Kunci versi Baileys yang benar-benar diuji; verifikasi import ESM, koneksi
  WebSocket, penggunaan storage, shutdown, serta reconnect di Bun 1.4.4 dan
  container/deployment target.
- Tentukan satu nomor uji, server worker persisten, secret manager, dan siapa yang
  menerima alert ketika sesi logout atau koneksi berulang kali gagal.
- Perlakukan Baileys sebagai integrasi WhatsApp Web tidak resmi: perubahan
  protokol dapat memutus layanan dan akun dapat dibatasi. Untuk layanan bisnis
  yang memerlukan dukungan/SLA resmi, evaluasi WhatsApp Business Platform resmi
  sebelum produksi. Lanjutkan MVP Baileys hanya dengan nomor uji dan traffic
  terbatas yang diizinkan.

**Kriteria selesai:** worker dapat dijalankan di lingkungan target dengan Bun
tanpa menyentuh state sesi dari proses kedua.

### Tahap 1 — Worker, kepemilikan koneksi, dan sesi persisten (**prioritas pertama**)

- Buat modul domain/adapter `whatsapp` yang merangkum pembuatan socket, state,
  lifecycle, serta kontrak antara aplikasi dan worker. Jangan menyebarkan tipe
  Baileys ke UI atau aksi percakapan.
- Tambahkan migrasi untuk memisahkan `is_enabled` dari status koneksi kanal,
  menyimpan `connection_status`, waktu koneksi terakhir, dan kode error yang aman
  ditampilkan.
- Buat penyimpanan auth Baileys terpisah dari tabel publik. Implementasi custom
  Signal key store harus menulis perubahan `set` secara transaksional sebelum
  resolve, mempertahankan tipe biner melalui `BufferJSON`, mendukung semua key
  type Baileys 7 (termasuk `message-secret`), dan menerapkan `listIds`.
  Bungkus dengan cache Baileys bila sesuai. Jangan gunakan `useMultiFileAuthState`
  sebagai penyimpanan produksi.
- Enkripsi kredensial dan key material, beri namespace per kanal, batasi akses ke
  worker/admin server, serta dukung rotasi kunci. Jangan log QR, creds, key store,
  isi pesan sensitif, atau bearer secret.
- Tambahkan alur pengaturan untuk membuat channel WhatsApp dalam keadaan
  disconnected. Pairing hanya dimulai dari tombol admin; tampilkan QR sementara,
  polling status, dan pesan error aman tanpa mengirim QR ke user lain. Jika
  pairing masih berlangsung, sediakan aksi untuk membuka QR yang sama atau
  membatalkan pairing per channel; QR baru dibuat setelah sesi lama dibatalkan
  atau kedaluwarsa.
- Menutup dialog saat pairing belum berhasil meminta konfirmasi dan menghentikan
  socket hanya untuk channel tersebut. Jika sesi sudah pernah connected, menutup
  dialog hanya menutup tampilan dan tidak memutus koneksi WhatsApp.
- Implementasikan registry socket per kanal, lease eksklusif, shutdown yang
  menutup socket/listener, serta reconnect berdasarkan kategori disconnect:
  retry bertahap dengan jitter untuk gangguan sementara; hentikan retry dan
  minta pairing ulang pada logout; tandai perlu intervensi pada konflik atau
  status fatal.
- Tampilkan QR hanya untuk admin workspace terkait, dengan masa berlaku singkat;
  jangan menyimpan QR sebagai data jangka panjang atau membukanya ke anggota
  workspace yang tidak berwenang.

**Kriteria selesai:** satu kanal dapat dipasangkan, status berubah akurat,
worker restart memulihkan sesi tanpa QR ulang, dan dua worker tidak dapat
menggunakan sesi nomor yang sama secara bersamaan.

**Operasional:** jalankan worker persisten dengan `bun run whatsapp:worker`.
Set `WHATSAPP_AUTH_ENCRYPTION_KEY` sebagai secret 32-byte base64 di environment
worker. Saat rotasi, isi `WHATSAPP_AUTH_ENCRYPTION_KEY_PREVIOUS` dengan key lama
agar worker dapat mengenkripsi ulang sesi sebelum key lama dihapus.

### Tahap 2 — Pesan masuk WhatsApp

- Tangani `messages.upsert` dengan loop untuk setiap pesan; proses event `notify`
  terlebih dahulu. Perlakukan history/backfill (`append`) secara terpisah dan
  jangan mengirim notifikasi baru untuk history.
- Awali dengan pesan teks personal saja. Abaikan event dari pesan internal,
  status/broadcast, dan grup pada MVP. Normalisasikan JID tanpa mengasumsikan
  setiap pengirim selalu memiliki nomor telepon.
- Karena Baileys v7 menggunakan PN/LID, simpan identitas WhatsApp yang stabil per
  pasangan kanal-kontak (misalnya tabel identitas kanal), serta alias PN/LID yang
  diketahui. Jangan mengandalkan `contacts.external_ref` tunggal untuk identitas
  yang bisa berbeda per kanal.
- Buat external message ID deterministik dengan namespace `channel_id`; manfaatkan
  unique index yang ada untuk idempotensi. Tangani konflik unique saat insert
  sebagai duplikat yang sukses, termasuk ketika event yang sama diproses
  bersamaan.
- Reuse `processInboundCustomerMessage()` untuk percakapan, assignment, unread,
  auto-reply jam kerja, serta notifikasi. Pastikan auto-reply juga masuk ke jalur
  pengiriman WhatsApp sebelum dianggap terkirim.

**Kriteria selesai:** pesan masuk teks muncul satu kali pada percakapan yang
benar, menghasilkan unread/notifikasi sesuai aturan saat ini, dan retry event
tidak menggandakan pesan atau efek samping.

### Tahap 3 — Pesan keluar dan status delivery

- Tambahkan durable outbox per kanal. Aksi `sendMessage` membuat pesan/outbox
  transaksional; worker mengambil pekerjaan, memastikan kanal tersambung, lalu
  memanggil `sock.sendMessage()`.
- Jangan mengirim catatan internal melalui WhatsApp. Tolak kirim pada kanal yang
  belum tersambung, dan tampilkan error yang dapat ditindaklanjuti.
- Simpan ID WhatsApp yang dikembalikan Baileys dan proses `messages.update` untuk
  status delivery/read yang tersedia di v7. Jangan mengandalkan ACK event lama
  yang dihapus di Baileys 7.
- Rancang state pesan seperti `queued`, `sending`, `sent`, `delivered`, `read`,
  `failed`, dan `unknown`. Jika worker berhenti tepat saat proses kirim, hasil
  provider bisa tidak diketahui; jangan menjanjikan exactly-once atau mengulang
  otomatis tanpa aturan aman.
- MVP tidak perlu menyimpan ulang isi pesan ke queue: referensikan baris pesan
  yang sudah tersimpan dan validasi workspace/kanal/percakapan saat worker
  memprosesnya.

**Kriteria selesai:** pesan agent teks dapat terkirim melalui kanal WhatsApp,
status tampil pada UI, dan gangguan worker tidak menghapus pekerjaan yang belum
diproses.

### Tahap 4 — Pengaturan kanal, operasional, dan perluasan

- Lengkapi operasi tab Kanal & Integrasi untuk memutuskan koneksi, logout, dan
  menghapus kredensial secara eksplisit. Aksi admin harus memvalidasi workspace
  dan kepemilikan kanal.
- Tampilkan health/error yang aman, jumlah retry, heartbeat worker, antrean yang
  tertunda, dan umur pesan tertua; tambahkan alert untuk logout, konflik 440,
  error 403/411, lease hilang, serta backlog yang menua.
- Tambahkan preferensi sinkronisasi kontak dan pesan pada pengaturan channel.
  Pilihan riwayat mencakup rentang terbatas dan **semua riwayat yang tersedia**;
  artinya semua history yang WhatsApp kirim saat linking, bukan jaminan arsip
  sejak awal akun. Jalankan impor di background dengan prioritas lebih rendah
  daripada pesan live, progress, deduplikasi, serta resume setelah restart.
- Tambahkan media (unduh/upload dan penyimpanan object storage), receipt, lalu
  grup hanya setelah kebutuhan dan pemetaan peserta/assignment disepakati.
- Siapkan uji upgrade Baileys menggunakan nomor uji sebelum perubahan versi
  dipromosikan ke produksi.

## Model data yang perlu dirancang saat implementasi

| Area | Rancangan awal | Catatan penting |
|---|---|---|
| Kanal | Status socket terpisah dari status enabled; `last_connected_at`, `last_error_code`, heartbeat/lease | `is_connected` saat ini belum dapat dipakai sebagai status runtime |
| Auth state | Tabel privat untuk creds dan Signal keys, terikat ke `channel_id`; nilai terenkripsi | Tidak pernah dibaca browser atau diletakkan di `public.channels.config` |
| Identitas kontak | JID dan alias PN/LID per kanal/kontak | Mendukung LID yang menjadi default identitas di Baileys 7 |
| Outbox | Kanal, pesan, status, attempts, `next_attempt_at`, lock/lease, error aman, ID eksternal | Claim pekerjaan atomik; urutkan kiriman per nomor |
| Pesan | `external_message_id` deterministik; status transport untuk pesan keluar | Unique index saat ini sudah tersedia, tetapi jalur insert tetap perlu menangani race |

Nama tabel/kolom dan lokasi enkripsi final ditetapkan ketika menyusun migrasi
setelah deployment topology dan kebutuhan backup/retensi dipastikan. Tabel yang
berisi rahasia harus berada di skema non-exposed dengan izin minimum; service
role hanya digunakan dari proses server/worker.

## Pengujian penerimaan utama

1. Pairing QR sukses; QR kedaluwarsa tidak dapat dipakai; QR/session tidak muncul
   di log atau response non-admin.
2. Restart worker mengembalikan status dan sesi; worker kedua gagal memperoleh
   lease untuk kanal yang sama.
3. Simulasikan koneksi putus sementara, logout, fatal auth, konflik koneksi,
   dan restart saat sedang menyimpan key. Pastikan retry sesuai kategori serta
   tidak ada reconnect loop.
4. Kirim event inbound yang sama berulang dan serentak; hanya satu pesan dan
   satu rangkaian efek samping yang tersimpan.
5. Uji PN/LID yang sama untuk memastikan tidak membuat kontak duplikat.
6. Kirim pesan keluar saat tersambung/terputus, saat worker mati, dan ketika hasil
   pengiriman tidak pasti; verifikasi status dan aturan retry.
7. Pastikan workspace lain tidak bisa membaca QR, status privat, auth state,
   outbox, maupun pesan kanal tersebut.

## Risiko dan batas MVP

- Baileys bergantung pada protokol WhatsApp Web yang dapat berubah sewaktu-waktu;
  tim harus merawat upgrade dan akun mungkin dibatasi.
- Auth state adalah kunci operasional akun, bukan sekadar preferensi kanal.
  Kehilangan atau kebocorannya dapat memerlukan pairing ulang atau penyalahgunaan
  akun.
- Webhook/API request bukan tempat untuk menahan operasi socket; pengiriman harus
  dikerjakan worker persisten.
- MVP hanya menjamin pesan teks 1:1; media, grup, history import, template
  WhatsApp Business, dan jaminan exactly-once ditunda.

## Referensi

- [Baileys production guidance](https://baileys.wiki/production)
- [Session management](https://baileys.wiki/authentication/session-management)
- [Connection lifecycle](https://baileys.wiki/concepts/connection)
- [Events](https://baileys.wiki/concepts/events)
- [Baileys v7 migration notes](https://baileys.wiki/migration/v7)
- [Kontrak inbound yang ada](../src/lib/server/inbound-messages.ts)
- [Aksi percakapan yang ada](../src/lib/server/conversations.ts)
- [Webhook inbound yang ada](../src/routes/api/webhooks/incoming/+server.ts)
- [Schema kanal/pesan](../supabase/migrations/20261213140000_init_chat_bre_schema.sql)
