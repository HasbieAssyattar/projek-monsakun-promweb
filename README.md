# Web Pembelajaran MONSAKUN (Problem-Posing Math)

> **Status Proyek:** Perencanaan / Inisiasi  
> **Target:** Aplikasi Web Edukasi Matematika Interaktif berbasis *Problem Posing*  
> **Syarat Wajib:** Frontend menggunakan **JavaScript Framework** & Akses Data melalui **Backend API (Node.js atau FastAPI)**

---

## 1. Ringkasan Produk (Product Overview)

**Monsakun** adalah media pembelajaran matematika interaktif di mana siswa belajar **menyusun soal cerita matematika sendiri** (*Problem Posing*) menggunakan potongan kartu kalimat, bukan sekadar menjawab soal.

Berdasarkan **Triplet Structure Model**, satu soal cerita matematika tersusun dari **3 kartu kalimat** yang saling berkaitan secara logika dan angka, sesuai dengan target operasi hitung yang diminta (misalnya `5 + 3 = ?`).

### Tujuan Proyek
- Membantu siswa memahami struktur logika soal cerita matematika secara visual dan interaktif.
- Memberikan umpan balik otomatis (*instant feedback*) terhadap susunan soal siswa melalui validasi API.
- Menyimpan data soal dan riwayat pengerjaan siswa secara terpusat di database melalui backend.

---

## 2. Target Pengguna

1. **Siswa (Pengguna Utama):** Memilih level, menyusun 3 kartu kalimat menjadi soal cerita yang valid, dan mengecek kebenarannya.
2. **Guru / Admin (Fase Lanjutan):** Menambahkan/mengedit paket soal dan melihat rekap log pengerjaan siswa.

---

## 3. Konsep Inti Monsakun (Alur Belajar)

1. **Target Soal:** Sistem menampilkan target operasi hitung, misalnya: *"Susun soal cerita untuk kalimat matematika `5 + 3 = ?`"*.
2. **Area Kartu (*Card Pool*):** Menampilkan 5–6 kartu kalimat dari API, termasuk **kartu pengecoh (*dummy cards*)** yang angka, objek, atau konteksnya tidak sesuai.
3. **Area Penyusunan (3 Slot Triplet):** Siswa memilih dan menyusun **3 kartu** ke dalam slot:
   - **Slot 1 (Keadaan Awal):** *"Ani memiliki 5 buah apel."*
   - **Slot 2 (Perubahan/Relasi):** *"Budi memberi Ani 3 buah apel lagi."*
   - **Slot 3 (Pertanyaan):** *"Berapa jumlah apel Ani sekarang?"*
4. **Diagnosis Otomatis (via API):** Saat tombol **"Cek Jawaban"** ditekan, frontend mengirim 3 ID kartu ke backend untuk divalidasi kesesuaian struktur dan target operasinya.
5. **Umpan Balik (*Feedback*):** Backend mengembalikan hasil (Benar / Salah) beserta petunjuk perbaikan ke frontend.

---

## 4. Syarat, Prasyarat, & Tech Stack

### Prasyarat Lingkungan (*Prerequisites*)
- **Node.js (LTS)** & **npm** (wajib untuk Frontend JS Framework, dan untuk Backend jika memilih Node.js)
- **Python 3.10+** & **pip** (wajib jika memilih Backend **FastAPI**)
- **Code Editor** (VS Code) & **Git**
- Pemahaman dasar **REST API** (`GET`, `POST`, JSON)

### Tech Stack yang Digunakan
1. **Frontend (Wajib JS Framework):**
   - **React + Vite** (direkomendasikan untuk pemula) atau **Next.js** / **Vue 3**.
   - **Tailwind CSS** untuk styling kartu dan layout responsif.
   - `fetch` atau `axios` untuk memanggil Backend API.
2. **Backend / Akses Data (Wajib pilih salah satu):**
   - **Opsi A — Node.js (Express.js):** Cocok jika ingin 100% menggunakan JavaScript di frontend maupun backend.
   - **Opsi B — FastAPI (Python):** Cocok jika lebih nyaman dengan Python; cepat, ringan, dan otomatis menyediakan dokumentasi interaktif (`/docs`).
3. **Database:**
   - **SQLite** (paling mudah untuk tahap belajar/lokal) -> bisa ditingkatkan ke **PostgreSQL** atau **MySQL** saat produksi.
4. **Hosting / Deploy:**
   - Frontend: **Vercel** / **Netlify**
   - Backend + DB: **Render**, **Railway**, atau **VPS**

---

## 5. Spesifikasi Endpoint API (Kontrak Frontend ↔ Backend)

| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `GET` | `/api/levels` | Mengambil daftar semua level/paket soal |
| `GET` | `/api/levels/:id` | Mengambil detail target soal & daftar kartu kalimat |
| `POST` | `/api/diagnosis` | Menerima 3 ID kartu dari siswa, mengecek kebenaran, & mengembalikan *feedback* |
| `POST` | `/api/logs` | Mencatat log percobaan siswa (level, kartu dipilih, status, waktu) ke database |
| `POST` | `/api/levels` | *(Fase Lanjutan)* Menambahkan soal baru dari Dashboard Guru |

---

## 6. Ruang Lingkup Fitur (PRD Sederhana)

### Fase 1: MVP (*Minimum Viable Product*) — Fokus Utama
- [ ] **Backend API Dasar:** Endpoint `GET /api/levels`, `GET /api/levels/:id`, dan `POST /api/diagnosis` dengan data awal (bisa dari SQLite atau JSON di sisi server).
- [ ] **Halaman Beranda (`HomePage`):** Penjelasan singkat cara bermain + tombol "Mulai Belajar".
- [ ] **Halaman Pilih Level (`LevelSelectPage`):** Mengambil daftar soal secara dinamis dari API `/api/levels`.
- [ ] **Halaman Workspace Monsakun (`WorkspacePage`):**
  - Menampilkan target persamaan (`5 + 3 = ?`).
  - `TripletSlots` (3 slot kosong) & `CardPool` (daftar kartu kalimat).
  - Interaksi klik kartu untuk memasang/melepas dari slot.
  - Tombol **Reset** dan **Cek Jawaban** (memanggil `POST /api/diagnosis`).
- [ ] **Feedback Modal/Banner:** Menampilkan hasil diagnosis dari API.

### Fase 2: Peningkatan Pengalaman (*Core Experience*)
- [ ] **Database Penuh:** Memindahkan data soal dari file statis server ke tabel database (SQLite/PostgreSQL).
- [ ] **Interaction Logging:** Setiap klik "Cek Jawaban" otomatis tercatat lewat `POST /api/logs`.
- [ ] **Feedback Spesifik:** Backend mengembalikan alasan kesalahan yang jelas (misal: urutan terbalik, objek berbeda, atau kartu pengecoh terpilih).
- [ ] **UI/UX Responsif:** Nyaman di layar laptop, tablet, dan HP.

### Fase 3: Fitur Lanjutan (Opsional)
- [ ] **Autentikasi (JWT):** Login Siswa dan Guru.
- [ ] **Dashboard Guru (CRUD):** Form untuk menambah/mengedit/menghapus soal & melihat riwayat log siswa.

---

## 7. Roadmap Pengembangan (Step-by-Step)

### Milestone 1: Setup Backend API & Struktur Proyek (Minggu 1)
- [ ] Membuat folder proyek (`frontend/` dan `backend/`).
- [ ] Inisialisasi **Backend** (Express.js atau FastAPI) + aktifkan **CORS** agar bisa diakses frontend.
- [ ] Membuat endpoint `GET /api/levels` dan `GET /api/levels/:id` dengan 3–5 soal *dummy*.
- [ ] Uji endpoint menggunakan Postman / Thunder Client / Swagger (`/docs` di FastAPI).

### Milestone 2: Setup Frontend JS Framework & UI Workspace (Minggu 2)
- [ ] Inisialisasi **React + Vite** + **Tailwind CSS** di folder `frontend/`.
- [ ] Membuat halaman Beranda, Pilih Level (fetch data dari `GET /api/levels`), dan Workspace.
- [ ] Membangun komponen `SentenceCard` dan `TripletSlots` serta *state* perpindahan kartu (klik pasang/lepas).

### Milestone 3: Integrasi Diagnosis API & Database (Minggu 3)
- [ ] Membuat endpoint `POST /api/diagnosis` di backend untuk memvalidasi 3 kartu siswa.
- [ ] Menghubungkan tombol **"Cek Jawaban"** di frontend ke `POST /api/diagnosis` dan menampilkan `FeedbackModal`.
- [ ] Mulai menghubungkan backend ke **SQLite** (atau PostgreSQL) untuk menyimpan data soal dan log percobaan (`POST /api/logs`).

### Milestone 4: Penyempurnaan, Testing, & Deploy (Minggu 4)
- [ ] Menangani kondisi *loading* dan *error* saat memanggil API di frontend.
- [ ] Uji coba alur *end-to-end* di berbagai ukuran layar (desktop & mobile).
- [ ] Deploy Backend (Render/Railway) dan Frontend (Vercel/Netlify), lalu pastikan URL API di frontend mengarah ke server produksi (`.env`).

---

## 8. Arsitektur Three-Layer & File Tree Proyek

