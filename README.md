<div align="center">

# VerifyPC — Real-Time PC Diagnostics &amp; Verified Reports

**One-click browser diagnostics for laptops and PCs featuring real-time acoustic loopback, refresh-rate detection, live trackpad &amp; keyboard checks, storage/stress benchmarks, fixed system IDs, immutable Supabase reports, and scannable QR proof.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue.svg?logo=typescript)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61dafb.svg?logo=react)](https://react.dev/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-v4-38bdf8.svg?logo=tailwindcss)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-6-646cff.svg?logo=vite)](https://vitejs.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ecf8e.svg?logo=supabase)](https://supabase.com/)

### Live: [verify-pc.vercel.app](https://verify-pc.vercel.app)

</div>

---

## What it is

Buying a second-hand laptop or checking your own machine usually means juggling 6–8 ad-ridden websites for mic, camera, screen, keyboard, speakers, and ping — with no clean proof you can share afterwards.

**VerifyPC** puts the entire inspection into one fast, zero-login browser flow:
1. Click **Run Check** to execute **10 real-time hardware diagnostics** with live animated visual feedback.
2. Generate an **immutable, read-only cloud report** (`VPC-XXXX-XXXX`) stamped with a **fixed System ID** (`SYS-XXXX-XXXX`), public IP, timestamp, **SHA-256 tamper-check hash**, and a **scannable QR code**.
3. Open any shared link or scan the QR from a phone to view the exact stored report — **strictly read-only**, plus automatic per-PC history fetched from Postgres.

---

## Features

**10-Step Real-Time Diagnostic Pipeline**
- **Network & Latency:** 5 live round-trip probes measuring real ping and jitter.
- **Display, Refresh Rate & Pixels:** Real `requestAnimationFrame` Hz detector (`60 / 90 / 120 / 144 Hz`+) with a 6-color uniformity/bleed/banding sweep and fullscreen option.
- **Speakers & Distortion Sweep:** Left, Right, Stereo, and a `60 Hz → 4 kHz` sweep generated live via the Web Audio API.
- **Microphone Acoustic Loopback:** Disables echo cancellation and noise suppression so the mic genuinely listens to speaker output, rendering a center-mirrored 30-band FFT spectrum. Honestly flags **No sound detected** if silent.
- **Camera Sensor Check:** Live video preview with real pixel luminance and contrast variance analysis to detect blocked or dark lenses.
- **Keyboard Verification:** Guided real-press test across all 27 primary keys (`Q–P`, `A–L`, `Z–M`, `Space`), auto-advancing when complete with a **Mark issue** fallback for dead switches.
- **Trackpad & Mouse:** Live cursor trail pad verifying Left Click, Right Click, Double Click, and Scroll Wheel with a **Mark issue** fallback.
- **Storage Speed:** 2 MB binary write/read latency probe inside IndexedDB (`ms` and estimated `MB/s`).
- **CPU / GPU Stress & Drain:** 6-second real-time compute and frame-rate benchmark tracking live FPS, avg/min FPS, ops/sec, and battery `%` drain.
- **Battery & Hardware Specs:** Auto-detects OS, browser, CPU threads, approximate RAM, WebGL GPU renderer, display/HDR support, and battery status.

**Tamper-Evident Reports & Per-PC History**
- **Fixed System ID (`SYS-XXXX-XXXX`):** Deterministically derived from stable hardware attributes so repeated runs on the same PC share the same identifier.
- **Report ID (`VPC-XXXX-XXXX`) & SHA-256 Integrity Hash:** Covers all 10 results, hardware specs, timestamp, and public IP.
- **Immutable Storage (Supabase Postgres):** Row-Level Security permits only `SELECT` and `INSERT` — **no `UPDATE` or `DELETE` policies**, ensuring shared reports cannot be edited.
- **Scannable QR & PNG Export:** High-contrast blue-on-white QR encoding the clean short URL (`?report=VPC-XXXX-XXXX`), plus one-click PNG report download and native Share button.

---

## Tech Stack

- **Frontend:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4
- **Diagnostics:** Web Audio API, MediaDevices API, WebGL Debug Renderer Info, IndexedDB, Web Crypto (`SHA-256`), `requestAnimationFrame`
- **Database:** Supabase Postgres with immutable Row-Level Security
- **Utilities:** `qrcode`, `html-to-image`, `lucide-react`
- **Hosting:** Vercel

---

## Local Development

```bash
git clone https://github.com/ahlawatansh/verify-pc.git
cd verify-pc
npm install
```

Create a `.env` file with your Supabase project credentials:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-key
```

Run the development server or production build:

```bash
npm run dev
npm run typecheck && npm run build
```

---

## Supabase Schema

```sql
create table if not exists public.reports (
  id text primary key,
  device_id text not null,
  score integer not null check (score >= 0 and score <= 100),
  results jsonb not null,
  stats jsonb,
  public_ip text,
  integrity_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_device_created
  on public.reports (device_id, created_at desc);

alter table public.reports enable row level security;

create policy "Public read reports"
  on public.reports for select to anon, authenticated using (true);

create policy "Public insert reports"
  on public.reports for insert to anon, authenticated with check (true);
```
