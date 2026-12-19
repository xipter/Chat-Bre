# Rencana Implementasi: Sistem Notifikasi Per-User (Browser & Desktop Offline), Jam Notifikasi, dan Auto-Reply Luar Jam Kerja

## Ringkasan Tujuan

Membangun sistem notifikasi end-to-end untuk **Chat-Bre** yang mencakup:
1. **Penargetan Notifikasi Per-User (Individu & Tim)**: Notifikasi dikirim hanya ke agen yang ditugaskan (`assigned_agent_id`), atau seluruh anggota tim (`assigned_team_id` via `team_members`) jika percakapan ditugaskan ke tim.
2. **Notifikasi Web Browser (In-App) & Notifikasi Desktop (Background / Tab Tertutup)**:
   - **In-App Browser**: Toast/banner real-time, suara notifikasi, dan badge unread di sidebar saat aplikasi terbuka.
   - **Desktop OS Notification (tab tertutup / diminimize)**: Menggunakan **Web Push API + Service Worker + VAPID** sehingga sistem operasi tetap menampilkan notifikasi desktop meskipun halaman Chat-Bre sedang tidak dibuka.
3. **Pengaturan Jam Notifikasi Per-User**: Setiap user dapat mengatur jam aktif & hari aktif notifikasi (Quiet Hours / Do Not Disturb).
4. **Pesan Otomatis di Luar Jam Kerja (Workspace After-Hours Auto-Reply)**: Ketika pesan pelanggan masuk di luar jam operasional workspace, sistem otomatis mengirim pesan balasan ke percakapan tanpa menghapus status *unread* untuk agen.

---

## Arsitektur & Alur Kerja (Flow)

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser User
    participant SW as Service Worker
    participant SK as SvelteKit Server (Bun)
    participant DB as Supabase Postgres
    participant PS as OS Push Service (FCM/Mozilla/APNs)

    Note over B,DB: Fase 1 — Registrasi Push Subscription Per-User & Per-Device
    B->>SW: Register /service-worker.js
    B->>B: Notification.requestPermission()
    B->>SW: pushManager.subscribe(PUBLIC_VAPID_KEY)
    SW-->>B: PushSubscription (endpoint, p256dh, auth)
    B->>SK: POST /api/notifications/push-subscription
    SK->>DB: Upsert ke public.push_subscriptions (user_id, workspace_id)

    Note over B,PS: Fase 2 — Pesan Pelanggan Masuk / Penugasan
    SK->>DB: Insert pesan customer & resolve routing (channel/team/agent)
    SK->>DB: Cek workspace business_hours & after_hours_auto_reply
    alt Di luar jam kerja & cooldown terpenuhi
        SK->>DB: Insert pesan system (auto-reply) & update last_auto_reply_at
    end
    SK->>DB: Tentukan target user (assigned_agent_id ATAU team_members)
    SK->>DB: Cek user_notification_preferences (enabled + jam notifikasi user)
    par In-App Realtime (jika tab terbuka)
        DB-->>B: Supabase Realtime (messages/conversations/notifications)
        B->>B: Tampilkan In-App Toast + Putar Suara
    and Desktop Push (berjalan walau tab tertutup)
        SK->>PS: webpush.sendNotification(subscription, encryptedPayload)
        PS-->>SW: Event 'push' (background)
        SW->>B: showNotification(title, body, data.url)
    end
    B->>SW: User klik notifikasi desktop
    SW->>B: Fokus tab Chat-Bre / buka /?conversationId=...
