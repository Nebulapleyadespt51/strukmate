# StrukMate — AI Receipt Analyzer, Fair Split Bill & Daily Budget Coach

**StrukMate** adalah aplikasi web berbasis kecerdasan buatan (**Google AI Studio / Gemini 2.5 Flash**) yang membantu menyelesaikan masalah manajemen keuangan harian dan *split bill* secara praktis, transparan, dan adil.

> Dibangun untuk Mini Hackathon **Everyday Problem Solver with AI** — terintegrasi dengan **Google AI Studio** dan di-deploy secara publik di **Google Cloud Run**.

![StrukMate Home Dashboard](docs/dashboard-home.png)

---

## Problem Statement
Setiap hari, banyak orang (mahasiswa, pekerja kantoran, maupun keluarga) kesulitan mencatat pengeluaran dari struk belanja kertas serta sering repot menghitung *split bill* saat makan bersama—terutama ketika ada item yang di-*sharing*, pajak (PB1/PPN), *service charge*, dan diskon promo yang harus dibagi secara adil.

## Solution & Key Features
**StrukMate** mengubah foto struk belanja menjadi data pengeluaran terstruktur dalam hitungan detik:

1. **Multimodal Receipt Scanner (Google AI Studio — Gemini 2.5 Flash):** Upload foto struk atau gunakan kamera HP (atau coba 3 tombol **Struk Demo 1-Klik** langsung di dashboard).
2. **Structured Outputs (`responseSchema`):** Gemini mengekstrak nama merchant, tanggal, kategori, daftar item lengkap dengan tag (*Pokok*, *Minuman*, *Cemilan*, *Konsumtif*), pajak, *service charge*, diskon, hingga skor efisiensi budget dalam format JSON tervalidasi.
3. **Fair Proportional Split Bill + WhatsApp Export:** Assign siapa memesan apa (termasuk item *sharing*), hitung pajak/service/diskon secara proporsional, lalu salin ringkasan rapi siap kirim ke grup WhatsApp.
4. **AI Saving Tips & Live Budget Coach:** Dapatkan 3 saran penghematan konkret berdasarkan item pada struk, plus fitur tanya jawab langsung dengan Gemini Budget Coach.
5. **Tanpa Login / Paywall:** Langsung dapat diakses oleh siapa saja dan dewan juri tanpa autentikasi rumit.

---

## Technical Stack
- **AI Model & Configuration:** Google AI Studio (`@google/genai`, model `gemini-2.5-flash`) dengan **Multimodal Vision**, **System Instructions**, dan **Structured Outputs (`responseSchema`)**.
- **Frontend:** React 19, Vite, Tailwind CSS v4, Lucide Icons.
- **Backend:** Node.js + Express (single-container full-stack).
- **Deployment & Hosting:** Docker + **Google Cloud Run** (`PORT=8080`).

---

## Menjalankan Secara Lokal

```bash
git clone https://github.com/<username>/strukmate.git
cd strukmate
npm install
cp .env.example .env
# Isi GEMINI_API_KEY di file .env (dapatkan di https://aistudio.google.com/apikey)
npm run build
npm start
```

Buka `http://localhost:8080`.

---

## Deploy ke Google Cloud Run (1 Perintah via Cloud Shell)

```bash
gcloud run deploy strukmate \
  --source . \
  --region asia-southeast2 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY="YOUR_GOOGLE_AI_STUDIO_API_KEY"
```

---

## Lisensi
Proyek ini berlisensi **MIT License** — bebas digunakan, dimodifikasi, dan dikembangkan sebagai proyek *open-source*.
