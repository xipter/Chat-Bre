---
name: Chat-Bre Design System
source: design.html
stack: SvelteKit 3 + Svelte 5 + Tailwind CSS v4 + shadcn-svelte + @iconify/svelte + mode-watcher
runtime: bun
theme_modes:
  - light (default)
  - dark (.dark class via mode-watcher)
---

# Chat-Bre — Design System & UI Specification

Dokumen ini adalah acuan desain utama (**single source of truth**) untuk seluruh pengembangan UI aplikasi **Chat-Bre**, disarikan dari prototipe [design.html](file:///home/billy/Project/Chat-Bre/design.html).

---

## 1. Filosofi & Karakter Visual

Chat-Bre mengusung estetika **Warm Minimalist Omnichannel Workspace** dengan prinsip berikut:

- **Warm Organic Neutral Canvas**: Permukaan abu-abu hangat bernuansa stone/olive (`#ECEDE6` di Light Mode, `#141514` di Dark Mode) yang nyaman untuk kerja durasi panjang.
- **Zero-Shadow Hairline & Tonal Elevation**: **Tidak menggunakan `box-shadow`**. Hierarki kedalaman dibentuk sepenuhnya melalui **5 tingkat tonal surface container** dan **border hairline `1px solid`** (`--border` / `outline-variant`).
- **Pill-First Controls, Softly Rounded Containers**: Seluruh aksi interaktif (button, search bar, composer, tab, badge, avatar, rail item) berbentuk **pill penuh (`rounded-full`)**, sementara kartu, bubble chat, dan workspace utama memakai sudut membulat lembut (`12px`–`24px`).
- **Cohesive Brand Indigo Primary + Soft Tonal Accents**: Tombol aksi utama (`--primary`), logo sidebar, switch aktif, dan focus ring memakai periwinkle-indigo yang tenang (`#5654C4` di Light, `#5D5BC9` di Dark, teks `#FFFFFF`). Variasi tint indigo lembut dipakai untuk menu sidebar aktif (`--sidebar-active`), percakapan aktif (`--conversation-active`), dan bubble pesan keluar (`--bubble-outgoing`), sementara permukaan dasar tetap hangat dan netral.
- **Iconography Tunggal (`@iconify/svelte`)**: Seluruh ikon **wajib** memakai `@iconify/svelte` dengan koleksi `material-symbols` agar selaras 1:1 dengan desain tanpa bergantung pada icon font eksternal maupun library ikon lain (`@lucide/svelte`, dll.).

---

## 2. Sistem Warna (Color Tokens)

Semua nilai warna di bawah ini mempertahankan nilai **hex eksak** dari `design.html` dan seluruh pasangan teks/latar utama lulus kontras **WCAG AA ($\ge 4.5:1$)**.

### 2.1 Light Mode Tokens (`:root`)

| Token (`design.html`) | Hex | Peran Visual | Rasio Kontras |
| --- | --- | --- | --- |
| `light-background` | `#ECEDE6` | Kanvas aplikasi & sidebar rail | `14.66:1` (dgn `#1A1B1A`) |
| `light-on-background` | `#1A1B1A` | Teks utama di atas background | — |
| `light-surface` | `#F4F5EF` | Main workspace card (`<main>`) | `15.76:1` (dgn `#1A1B1A`) |
| `light-surface-dim` | `#E3E4DC` | Permukaan sedikit lebih gelap | — |
| `light-surface-bright` | `#FFFFFF` | Permukaan paling terang | — |
| `light-surface-container-lowest` | `#FFFFFF` | Kartu konten, chat room, tabel, search input, rail item idle | `17.28:1` (dgn `#1A1B1A`) |
| `light-surface-container-low` | `#F7F8F3` | Input form, item percakapan non-aktif, header tabel, tile metrik, bubble masuk | — |
| `light-surface-container` | `#ECEDE6` | Track tab pill, tombol sekunder, badge netral, input read-only | — |
| `light-surface-container-high` | `#E4E5DD` | Hover wash untuk tombol sekunder & rail item | — |
| `light-surface-container-highest` | `#DADBD2` | Permukaan penekanan tertinggi / pressed wash | — |
| `light-on-surface` | `#1A1B1A` | Teks primer (judul, isi, label) | — |
| `light-surface-variant` | `#E6E7DF` | Varian surface alternatif | — |
| `light-on-surface-variant` | `#5A5B57` | Teks sekunder, metadata, placeholder, header tabel, ikon pasif | `6.24:1` (on surface) |
| `light-outline` | `#7A7B75` | Border kontras tinggi / aktif sekunder | — |
| `light-outline-variant` | `#DDDED6` | Border hairline standar (`1px`), divider, garis tabel | — |
| `light-primary` | `#1E1F21` | CTA utama, bubble chat keluar, item sidebar aktif, border item chat aktif | `16.49:1` (dgn `#FFFFFF`) |
| `light-on-primary` | `#FFFFFF` | Teks & ikon di atas `light-primary` | — |
| `light-primary-container` | `#2F3033` | Hover state tombol primer | — |
| `light-on-primary-container` | `#E4E5E7` | Teks di atas `light-primary-container` | — |
| `light-secondary` | `#5C5D60` | Elemen sekunder solid | `6.58:1` (dgn `#FFFFFF`) |
| `light-on-secondary` | `#FFFFFF` | Teks di atas `light-secondary` | — |
| `light-secondary-container` | `#E8E9E3` | Latar kontainer sekunder | — |
| `light-on-secondary-container` | `#3A3B3D` | Teks di atas `light-secondary-container` | — |
| `light-error` | `#BA1A1A` | Status error & aksi destruktif | `6.46:1` (dgn `#FFFFFF`) |
| `light-on-error` | `#FFFFFF` | Teks di atas `light-error` | — |
| `light-error-container` | `#FEE2E2` | Latar badge/alert error lembut | `8.20:1` (dgn `#7F1D1D`) |
| `light-on-error-container` | `#7F1D1D` | Teks di atas `light-error-container` | — |

### 2.2 Dark Mode Tokens (`.dark`)

| Token (`design.html`) | Hex | Peran Visual | Rasio Kontras |
| --- | --- | --- | --- |
| `dark-background` | `#141514` | Kanvas aplikasi & sidebar rail | `15.00:1` (dgn `#E8E9E4`) |
| `dark-on-background` | `#E8E9E4` | Teks utama di atas background | — |
| `dark-surface` | `#181918` | Main workspace card (`<main>`) | `14.45:1` (dgn `#E8E9E4`) |
| `dark-surface-dim` | `#121312` | Permukaan paling gelap | — |
| `dark-surface-bright` | `#2A2B29` | Permukaan paling terang | — |
| `dark-surface-container-lowest` | `#1F201E` | Kartu konten, chat room, tabel, search input, rail item idle | `13.41:1` (dgn `#E8E9E4`) |
| `dark-surface-container-low` | `#1B1C1A` | Input form, item percakapan non-aktif, header tabel, tile metrik | — |
| `dark-surface-container` | `#242523` | Track tab pill, tombol sekunder, bubble masuk, badge netral | — |
| `dark-surface-container-high` | `#2E2F2C` | Hover wash untuk tombol sekunder & rail item | — |
| `dark-surface-container-highest` | `#383936` | Permukaan penekanan tertinggi / pressed wash | — |
| `dark-on-surface` | `#E8E9E4` | Teks primer | — |
| `dark-surface-variant` | `#2F302D` | Varian surface alternatif | — |
| `dark-on-surface-variant` | `#B4B5AE` | Teks sekunder, metadata, placeholder, ikon pasif | `8.53:1` (on surface) |
| `dark-outline` | `#8B8C85` | Border kontras tinggi | — |
| `dark-outline-variant` | `#383935` | Border hairline standar (`1px`), divider, garis tabel | — |
| `dark-primary` | `#E4E5E7` | CTA utama, bubble chat keluar, item sidebar aktif, border item chat aktif | `13.71:1` (dgn `#1A1B1A`) |
| `dark-on-primary` | `#1A1B1A` | Teks & ikon di atas `dark-primary` | — |
| `dark-primary-container` | `#2C2D30` | Hover state tombol primer (perhatikan: teks tetap kontras tinggi atau gunakan `hover:bg-primary/90` pada tombol) | — |
| `dark-on-primary-container` | `#E4E5E7` | Teks di atas `dark-primary-container` | — |
| `dark-secondary` | `#B8B9BC` | Elemen sekunder solid | — |
| `dark-on-secondary` | `#262729` | Teks di atas `dark-secondary` | — |
| `dark-secondary-container` | `#2C2D2B` | Latar kontainer sekunder | — |
| `dark-on-secondary-container` | `#D2D3CE` | Teks di atas `dark-secondary-container` | — |
| `dark-error` | `#FFB4AB` | Status error & aksi destruktif | `7.72:1` (dgn `#690005`) |
| `dark-on-error` | `#690005` | Teks di atas `dark-error` | — |
| `dark-error-container` | `#93000A` | Latar badge/alert error lembut | `7.24:1` (dgn `#FFDAD6`) |
| `dark-on-error-container` | `#FFDAD6` | Teks di atas `dark-error-container` | — |

> [!NOTE]
> Di Dark Mode, `design.html` memakai `dark:hover:bg-dark-primary-container` (`#2C2D30`) pada tombol yang bertuliskan `dark:text-dark-on-primary` (`#1A1B1A`), yang menurunkan kontras teks saat hover. Pada komponen `shadcn-svelte`, gunakan `hover:bg-primary/90` (atau `--primary-hover: #D2D3D6` di `.dark`) agar teks gelap `#1A1B1A` tetap sangat terbaca saat hover.

### 2.3 Brand, Status Semantic & Chat Bubble Tokens (Adaptif Light & Dark)

| Token | Light (`:root`) | Dark (`.dark`) | Kegunaan |
| --- | --- | --- | --- |
| `--brand` | `#6462CC` | `#8B89E6` | Notification/unread dot, ikon paket pesanan, `done_all` read receipt, border item aktif lembut |
| `--brand-foreground` | `#FAFAF7` | `#121126` | Teks di atas `--brand` |
| `--brand-container` / `foreground` | `#ECEBFC` / `#3B3994` | `#262542` / `#C9C8F9` | Badge unread count, kanal Instagram, segmen VIP, peran Admin, avatar inisial |
| `--success` | `#15803D` | `#34B86A` | Dot status Online |
| `--success-container` / `foreground` | `#E1F6E8` / `#175931` | `#182D20` / `#8DE4AD` | Badge WhatsApp, Online, Terhubung, Aktif, Round-Robin |
| `--warning` | `#B45309` | `#E59A28` | Indikator peringatan |
| `--warning-container` / `foreground` | `#FBF0D2` / `#7C3E12` | `#302413` / `#F7CF86` | Badge Menunggu, Prospek, Sibuk, Manual |
| `--destructive-container` / `foreground` | `#FEE4E2` / `#7F1D1D` | `#3D1C1E` / `#FFB8B3` | Badge/alert error lembut |
| `--bubble-outgoing` / `foreground` / `border` | `#ECEBFC` / `#222057` / `#D7D5F7` | `#262547` / `#EAEAF9` / `#3A3868` | Bubble pesan keluar agen (Opsi A — Soft Brand Indigo Tint) |

### 2.4 Mapping Token ke Variabel CSS `shadcn-svelte` (`src/routes/layout.css`)

| Variabel `shadcn-svelte` | Light (`:root`) | Dark (`.dark`) | Catatan Peran |
| --- | --- | --- | --- |
| `--background` | `#ECEDE6` | `#141514` | Kanvas halaman & sidebar rail |
| `--foreground` | `#1F201D` | `#E4E5DF` | Teks utama (`on-background` / `on-surface`) |
| `--surface` | `#F4F5EF` | `#181918` | Main workspace card (`<main>`) |
| `--surface-foreground` | `#1F201D` | `#E4E5DF` | Teks di atas `--surface` |
| `--card` | `#FFFFFF` | `#1F201E` | `surface-container-lowest` (kartu, tabel, chat room) |
| `--card-foreground` | `#1F201D` | `#E4E5DF` | Teks di dalam kartu |
| `--popover` | `#FFFFFF` | `#1F201E` | Menu dropdown, dialog, popover, tooltip surface |
| `--popover-foreground` | `#1F201D` | `#E4E5DF` | Teks di dalam popover |
| `--primary` | `#5654C4` | `#5D5BC9` | Tombol primer, logo sidebar, switch aktif |
| `--primary-foreground` | `#FFFFFF` | `#FFFFFF` | Teks/ikon di atas `--primary` |
| `--primary-hover` | `#4846B0` | `#6967D4` | Hover state tombol primer |
| `--secondary` | `#ECEDE6` | `#242523` | `surface-container` (tombol sekunder, badge netral, track tab) |
| `--secondary-foreground` | `#1F201D` | `#E4E5DF` | Teks di atas `--secondary` |
| `--muted` | `#F7F8F3` | `#1B1C1A` | `surface-container-low` (latar input, header tabel, tile metrik, item chat idle, bubble masuk) |
| `--muted-foreground` | `#5F605B` | `#A2A39C` | `on-surface-variant` (teks deskripsi, placeholder, metadata) |
| `--accent` | `#E5E6DE` | `#2C2D2A` | `surface-container-high` (**hover wash** komponen shadcn seperti Menu, Ghost Button, Select) |
| `--accent-foreground` | `#1F201D` | `#E4E5DF` | Teks di atas hover wash `--accent` |
| `--destructive` | `#BA1A1A` | `#F4A49C` | Error & aksi destruktif |
| `--destructive-foreground` | `#FFFFFF` | `#4C0D0E` | Teks di atas `--destructive` |
| `--border` | `#E1E2DA` | `#2D2E2B` | `outline-variant` (border hairline `1px` & divider lembut) |
| `--input` | `#DCDED5` | `#323330` | Border input form |
| `--ring` | `#6462CC` | `#8B89E6` | Focus ring & focus-visible outline |
| `--sidebar` | `#ECEDE6` | `#141514` | Latar sidebar rail |
| `--sidebar-foreground` | `#1F201D` | `#E4E5DF` | Teks sidebar |
| `--sidebar-primary` | `#5654C4` | `#5D5BC9` | Logo aplikasi di sidebar rail |
| `--sidebar-primary-foreground` | `#FFFFFF` | `#FFFFFF` | Ikon logo sidebar |
| `--sidebar-accent` | `#E5E6DE` | `#2C2D2A` | Hover state item rail |
| `--sidebar-accent-foreground` | `#1F201D` | `#E4E5DF` | Ikon rail saat hover |
| `--sidebar-border` | `#E1E2DA` | `#2B2C29` | Border item rail |
| `--sidebar-ring` | `#6462CC` | `#8B89E6` | Focus ring sidebar |

**Token Ekstra (Custom `@theme inline`)**:
- `--brand` / `--brand-foreground` / `--brand-container` / `--brand-container-foreground` (adaptif Light & Dark)
- `--success` / `--success-foreground` / `--success-container` / `--success-container-foreground` (adaptif Light & Dark)
- `--warning` / `--warning-foreground` / `--warning-container` / `--warning-container-foreground` (adaptif Light & Dark)
- `--destructive-container` / `--destructive-container-foreground` (adaptif Light & Dark)
- `--bubble-outgoing` / `--bubble-outgoing-foreground` / `--bubble-outgoing-border` (bubble pesan keluar bernuansa indigo lembut)
- `--surface-dim`, `--surface-bright`, `--surface-container-lowest`, `--surface-container-low`, `--surface-container`, `--surface-container-high`, `--surface-container-highest`, `--outline`

> [!IMPORTANT]
> Gunakan `--brand` (`bg-brand`, `text-brand`, `bg-brand-container`, `text-brand-container-foreground`) untuk warna aksen indigo `#6E6CD8`, bukan `--accent`. Variabel `--accent` pada `shadcn-svelte` dikhususkan untuk subtle hover wash (`#E4E5DD` / `#2E2F2C`).

---

## 3. Tipografi (Typography System)

### 3.1 Font Families

Dimuat melalui Google Fonts di [src/app.html](file:///home/billy/Project/Chat-Bre/src/app.html):

| Role | Token CSS | Font Stack | Weight | Kegunaan |
| --- | --- | --- | --- | --- |
| Display / Headline | `--font-display`, `--font-headline`, `--font-heading` | `"Alata", sans-serif` | `400` saja | Judul halaman (`Kotak Masuk`, `Kontak`, dll.), nama aplikasi (`Chat Bre`), nama profil hero |
| UI / Body / Label | `--font-sans`, `--font-title`, `--font-body`, `--font-label` | `"Instrument Sans", sans-serif` | `400`, `500`, `600`, `700` | Judul kartu, isi chat, label form, tombol, tab, badge, tabel |
| Monospace | `--font-mono` | `"Spline Sans Mono", monospace` | `400`, `500` | Timestamp (`10:42`), nomor telepon (`+62 812-...`), slash command (`/salam`) — selalu kombinasikan dengan `tabular-nums` |

### 3.2 Type Scale (`@utility type-*`)

Di Tailwind v4 + `shadcn-svelte`, gunakan utility **`type-*`** (bukan `--text-*`) agar tidak bertabrakan dengan resolusi kelas warna teks di `cn()`.

| Utility Class | Font Family | Size | Line Height | Letter Spacing | Weight | Contoh Penggunaan |
| --- | --- | --- | --- | --- | --- | --- |
| `type-display-lg` | Alata | `36px` | `44px` | `-0.5px` | `400` | Hero / Display desktop |
| `type-display-lg-mobile` | Alata | `28px` | `36px` | `-0.25px` | `400` | Hero / Display mobile |
| `type-headline-lg` | Alata | `24px` | `32px` | `-0.2px` | `400` | Judul section besar |
| `type-headline-md` | Alata | `20px` | `28px` | `-0.1px` | `400` | Judul halaman / section (`<h1>`), nama di Profile card |
| `type-title-lg` | Instrument Sans | `18px` | `24px` | `0px` | `600` | Judul kartu/section, nama kontak aktif di chat header, KPI angka |
| `type-title-md` | Instrument Sans | `15px` | `22px` | `0px` | `600` | Nama pengirim di list chat, judul template, nama di tabel |
| `type-body-lg` | Instrument Sans | `15px` | `22px` | `0px` | `400` | Paragraf utama / teks besar |
| `type-body-md` | Instrument Sans | `14px` | `20px` | `0px` | `400` | Isi pesan chat, teks input, isi sel tabel |
| `type-body-sm` | Instrument Sans | `13px` | `18px` | `0px` | `400` | Preview pesan (1 baris `truncate`), subjudul, email, deskripsi template/pengaturan |
| `type-label-lg` | Instrument Sans | `14px` | `20px` | `0px` | `600` | Label tombol CTA primer, judul baris pengaturan, avatar inisial besar |
| `type-label-md` | Instrument Sans | `12px` | `16px` | `0.1px` | `600` | Label form, tombol sekunder, header kolom tabel, label tab, avatar fallback |
| `type-label-sm` | Instrument Sans | `11px` | `14px` | `0.2px` | `500` | Pill badge (kanal, status, counter), label metrik kecil |
| `type-mono-sm` | Spline Sans Mono | `12px` | `16px` | `0px` | `400` | Timestamp, nomor telepon, slash command `/salam` (`tabular-nums`) |

> \*Catatan: Jangan pernah memberi `font-bold` atau `font-semibold` pada teks ber-font `Alata`.

---

## 4. Bentuk, Radius & Elevasi

### 4.1 Border Radius Scale (Pinned di `@theme inline`)

| Token / Kelas | Nilai | Penggunaan |
| --- | --- | --- |
| `rounded-sm` | `6px` | Sudut ekor chat bubble (`rounded-bl-sm` pesan masuk, `rounded-br-sm` pesan keluar) |
| `rounded-default` (`--radius`) | `10px` | Checkbox, elemen mikro |
| `rounded-md` | `12px` | Input form, select, panel dalam kartu, tile metrik, context card pesanan |
| `rounded-lg` | `20px` | Kartu utama (template, team, pengaturan, profil), container tabel, chat room pane, item percakapan, chat bubble |
| `rounded-xl` | `24px` | Main Workspace Card (`<main>`) |
| `rounded-2xl` | `24px` | Dialog / modal / overlay besar |
| `rounded-full` | `9999px` | **Seluruh button, search input, chat composer, tabs track & trigger, badge/chip, avatar, sidebar rail button, vertical theme toggle** |

### 4.2 Elevasi & Border

- **Tanpa Drop Shadow**: Semua `--shadow-*` diset ke `0 0 #0000` (flat).
- **Hierarki Kedalaman (3 Lapisan Utama)**:
  1. **Lapisan 0 — App Floor (`bg-background`)**: `#ECEDE6` (light) / `#141514` (dark) — latar halaman & sidebar rail.
  2. **Lapisan 1 — Workspace Shell (`bg-surface`)**: `#F4F5EF` (light) / `#181918` (dark), `rounded-xl` (`24px`), `border border-border`.
  3. **Lapisan 2 — Content Cards & Active Surfaces (`bg-card`)**: `#FFFFFF` (light) / `#1F201E` (dark), `rounded-lg` (`20px`), `border border-border`.
  4. **Lapisan 3 — Nested Recessed Tiles / Inputs (`bg-muted`)**: `#F7F8F3` (light) / `#1B1C1A` (dark), `rounded-md` (`12px`), `border border-border`.
- **Border Hairline**: `1px solid var(--border)` (`#E1E2DA` light / `#2D2E2B` dark).
- **Active Item Highlight**: Pada item percakapan yang sedang dipilih, gunakan fill aksen indigo lembut tanpa border (`bg-conversation-active`: `#E4E2FA` di Light, `#23223D` di Dark), dengan avatar & badge `brand` di dalamnya naik ke `bg-conversation-active-avatar` (`#FFFFFF` di Light, `#34325E` di Dark) agar tidak menyatu dengan latar kartu. Item idle transparan (`bg-transparent hover:bg-surface-bright/55`).

---

## 5. Spasi, Motion & Focus

### 5.1 Spacing Tokens

| Token | Nilai | Kegunaan |
| --- | --- | --- |
| `gutter-xs` | `4px` | Padding dalam tab track, jarak elemen mikro |
| `gutter-sm` | `8px` | Margin luar wrapper `<main>` (`py-gutter-sm pr-gutter-sm`), padding `<main>` Kotak Masuk (`p-gutter-sm`), padding composer (`p-gutter-sm`), gap item nav rail |
| `gutter-md` | `12px` | Jarak antar panel Kotak Masuk (`gap-gutter-md`), padding vertikal sidebar (`py-gutter-md`), gap antar bubble pesan, gap field form |
| `gutter-lg` | `16px` | Padding `<main>` halaman non-chat (`p-gutter-lg`), padding thread pesan & header chat (`p-gutter-lg` / `px-gutter-lg`), padding sel tabel horizontal (`px-4`) |
| `gutter-xl` | `24px` | Padding kartu standar (`p-6`), gap grid kartu halaman non-chat |
| `section` | `32px` | Jarak antar blok halaman besar |
| `page-margin` | `20px` | Margin tepi halaman (opsional untuk halaman standalone) |

### 5.2 Motion & Transitions

| Token | Duration | Easing | Penggunaan |
| --- | --- | --- | --- |
| `state-change` | `120ms` | `ease-out` | Perubahan warna hover/active, pergantian tab, toggle dark/light mode |
| `surface-enter` | `200ms` | `cubic-bezier(0.2, 0, 0, 1)` | Munculnya modal/dialog, popover, sheet, dropdown |

### 5.3 Focus State

- **Elemen Aksi (Button, Link, Tab, Switch, Rail Item)**: `focus-visible` memakai solid outline `2px solid var(--ring)` dengan `outline-offset: 2px`.
- **Field Input (Input, Select, Textarea)**: `focus` memakai `border-primary ring-1 ring-primary` (tanpa glow lebar).

---

## 6. Ikonografi — Wajib `@iconify/svelte`

> [!IMPORTANT]
> Proyek ini **hanya menggunakan `@iconify/svelte`** (sudah terpasang di `package.json`). Jangan mengimpor Google Material Symbols font CSS dan jangan menginstal `@lucide/svelte` atau library ikon lain.

Gunakan koleksi **`material-symbols`** dari Iconify agar bentuk visual sama persis dengan `design.html`:

```svelte
<script lang="ts">
  import Icon from '@iconify/svelte';
</script>

<!-- Contoh: idle vs aktif (filled) -->
<Icon icon="material-symbols:inbox-outline" class="size-5" aria-hidden="true" />
<Icon icon="material-symbols:inbox" class="size-5" aria-hidden="true" />
```

### Tabel Mapping Ikon (`design.html` → `@iconify/svelte`)

| Material Symbol (`design.html`) | Iconify ID (Outline / Default) | Iconify ID (Filled / Active) | Konteks Penggunaan |
| --- | --- | --- | --- |
| `forum` | `material-symbols:forum-outline` | `material-symbols:forum` | Logo aplikasi di sidebar rail |
| `inbox` | `material-symbols:inbox-outline` | `material-symbols:inbox` | Menu Kotak Masuk |
| `contacts` | `material-symbols:contacts-outline` | `material-symbols:contacts` | Menu Kontak |
| `quick_phrases` | `material-symbols:quick-phrases-outline` | `material-symbols:quick-phrases` | Menu Template Pesan & tombol sisip template |
| `groups` | `material-symbols:groups-outline` | `material-symbols:groups` | Menu Team |
| `manage_accounts` | `material-symbols:manage-accounts-outline` | `material-symbols:manage-accounts` | Menu Pengguna |
| `settings` | `material-symbols:settings-outline` | `material-symbols:settings` | Menu Pengaturan (footer rail) |
| `dark_mode` | `material-symbols:dark-mode-outline` | `material-symbols:dark-mode` | Toggle tema gelap |
| `light_mode` | `material-symbols:light-mode-outline` | `material-symbols:light-mode` | Toggle tema terang |
| `person` | `material-symbols:person-outline` | `material-symbols:person` | Menu Profil Saya di dropdown profil sidebar |
| `logout` | `material-symbols:logout` | — | Aksi Keluar di dropdown profil sidebar |
| `arrow_back` | `material-symbols:arrow-back` | — | Tombol kembali ke daftar percakapan pada layar mobile (`< lg`) |
| `replay` | `material-symbols:replay` | — | Aksi Buka Kembali percakapan yang sudah selesai |
| `check` | `material-symbols:check` | — | Indikator item terpilih pada dropdown/radio |
| `search` | `material-symbols:search` | — | Ikon input pencarian kotak masuk |
| `tune` | `material-symbols:tune` | — | Tombol filter kotak masuk |
| `person_add` | `material-symbols:person-add-outline` | — | Alihkan chat, Tambah Kontak, Undang Pengguna |
| `check_circle` | `material-symbols:check-circle-outline` | `material-symbols:check-circle` | Tandai Selesai percakapan |
| `inventory_2` | `material-symbols:inventory-2-outline` | — | Ikon kartu konteks pesanan dalam chat |
| `done_all` | `material-symbols:done-all` | — | Status pesan dibaca (berwarna `text-brand`) |
| `attach_file` | `material-symbols:attach-file` | — | Lampirkan file di composer |
| `send` | `material-symbols:send-outline` | `material-symbols:send` | Tombol Kirim pesan |
| `upload_file` | `material-symbols:upload-file-outline` | — | Impor CSV di Kontak |
| `chat` | `material-symbols:chat-outline` | — | Aksi Buka Chat & ikon kanal WhatsApp |
| `add_circle` | `material-symbols:add-circle-outline` | — | Buat Template |
| `content_copy` | `material-symbols:content-copy-outline` | — | Salin template |
| `edit` | `material-symbols:edit-outline` | — | Ubah template |
| `save` | `material-symbols:save-outline` | — | Simpan Perubahan / Simpan Profil |
| `photo_camera` | `material-symbols:photo-camera-outline` | — | Ikon kanal Instagram Direct |
| `language` | `material-symbols:language` | — | Ikon kanal Web Chat Widget |
| `group_add` | `material-symbols:group-add-outline` | — | Buat Team |
| `support_agent` | `material-symbols:support-agent` | — | Ikon Team Customer Support |
| `storefront` | `material-symbols:storefront-outline` | — | Ikon Team Sales & Penawaran |
| `receipt_long` | `material-symbols:receipt-long-outline` | — | Ikon Team Billing & Finance |
| `engineering` | `material-symbols:engineering-outline` | — | Ikon Team Teknis & Eskalasi |

> **Ukuran standar ikon**:
> - Dalam tombol kecil/tabel (`body-lg`): `size-[15px]` / `size-4`
> - Dalam tombol default & search (`title-md`): `size-4` (`16px`)
> - Dalam sidebar rail, avatar badge, header (`title-lg`): `size-[18px]`–`size-5` (`18px`–`20px`)

---

## 7. Arsitektur Layout & 7 Halaman Utama

### 7.1 App Shell Persisten

```text
┌──────┬────────────────────────────────────────────────────────────────┐
│ Rail │  Main Workspace Card (bg-surface, rounded-xl, border, h-full)  │
│ 64px │                                                                │
│      │                                                                │
│ Logo │                                                                │
│ Nav  │  [Konten spesifik halaman — viewport-locked h-dvh]             │
│      │                                                                │
│ Dark │                                                                │
│ Gear │                                                                │
│ User │                                                                │
└──────┴────────────────────────────────────────────────────────────────┘
```

- **Tanpa Top Header**: Top Header (nama aplikasi, page title, notifikasi) dihilangkan agar ruang kerja vertikal maksimal; judul halaman tetap ditampilkan di `<title>` tab browser.
- **Persistent Left Sidebar Rail (`w-14` / `56px`, `py-gutter-md`)**:
  - Atas: Logo bundar `size-10 rounded-full bg-sidebar-primary text-sidebar-primary-foreground`, diikuti `<nav>` vertikal (`gap-1`) berisi 5 item bulat `size-10 rounded-full` dengan ikon `size-4` (aktif: `bg-sidebar-active text-sidebar-active-foreground border border-sidebar-active-border` — `#D6D3FA` / `#2B287C` / `#ADA9EE` di Light dan `#262542` / `#C9C8F9` / `#3A3868` di Dark; idle: transparan `hover:bg-sidebar-accent`; Kotak Masuk + unread dot `size-2.5 bg-brand`, Kontak, Template Pesan, Team, Pengguna). Label tersedia melalui tooltip saat hover/fokus.
  - Bawah: **Vertical Slide Theme Toggle** (`p-1 rounded-full bg-surface-container-lowest border border-sidebar-border`, 2 pill bundar `size-8` untuk `dark_mode` & `light_mode` dengan highlight tonal `bg-surface-container-highest` yang terhubung ke `mode-watcher`), tombol **Pengaturan** (`size-10 rounded-full`, gaya aktif/idle senada nav utama), dan **Avatar Profil** (`size-10 rounded-full` dengan status dot `bg-success` + `DropdownMenu` ke `/profile`, `/pengaturan`, dan `Keluar`) tepat di bawah Pengaturan.
- **Main Workspace Card (`<main>`)**:
  - Terkunci dalam `h-dvh overflow-hidden` dengan wrapper luar ringkas (`py-gutter-sm pr-gutter-sm`): `flex min-h-0 flex-1 flex-col bg-surface rounded-xl border border-border`.
  - Padding & scroll: `overflow-hidden p-gutter-sm` khusus **Kotak Masuk** (scroll internal hanya di daftar percakapan & thread pesan), `overflow-y-auto p-gutter-lg` untuk halaman lain.
  - Scrollbar halus: `scrollbar-width: thin; scrollbar-color: var(--border) transparent;`.

### 7.2 Ringkasan Layout per Halaman

- **Header halaman workspace non-chat** dibuat ringkas dengan jarak vertikal dan ukuran judul yang proporsional. Aksi primer di sisi kanan hanya menampilkan ikon Material Symbols, dengan `aria-label`/`title` dan tooltip saat hover atau fokus.

1. **Kotak Masuk (`/`)**: Grid 2-pane proporsi `lg:grid-cols-[minmax(260px,4fr)_11fr]` (`4/15` daftar percakapan + `11/15` ruang obrolan aktif) dengan jarak antar panel `gap-gutter-md` (`12px`). Pada layar `< lg` menggunakan pola master-detail penuh (daftar percakapan ↔ ruang obrolan dengan tombol kembali `arrow_back`).
   - **Layout ringkas & Detail Kontak (Kotak Masuk dan Percakapan)**: Pertahankan daftar percakapan ringkas; pada `xl`, tombol ikon detail kontak di header chat membuka atau menutup `ConversationDetailsPanel` di sisi kanan (default tertutup, track `260px` saat terbuka dan tidak ada track kanan saat tertutup). Panel detail yang sama digunakan pada halaman Percakapan; perilaku master-detail mobile tetap dipertahankan. Header panel detail, scope, daftar percakapan, dan chat memakai tinggi minimum `57px` agar garis bawah sejajar. Rail scope di halaman Percakapan selebar `56px` pada desktop, menampilkan ikon saja dengan label tooltip.
   - **Panel Kiri (`ConversationList`)**:
     - Bar pencarian & filter (`min-h-[57px] border-b border-border` — sejajar dengan garis bawah header ruang obrolan): search pill (`h-11 rounded-full`) + tombol filter bulat (`size-11`, `DropdownMenu.RadioGroup`).
     - Daftar percakapan di bawah sekat (`pt-gutter-sm`, scroll vertikal independen `overflow-y-auto`, `gap-1.5`): kartu ringkas tanpa border (`rounded-lg p-2 gap-2`), aktif: `bg-conversation-active` dengan avatar & badge `brand` memakai `bg-conversation-active-avatar`, idle: `bg-transparent hover:bg-surface-bright/55`; avatar `size-9`, preview pesan **1 baris (`truncate` → `...`)**, badge kanal & unread/status.
   - **Panel Kanan (`ChatRoom`, `bg-card rounded-lg border overflow-hidden`)**:
     - **Chat Header** (`min-h-[57px] px-gutter-lg py-1.5 border-b` — sejajar dengan sekat panel kiri): avatar `size-10` + online dot + nama + badge kanal/status + nomor telepon dan ikon tim/penugasan dengan tooltip + tombol aksi ikon **Alihkan**, **Tandai Selesai / Buka Kembali**, dan toggle detail kontak (tersedia pada `xl`).
     - **Thread Pesan** (scroll vertikal independen `flex-1 min-h-0 overflow-y-auto p-gutter-lg gap-gutter-md`): date pill (`Badge variant="muted"`), **pesan masuk tanpa avatar** (`bg-muted rounded-lg rounded-bl-sm border px-3 py-2.5` + opsional context card pesanan `rounded-md bg-card p-2`), **pesan keluar dengan avatar agen pembalas** (`bg-bubble-outgoing text-bubble-outgoing-foreground border border-bubble-outgoing-border rounded-lg rounded-br-sm px-3 py-2.5`, timestamp `type-mono-sm` + `done_all`, diikuti `Avatar size-7` agen yang membalas + `Tooltip` nama agen).
     - **Composer Footer** (`bg-muted border-t p-gutter-sm`, tanpa baris chip `Template cepat:`): pill input form (`rounded-full bg-card p-1.5`) berisi tombol lampiran (`attach_file`), dropdown sisip template (`quick_phrases`), input borderless, dan tombol `Kirim`.
2. **Kontak (`/kontak`)**: Action bar (pill filter tabs: Semua Kontak / VIP / Prospek + tombol Impor CSV & Tambah Kontak) → Data Table Card (`bg-card rounded-lg border`, header `bg-muted`, baris hover `bg-muted`, aksi pill `Buka Chat`).
3. **Template Pesan (`/template`)**: Action bar (tabs: Semua / Pengiriman / Pembayaran + tombol Buat Template) → Grid 3 kolom (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6`). Setiap kartu (`bg-card rounded-lg border p-6`): badge slash command `type-mono-sm` + badge jumlah pakai, judul + body, footer 2 kolom tombol `Salin` (secondary) & `Ubah` (primary).
4. **Pengaturan (`/pengaturan`)**: Action bar (tabs: Umum / Kanal & Integrasi / Notifikasi + tombol Simpan Perubahan) → Grid 2 kolom (`lg:col-span-6` masing-masing). Kiri: kartu Identitas Workspace (Input & Select `rounded-md bg-muted`) + kartu Otomatisasi & Jam Kerja (toggle/checkbox rows `rounded-md bg-muted`). Kanan: kartu Kanal Terhubung (WhatsApp Business API, Instagram Direct, Web Chat Widget).
5. **Profile (`/profile`)**: Grid 12 kolom (`lg:col-span-4` kartu identitas: avatar editable `size-24`, nama `type-headline-md`, peran, badge Online, 3 tile KPI `Selesai / Rating / Respon`; `lg:col-span-8` form Informasi Pribadi 2 kolom + kartu Keamanan Akun 2FA).
6. **Team (`/team`)**: Action bar (tabs: Semua Team / Routing Otomatis + tombol Buat Team) → Grid 2 kolom kartu Team (`bg-card rounded-lg border p-6`) berisi ikon tim bulat, deskripsi, badge routing (`Round-Robin` / `Manual`), 2 tile statistik (`Anggota Online`, `Obrolan Aktif`), avatar stack overlap (`-space-x-2 ring-2 ring-card`), dan tombol `Kelola Team`.
7. **Pengguna (`/pengguna`)**: Action bar (tabs: Semua / Admin / Agen + tombol Undang Pengguna) → Data Table Card (kolom Pengguna, Peran, Team, Status, Aksi `Atur Peran`).
8. **Autentikasi (`/auth/login`, `/auth/otp`, `/auth/forgot-password`, `/auth/new-password`)**: Memakai layout standalone tanpa sidebar rail (`src/routes/auth/+layout.svelte`) di dalam shell `bg-surface rounded-xl border` dengan top bar ringkas (logo `Chat Bre` + toggle tema gelap/terang) dan grid 2-kolom pada layar desktop (kiri: panel preview omnichannel `bg-muted`, kanan: kartu form `bg-card`):
   - **Masuk (`/auth/login`)**: Input email kerja & kata sandi (toggle visibilitas), checkbox *Ingat sesi*, link *Lupa kata sandi?*, tombol CTA primer `Masuk`, dan opsi cepat `Masuk dengan Kode OTP`.
   - **Verifikasi OTP (`/auth/otp`)**: `InputOTP` 6 digit (3 + separator + 3) berbasis `bits-ui` dengan `font-mono tabular-nums`, dukungan *paste* otomatis, validasi, dan timer hitung mundur kirim ulang kode.
   - **Lupa Kata Sandi (`/auth/forgot-password`)**: Alur 2 langkah (input email kerja terdaftar → status konfirmasi terkirim dengan tombol langsung ke `/auth/otp?flow=reset` & tombol kirim ulang ber-timer).
   - **Kata Sandi Baru (`/auth/new-password`)**: Input kata sandi baru & konfirmasi (toggle visibilitas), indikator kekuatan sandi 4 segmen + checklist syarat real-time, lalu redirect ke `/auth/login?status=reset-success`.

---

## 8. Resep Komponen & Integrasi `shadcn-svelte`

Style base `shadcn-svelte` yang dipilih: **`maia`** (rounded & breathable, paling cocok dengan kontrol `h-9`–`h-11`, kartu `20px`, dan padding lega), dikustomisasi penuh melalui token di [src/routes/layout.css](file:///home/billy/Project/Chat-Bre/src/routes/layout.css).

| Pola di `design.html` | Target `shadcn-svelte` | Aturan Styling Utama |
| --- | --- | --- |
| Primary CTA (`button-primary`, `button-with-icon`) | `Button` (`variant="default"`) | `rounded-full bg-primary text-primary-foreground hover:bg-primary-hover px-4 h-10` |
| Secondary CTA (`button-secondary`) | `Button` (`variant="secondary"` / `variant="outline"`) | `rounded-full bg-secondary text-secondary-foreground border border-border hover:bg-accent` |
| Icon Button (`button-icon`) | `Button` (`variant="outline" size="icon"`) | `rounded-full bg-card border-border hover:bg-secondary` (`size-9` header, `size-11` search filter/rail) |
| Search Input (`input-field-icon`) | `InputGroup` / `Input` | `h-11 rounded-full bg-card border-border` |
| Form Input & Select | `Input`, `Select`, `Field` | `h-10.5 rounded-md bg-muted border-border focus:border-primary focus:ring-1 focus:ring-primary` |
| Horizontal Filter Tabs (`tabs-horizontal`) | `Tabs.List` + `Tabs.Trigger` | Track: `p-1 rounded-full bg-secondary`; Trigger aktif: `rounded-full bg-card text-foreground`; Counter badge di dalam trigger |
| Status & Channel Pills | `Badge` | `rounded-full type-label-sm px-2 py-0.5` dengan varian semantik: `default`, `secondary`, `muted`, `brand`, `success`, `warning`, `destructive`, `outline` |
| Unread / Notification Dot (`badge-dot`) | `span` / `Badge` dot | `size-2.5 rounded-full bg-brand ring-2 ring-card` (atau `ring-primary` jika di atas tombol aktif) |
| Avatar & Initials | `Avatar.Root` + `Avatar.Image` + `Avatar.Fallback` | `rounded-full`, fallback `bg-brand-container text-brand-container-foreground type-label-md` |
| Cards (`article`, `section`) | `Card.Root` | `bg-card rounded-lg border border-border shadow-none` |
| Data Tables | `Table` | Dibungkus `bg-card rounded-lg border border-border overflow-hidden`, `thead` `bg-muted`, row hover `hover:bg-muted` |
| Dark/Light Mode | `ModeWatcher` (`mode-watcher`) | Toggle class `.dark` pada `<html>`, tersinkronisasi dengan Vertical Slide Toggle di footer sidebar |

---

## 9. Do's & Don'ts

### Do's
- **Gunakan token semantik** (`bg-background`, `bg-surface`, `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `border-border`) — otomatis beradaptasi antara Light & Dark Mode tanpa menulis `dark:` manual.
- **Gunakan `@iconify/svelte`** (`material-symbols:*`) untuk semua ikon; gunakan varian filled (tanpa `-outline`) untuk state aktif navigasi.
- **Gunakan `tabular-nums`** dan `type-mono-sm` untuk seluruh angka waktu, nomor telepon, counter, dan metrik.
- **Gunakan `flex` + `gap-*`** (jangan `space-y-*` / `space-x-*`) dan `size-*` untuk dimensi persegi.
- **Gunakan `cn()`** dari `#lib/utils` untuk penggabungan kelas kondisional.

### Don'ts
- **Jangan gunakan `box-shadow` / `shadow-*`** pada kartu, tombol, atau input — sistem desain ini murni flat hairline + tonal elevation.
- **Jangan gunakan warna neon/oversaturated** untuk tombol CTA utama — selalu gunakan token `--primary` (`#5654C4` Light / `#5D5BC9` Dark) agar tetap adem di mata.
- **Jangan menebalkan font `Alata`** (`font-bold` / `font-semibold` dilarang pada `type-display-*` dan `type-headline-*`).
- **Jangan gunakan `--text-*`** di `@theme` untuk custom type scale — selalu pakai `@utility type-*`.
- **Jangan gunakan library ikon selain `@iconify/svelte`** dan jangan mengimpor stylesheet Google Material Symbols.
- **Jangan gunakan sudut kotak (`rounded-sm` / `rounded-none`)** untuk tombol, badge, atau tab — kontrol interaktif selalu `rounded-full` (kecuali input/select form `rounded-md` dan ekor chat bubble `rounded-bl-sm`/`rounded-br-sm`).