```

### Aturan Penentuan Penerima Notifikasi
1. **Ditugaskan ke Individu (`assigned_agent_id` terisi)**: Hanya `assigned_agent_id` yang menerima notifikasi.
2. **Ditugaskan ke Tim (`assigned_agent_id` kosong & `assigned_team_id` terisi)**: Seluruh user di `public.team_members` untuk `assigned_team_id` tersebut menerima notifikasi.
3. **Belum Ditugaskan (Percakapan Baru / Unassigned)**:
   - Jika kanal asal (`channels.assigned_team_id`) punya tim tujuan, percakapan otomatis ditugaskan ke tim tersebut (atau ke agen online secara *round-robin* jika `teams.routing_mode = 'round_robin'` dan `workspaces.round_robin_enabled = true`), lalu notifikasi dikirim sesuai poin 1 atau 2.
   - Jika tidak ada tim pada kanal, notifikasi dikirim ke anggota workspace dengan peran `owner`/`admin`/`supervisor`.
4. **Reassignment**: Saat percakapan dialihkan (`reassign`) ke individu atau tim lain, sistem juga mengirim notifikasi penugasan ke target baru (selama bukan mengalihkan ke diri sendiri).

---

## Package & Environment yang Dibutuhkan

### Package Baru
| Package | Tipe | Kegunaan |
| --- | --- | --- |
| `web-push` | `dependencies` | Enkripsi payload Web Push (AES-GCM / ECDH) & signing JWT VAPID dari server Bun ke Push Service browser. |
| `@types/web-push` | `devDependencies` | Definisi TypeScript untuk `web-push`. |

> [!NOTE]
> Tidak diperlukan library tambahan untuk Service Worker maupun suara notifikasi: Service Worker menggunakan API bawaan browser + dukungan native SvelteKit 3 (`$app/service-worker`), sedangkan suara notifikasi dapat memakai **Web Audio API** (chime ringan tanpa aset eksternal) atau file audio statis di `static/`.

### Variabel Environment Baru (`.env` & `.env.example` & `src/env.ts`)
- `PUBLIC_VAPID_PUBLIC_KEY` (public): Kunci publik VAPID untuk `pushManager.subscribe()` di browser.
- `VAPID_PRIVATE_KEY` (private): Kunci privat VAPID di server untuk menandatangani permintaan push.
- `VAPID_SUBJECT` (private): Identitas pengirim VAPID (contoh: `mailto:admin@chatbre.id`).
- `WEBHOOK_INGEST_SECRET` (private, opsional/direkomendasikan): Bearer/header secret untuk mengamankan endpoint `POST /api/webhooks/incoming`.

*(Kunci VAPID dapat digenerate sekali dengan `bunx --bun web-push generate-vapid-keys`.)*

---

## User Review Required

> [!IMPORTANT]
> **Kebutuhan HTTPS & Perilaku Browser untuk Notifikasi Desktop saat Tab Tertutup:**
> - **Development (`localhost`)**: Service Worker & Push API berjalan normal di `http://localhost`.
> - **Production**: **Wajib HTTPS** (browser menolak Service Worker & Web Push di HTTP non-localhost).
> - **Saat Tab Tertutup**: Di Windows/Linux/macOS, notifikasi tetap muncul selama izin notifikasi browser diberikan dan proses background browser aktif (atau aplikasi di-install sebagai PWA). Jika browser sepenuhnya di-quit paksa (*Quit* total pada macOS), OS baru akan menampilkan notifikasi saat proses browser/PWA berjalan.