Proyek ini menggunakan **Three-Layer Architecture** agar kode rapi, mudah dipelajari pemula, dan gampang dirawat:
1. **Layer 1 — Presentation Layer (`frontend/`):** Mengurus tampilan UI, interaksi kartu kalimat, dan komunikasi HTTP ke backend.
2. **Layer 2 — Application / Business Logic Layer (`backend/routes` + `backend/services`):** Mengurus aturan bisnis Monsakun (validasi *Triplet*, diagnosis jawaban, dan pemrosesan log).
3. **Layer 3 — Data Access Layer (`backend/repositories` + `backend/models` + Database):** Mengurus query baca/tulis ke database (SQLite/PostgreSQL) agar terpisah dari logika bisnis.

```text
monsakun-web/
├── frontend/                              # [LAYER 1: Presentation Layer - React + Vite]
│   ├── public/
│   ├── src/
│   │   ├── components/                    # Komponen UI reusable
│   │   │   ├── SentenceCard.jsx           # Kartu kalimat individual
│   │   │   ├── TripletSlots.jsx           # 3 slot penyusunan soal
│   │   │   └── FeedbackModal.jsx          # Pop-up hasil diagnosis
│   │   ├── pages/                         # Halaman utama aplikasi
│   │   │   ├── Home.jsx
│   │   │   ├── LevelSelect.jsx
│   │   │   └── Workspace.jsx
│   │   ├── services/                      # Komunikasi ke Backend API
│   │   │   └── api.js                     # fetch / axios ke /api/levels, /api/diagnosis
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env                               # URL Backend API (VITE_API_URL)
│   └── package.json
│
├── backend/                               # [LAYER 2 & 3: Backend - Node.js (Express) ATAU FastAPI]
│   ├── routes/ (atau routers/)            # [Layer 2a] Penerima request HTTP & validasi input
│   │   ├── levelRoutes.js / levels.py
│   │   ├── diagnosisRoutes.js / diagnosis.py
│   │   └── logRoutes.js / logs.py
│   ├── services/                          # [Layer 2b] Business Logic (Diagnosis Triplet & aturan soal)
│   │   ├── levelService.js / level_service.py
│   │   ├── diagnosisService.js / diagnosis_service.py
│   │   └── logService.js / log_service.py
│   ├── repositories/                      # [Layer 3a] Data Access Layer (Query CRUD ke DB)
│   │   ├── levelRepo.js / level_repo.py
│   │   └── logRepo.js / log_repo.py
│   ├── models/ (atau schemas/)            # [Layer 3b] Skema tabel DB & validasi tipe data
│   │   ├── Level.js / level.py
│   │   └── Log.js / log.py
│   ├── config/                            # Koneksi Database (SQLite / PostgreSQL)
│   │   └── database.js / database.py
│   ├── data/                              # Seed data soal awal (sebelum masuk DB penuh)
│   │   └── levels.seed.json
│   ├── .env                               # Port server & string koneksi DB
│   └── server.js / main.py                # Entry point backend + konfigurasi CORS
│
└── README.md
```

---

## 9. Contoh Payload Data (Request & Response API)

### Response `GET /api/levels/level-1`
```json
{
  "id": "level-1",
  "title": "Penjumlahan Dasar - Buah Apel",
  "targetEquation": "5 + 3 = ?",
  "cards": [
    { "id": "c1", "text": "Ani memiliki 5 buah apel." },
    { "id": "c2", "text": "Budi memberi Ani 3 buah apel lagi." },
    { "id": "c3", "text": "Berapa jumlah apel Ani sekarang?" },
    { "id": "c4", "text": "Ani memakan 3 buah apel." },
    { "id": "c5", "text": "Siti memiliki 5 buah jeruk." }
  ]
}
```
*(Catatan: Kunci jawaban `validCombinations` disimpan aman di backend/database agar tidak mudah dilihat siswa dari browser).*

### Request & Response `POST /api/diagnosis`
**Request dari Frontend:**
```json
{
  "levelId": "level-1",
  "selectedCardIds": ["c1", "c2", "c3"]
}
```
**Response dari Backend:**
```json
{
  "isCorrect": true,
  "message": "Hebat! Soal cerita kamu sudah sesuai dengan 5 + 3 = ?"
}
```

---

## 10. Checklist Kebutuhan Materi (Untuk Ditanyakan ke Pemberi Amanah)

1. **Jenjang Kelas:** Soal ditujukan untuk kelas berapa (misal: kelas 1, 2, atau 3 SD)?
2. **Jenis Operasi Hitung:** Penjumlahan & pengurangan saja, atau termasuk perkalian & pembagian?
3. **Daftar Paket Soal:** Target persamaan, 3 kalimat inti, dan daftar kalimat pengecoh (*dummy*).
4. **Aturan Kombinasi:** Apakah urutan kartu harus selalu kaku (Slot 1 -> 2 -> 3) atau ada variasi urutan lain yang tetap dianggap benar?.