> [!WARNING]
> **Perubahan Trigger `private.handle_new_message()` di Postgres:**
> Saat ini pada [20261213140000_init_chat_bre_schema.sql](file:///home/bil/Project/Chat-Bre/supabase/migrations/20261213140000_init_chat_bre_schema.sql#L392-L395), trigger mengeset `unread_count = 0` untuk semua `sender_type <> 'customer'`. Jika pesan otomatis luar jam kerja memakai `sender_type = 'system'`, `unread_count` akan tereset menjadi `0` sebelum agen membaca pesan pelanggan.
> Pada migrasi baru, trigger akan diperbarui agar hanya `sender_type = 'agent'` yang mereset `unread_count = 0`, sedangkan `sender_type = 'system'` mempertahankan `unread_count`.

---

## Open Questions

> [!IMPORTANT]
> Mohon konfirmasi 3 poin desain berikut (atau balas **"setuju"** jika memakai rekomendasi default di bawah):
> 1. **Perilaku Notifikasi Saat User di Luar Jam Notifikasi Pribadi**:
>    *(Rekomendasi)* Menahan **Push Desktop** dan **Suara**, namun **tetap mencatat** notifikasi di daftar *In-App Notification* (bell/kotak masuk) agar user tetap bisa melihat pesan tertunda saat jam kerjanya mulai. Apakah disetujui?
> 2. **Target Default Saat Percakapan Belum Ditugaskan Sama Sekali (`assigned_team_id` & `assigned_agent_id` kosong)**:
>    *(Rekomendasi)* Notifikasi dikirim ke `owner`/`admin`/`supervisor`, atau otomatis masuk ke tim default dari `channels.assigned_team_id`. Setuju?
> 3. **Simulasi Pesan Masuk untuk Testing**:
>    Karena integrasi WhatsApp/Instagram provider eksternal belum dihubungkan, apakah Anda ingin saya sertakan tombol **"Simulasi Pesan Masuk"** (khusus Admin di Pengaturan atau dialog dev) dan **"Kirim Notifikasi Uji"** agar seluruh alur (in-app, desktop tab tertutup, jam notifikasi, dan auto-reply luar jam kerja) bisa langsung diuji end-to-end?

---

## Proposed Changes

### 1. Database Schema & RLS (Supabase Migration)

#### [NEW] [20261218153000_notifications_and_business_hours.sql](file:///home/bil/Project/Chat-Bre/supabase/migrations/20261218153000_notifications_and_business_hours.sql)
Mengikuti aturan `supabase-postgres-best-practices` (`bigint` identity, `timestamptz`, `time`, `smallint[]`, `(select auth.uid())`, index pada FK/filter):
- **Tabel `public.push_subscriptions`**:
  - `id bigint generated always as identity primary key`
  - `user_id uuid not null references public.profiles(id) on delete cascade`
  - `workspace_id bigint not null references public.workspaces(id) on delete cascade`
  - `endpoint text not null unique`
  - `p256dh text not null`
  - `auth text not null`
  - `user_agent text not null default ''`
  - `last_used_at timestamptz`
  - `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`
  - Index pada `(user_id, workspace_id)` dan `(workspace_id)`.
  - RLS ketat ke `authenticated`: `select/insert/update/delete` hanya untuk `user_id = (select auth.uid()) and (select private.is_workspace_member(workspace_id))`.
- **Tabel `public.user_notifications`** (log notifikasi in-app per user, dipublikasikan ke `supabase_realtime`):
  - `id bigint generated always as identity primary key`
  - `workspace_id bigint not null references public.workspaces(id) on delete cascade`
  - `user_id uuid not null references public.profiles(id) on delete cascade`
  - `conversation_id bigint not null references public.conversations(id) on delete cascade`
  - `message_id bigint references public.messages(id) on delete set null`
  - `kind text not null check (kind in ('new_message', 'assigned_individual', 'assigned_team', 'sla_warning'))`
  - `title text not null`, `body text not null`
  - `is_read boolean not null default false`, `read_at timestamptz`, `created_at timestamptz not null default now()`
  - Index parsial `(user_id, created_at desc) where is_read = false` untuk query cepat.
  - RLS: `select` & `update` hanya milik `user_id = (select auth.uid())`.
  - Tambahkan `public.user_notifications` ke publikasi `supabase_realtime`.
- **Alter `public.user_notification_preferences`**:
  - Tambah `in_app_enabled boolean not null default true`
  - Tambah `notify_on_assigned_individual boolean not null default true`
  - Tambah `notify_on_assigned_team boolean not null default true`
  - Tambah `schedule_enabled boolean not null default false`
  - Tambah `schedule_start time not null default '08:00:00'`
  - Tambah `schedule_end time not null default '17:00:00'`
  - Tambah `schedule_days smallint[] not null default '{1,2,3,4,5}'` *(ISO day-of-week: 1=Senin .. 7=Minggu)*
  - Tambah `timezone text not null default 'Asia/Jakarta'`
- **Alter `public.workspaces`**:
  - Tambah `business_hours_start time not null default '08:00:00'`
  - Tambah `business_hours_end time not null default '17:00:00'`
  - Tambah `business_days smallint[] not null default '{1,2,3,4,5}'`
  - Tambah `after_hours_message text not null default 'Terima kasih telah menghubungi kami. Saat ini kami sedang di luar jam operasional. Pesan Anda akan dibalas oleh tim kami pada jam kerja berikutnya.'`
  - Tambah `after_hours_cooldown_minutes integer not null default 60 check (after_hours_cooldown_minutes >= 0)`
- **Alter `public.conversations`**:
  - Tambah `last_auto_reply_at timestamptz`
- **Update Trigger `private.handle_new_message()`**:
  - Ubah logika `unread_count` agar `sender_type = 'system'` tidak mereset `unread_count` ke `0`.

#### [MODIFY] [database.types.ts](file:///home/bil/Project/Chat-Bre/src/lib/types/database.types.ts)
- Perbarui definisi tipe TypeScript agar sinkron dengan tabel dan kolom baru.

---

### 2. Konfigurasi Package, Environment & Service Worker (SvelteKit 3)

#### [MODIFY] [package.json](file:///home/bil/Project/Chat-Bre/package.json)
- Tambah `web-push` di `dependencies` dan `@types/web-push` di `devDependencies` via `bun add web-push` dan `bun add -d @types/web-push`.

#### [MODIFY] [.env.example](file:///home/bil/Project/Chat-Bre/.env.example) & [src/env.ts](file:///home/bil/Project/Chat-Bre/src/env.ts)
- Daftarkan `PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, dan `WEBHOOK_INGEST_SECRET` sebagai variabel env opsional/tervalidasi.

#### [NEW] [src/service-worker/index.ts](file:///home/bil/Project/Chat-Bre/src/service-worker/index.ts)
- Menggunakan pola resmi SvelteKit 3 (`import { self } from '$app/service-worker'`):
  - `install` (`self.skipWaiting()`) & `activate` (`self.clients.claim()`).
  - Event `push`: parse JSON `{ title, body, tag, url, icon, badge }`, panggil `self.registration.showNotification(...)`.
  - Event `notificationclick`: tutup notifikasi, cari client window dengan origin sama untuk di-focus dan navigate ke `data.url` (mis. `/?conversationId=123`), atau panggil `self.clients.openWindow(url)` jika semua tab sudah tertutup.

#### [NEW] [src/service-worker/tsconfig.json](file:///home/bil/Project/Chat-Bre/src/service-worker/tsconfig.json) & [MODIFY] [tsconfig.json](file:///home/bil/Project/Chat-Bre/tsconfig.json)
- Buat `src/service-worker/tsconfig.json` (`{ "extends": "$app/tsconfig/service-worker" }`) dan tambahkan `"exclude": ["src/service-worker"]` di `tsconfig.json` root sesuai panduan SvelteKit 3.

---

### 3. Server Engine: Schedule Evaluator, Auto-Reply & Web Push Dispatcher

#### [NEW] [src/lib/server/schedule.ts](file:///home/bil/Project/Chat-Bre/src/lib/server/schedule.ts)
- Pure helper functions untuk evaluasi waktu berdasarkan `Intl.DateTimeFormat` dengan `timeZone`:
  - `isWithinTimeSchedule(now: Date, config: { start: string; end: string; days: number[]; timezone: string }): boolean` (termasuk penanganan rentang jam yang melewati tengah malam, mis. `22:00` – `06:00`).
  - `formatScheduleSummary(...)` untuk menghasilkan ringkasan teks seperti `"Aktif Senin–Jumat pukul 08:00 – 17:00 WIB"`.

#### [NEW] [src/lib/server/notifications.ts](file:///home/bil/Project/Chat-Bre/src/lib/server/notifications.ts)
- **`resolveNotificationTargets(admin, conversation)`**:
  - Jika `assigned_agent_id` ada -> `[assigned_agent_id]`.
  - Jika `assigned_team_id` ada -> query `team_members` untuk `team_id` -> daftar `user_id`.
  - Jika keduanya null -> query `workspace_members` dengan role `['owner', 'admin', 'supervisor']`.
- **`dispatchNotificationToUsers(admin, params)`**:
  - Untuk setiap target user, baca `user_notification_preferences` (buat default jika belum ada).
  - Filter jenis penugasan (`notify_on_assigned_individual` vs `notify_on_assigned_team`).
  - Insert ke `public.user_notifications` (untuk in-app toast & riwayat) jika `in_app_enabled`.
  - Evaluasi `desktop_enabled` + `isWithinTimeSchedule` (jika `schedule_enabled = true`). Jika aktif, ambil `push_subscriptions` milik user dan kirim via `web-push`.
  - Auto-cleanup: jika Push Service mengembalikan HTTP `404` atau `410` (*Gone / Expired Subscription*), hapus subscription tersebut dari `public.push_subscriptions`.

#### [NEW] [src/lib/server/inbound.ts](file:///home/bil/Project/Chat-Bre/src/lib/server/inbound.ts)
- Memproses pesan masuk pelanggan (`processInboundCustomerMessage(admin, input)`):
  1. Cari/buat `contacts` dan `conversations` aktif.
  2. Terapkan **auto-routing** pada percakapan baru / unassigned: ambil `channels.assigned_team_id`; jika `workspaces.round_robin_enabled` dan `teams.routing_mode === 'round_robin'`, pilih agen yang `presence_status = 'online'` di tim tersebut secara bergiliran.
  3. Insert pesan customer (`sender_type = 'customer'`).
  4. Evaluasi **After-Hours Auto-Reply**: jika `workspace.after_hours_auto_reply === true`, `!isWithinTimeSchedule(...)`, dan cooldown (`last_auto_reply_at`) sudah lewat, insert pesan balasan otomatis (`sender_type = 'system'`, `body: workspace.after_hours_message`) dan update `conversations.last_auto_reply_at`.
  5. Panggil `dispatchNotificationToUsers(...)` untuk mengirim notifikasi in-app + desktop push.

#### [NEW] API Endpoints
- `POST /api/notifications/push-subscription` & `DELETE /api/notifications/push-subscription` ([src/routes/api/notifications/push-subscription/+server.ts](file:///home/bil/Project/Chat-Bre/src/routes/api/notifications/push-subscription/+server.ts)): Simpan / hapus push subscription milik user yang sedang login.
- `POST /api/notifications/test` ([src/routes/api/notifications/test/+server.ts](file:///home/bil/Project/Chat-Bre/src/routes/api/notifications/test/+server.ts)): Kirim notifikasi uji desktop & in-app ke perangkat user saat ini.
- `POST /api/webhooks/incoming` ([src/routes/api/webhooks/incoming/+server.ts](file:///home/bil/Project/Chat-Bre/src/routes/api/webhooks/incoming/+server.ts)): Endpoint resmi penerima pesan masuk dari kanal eksternal (diverifikasi dengan `WEBHOOK_INGEST_SECRET`).

---

### 4. UI & Client Integration

#### [NEW] [src/lib/utils/push-client.ts](file:///home/bil/Project/Chat-Bre/src/lib/utils/push-client.ts) & [src/lib/utils/notification-sound.ts](file:///home/bil/Project/Chat-Bre/src/lib/utils/notification-sound.ts)
- Helper browser untuk cek dukungan Push/Notification, meminta izin (`Notification.requestPermission()`), mendaftarkan `pushManager.subscribe()`, serta memutar audio chime halus via `AudioContext` saat notifikasi in-app masuk.

#### [MODIFY] [src/routes/+layout.server.ts](file:///home/bil/Project/Chat-Bre/src/routes/+layout.server.ts) & [src/routes/+layout.svelte](file:///home/bil/Project/Chat-Bre/src/routes/+layout.svelte)
- **Fix bug sidebar badge**: Ubah `item.id === 'inbox'` menjadi `item.id === 'kotak-masuk'` agar `inboxUnreadTotal` dari database tampil dinamis.
- Load `userNotificationPrefs` & `workspaceId` di layout agar listener realtime berjalan di **semua halaman** (bukan hanya `/`), bukan cuma saat user membuka halaman Kotak Masuk.
- Tambahkan **In-App Notification Toast Banner** (mengikuti design system warm minimalist + tombol "Buka Chat") dan pemutar suara saat event `INSERT` pada `user_notifications` diterima via Supabase Realtime (jika user sedang di dalam jam notifikasinya).

#### [MODIFY] [src/routes/+page.server.ts](file:///home/bil/Project/Chat-Bre/src/routes/+page.server.ts) & [src/lib/components/inbox/ChatRoom.svelte](file:///home/bil/Project/Chat-Bre/src/lib/components/inbox/ChatRoom.svelte)
- Perluas dropdown **Alihkan** agar mendukung penugasan ke **Individu** maupun **Tim** (`reassign` action menerima `agentId` atau `teamId`), tampilkan nama tim pada header percakapan jika ditugaskan ke tim, dan picu `dispatchNotificationToUsers` saat penugasan berubah.
- Tangani pesan `sender_type === 'system'` (auto-reply luar jam kerja) dengan bubble/badge sistem yang rapi di `ChatRoom.svelte`.
- Perbaiki `postAction` di [src/routes/+page.svelte](file:///home/bil/Project/Chat-Bre/src/routes/+page.svelte) agar error dari server ditampilkan dengan benar.

#### [MODIFY] [src/routes/pengaturan/+page.server.ts](file:///home/bil/Project/Chat-Bre/src/routes/pengaturan/+page.server.ts) & [src/routes/pengaturan/+page.svelte](file:///home/bil/Project/Chat-Bre/src/routes/pengaturan/+page.svelte)
- **Tab Umum -> Otomatisasi & Jam Kerja**:
  - Tambahkan input **Jam Mulai**, **Jam Selesai**, **Hari Operasional (Sen–Min)**, **Pesan Otomatis Luar Jam Kerja**, dan **Cooldown Auto-Reply (menit)**, serta simpan di action `saveGeneral`.
- **Tab Notifikasi**:
  - Tambahkan kartu **Izin & Status Notifikasi Desktop** (tombol *"Aktifkan Notifikasi Desktop"* untuk register Push Subscription, status izin browser `granted`/`denied`/`default`, dan tombol *"Kirim Notifikasi Uji"*).
  - Tambahkan kontrol **Notifikasi Penugasan**: toggle *"Saat percakapan ditugaskan ke saya (Individu)"* dan *"Saat percakapan masuk ke Tim saya"*.
  - Tambahkan kontrol **Jam Aktif Notifikasi (Jadwal Per-User)**: switch aktifkan jadwal, input `Jam Mulai`, `Jam Selesai`, pilihan `Hari Aktif`, dan `Zona Waktu`.
- Perbaiki `postSettingsAction` agar membaca & menampilkan pesan error validasi jika response `!res.ok`.

---

## Verification Plan

### Automated Verification
1. Jalankan `bun run --bun check` (`svelte-kit sync && svelte-check --tsconfig ./tsconfig.json`) — memastikan `0 errors and 0 warnings` termasuk file `src/service-worker/index.ts`.
2. Jalankan `bun run --bun build` — memastikan bundle SvelteKit + `@sveltejs/adapter-bun` + `service-worker.js` berhasil terbuild tanpa error.
3. Buat dan jalankan unit test dengan `bun test` untuk memverifikasi logika kritis:
   - `isWithinTimeSchedule()` (jam kerja normal, akhir pekan, pergantian hari lintas tengah malam, dan multi-timezone WIB/WITA/WIT).
   - `resolveNotificationTargets()` (penugasan individu vs tim vs unassigned).
   - Kondisi cooldown after-hours auto-reply.

### Manual Verification
1. **Migrasi & Seed**: Terapkan migrasi SQL baru ke Postgres/Supabase lokal/remote, lalu uji `bun run --bun db:seed`.
2. **Registrasi Desktop Push**: Buka `/pengaturan` -> tab **Notifikasi** -> klik **Aktifkan Notifikasi Desktop** -> beri izin browser -> klik **Kirim Notifikasi Uji** -> pastikan notifikasi desktop OS muncul.
3. **Desktop Notification Saat Tab Tertutup**: Tutup seluruh tab Chat-Bre (biarkan browser tetap berjalan di sistem), lalu kirim payload simulasi ke `POST /api/webhooks/incoming` (via `curl` atau tombol simulasi) -> pastikan notifikasi desktop OS muncul, dan saat diklik langsung membuka `/?conversationId=...`.
4. **Target Individu vs Tim**:
   - Uji percakapan ditugaskan ke Agen A -> hanya Agen A yang menerima notifikasi.
   - Uji percakapan ditugaskan ke Tim X -> seluruh anggota Tim X menerima notifikasi.
5. **Jam Notifikasi User**: Set jam notifikasi user di luar jam saat ini -> picu pesan masuk -> pastikan desktop push & suara tertahan.
6. **Auto-Reply Luar Jam Kerja**: Set jam kerja workspace di luar jam saat ini dan aktifkan *Balas Otomatis di Luar Jam Kerja* -> picu pesan masuk pelanggan -> pastikan balasan otomatis muncul di chat dan `unread_count` percakapan tetap bertambah untuk agen.
