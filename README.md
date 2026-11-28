# Web Pembelajaran MONSAKUN (Problem-Posing Math)

> **Status Proyek:** Lengkap — 3 Role (`student`, `teacher`, `admin`), JWT + Hash `scrypt`, Kelas & Kode Gabung, Level 1–2 (20 Soal Utama), Analitik Pola Kesalahan, & Ekspor Nilai CSV  
> **Target:** Aplikasi Web Edukasi Matematika Interaktif berbasis *Problem Posing*

---

## 1. Ringkasan Produk

**Monsakun** adalah media pembelajaran matematika interaktif di mana siswa belajar **menyusun soal cerita matematika sendiri** (*Problem Posing*) menggunakan potongan kartu kalimat berdasarkan **Triplet Structure Model**:
1. **Slot 1 (Keadaan Awal):** *"Ani memiliki 9 buah apel."*
2. **Slot 2 (Kejadian / Perubahan — Penjumlahan `+` / Pengurangan `-`):** *"Ani memakan 4 buah apel miliknya."*
3. **Slot 3 (Pertanyaan):** *"Berapa sisa apel Ani sekarang?"*

### Fitur Utama
- **Autentikasi & Keamanan:**
  - Login & **Registrasi Mandiri Siswa** (`POST /api/register`), password di-hash dengan `crypto.scrypt` + salt acak, dan autentikasi **JWT (`HS256` Bearer token)**.
  - Proteksi RBAC + *object-level authorization* di setiap endpoint backend.
- **Panel Siswa:**
  - **Gabung Kelas** menggunakan kode 6 karakter dari guru.
  - Tampilan terpisah antara **Soal Utama** (Level 1 Penjumlahan 10 soal & Level 2 Pengurangan 10 soal) dan **Soal Kelas** per kelas yang diikuti.
  - Kartu kalimat di sebelah kanan bisa di-**drag-and-drop bebas ke mana saja** di layar, dimasukkan/ditukar antar-slot, atau diklik langsung.
  - Umpan balik diagnostik otomatis: cek struktur kalimat, konsistensi objek, **jenis operasi (`+` vs `-`)**, urutan angka, dan kesesuaian angka.
- **Panel Guru (`teacher`):**
  - **Kelas:** buat kelas baru (otomatis dapat kode gabung + tombol salin), lihat daftar anggota, **Reset Progres**, dan **Keluarkan Siswa**.
  - **Kelola Soal:** CRUD level & soal khusus kelas miliknya (maks 10 soal/level, penomoran mulai dari Level 1 per kelas, pilihan jenis operasi `+` / `-` pada kartu perubahan). Tidak melihat Soal Utama.
  - **Ringkasan & Analitik:** progres siswa di kelasnya, **Pola Kesalahan Siswa**, rekap nilai, dan **Unduh Nilai CSV**.
- **Panel Admin (`admin`):**
  - Semua fitur analitik & moderasi lintas kelas, kelola **Soal Utama**, dan **Kelola User** (tambah/hapus akun `student`, `teacher`, `admin`).

---

## 2. Tech Stack

- **Frontend:** React 19 + Vite (`frontend/src/components/`)
- **Backend:** Node.js + Express 5 + built-in `crypto` (HS256 JWT & `scrypt`) (`backend/`)
- **Database:** MySQL (`database/db_monsakun.sql`)
- **Dev Runner:** Script root `dev.mjs`

---

## 3. Struktur Folder

```text
projek-monsakun-promweb/
├── backend/
│   ├── routes/
│   │   ├── admin.js             # Dashboard, analitik, CSV, CRUD soal & user
│   │   ├── auth.js              # Login & registrasi siswa (rate-limited)
│   │   ├── classes.js           # Kelas, kode gabung, & anggota
│   │   └── levels.js            # Daftar level & validasi 4 tahap MONSAKUN
│   ├── .env.example             # Template konfigurasi environment backend
│   ├── auth.js                  # HS256 JWT, scrypt hash, requireAuth/requireRole
│   ├── db.js                    # Pool MySQL, ensureSchema, deleteLevelsByIds
│   ├── package.json
│   ├── server.js                # Entrypoint Express + CORS
│   └── test.js                  # Unit test (node:test)
├── database/
│   └── db_monsakun.sql          # Dump MySQL (skema + Level 1 & 2 + akun default)
├── frontend/
│   ├── .env.example             # Template konfigurasi environment frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── LoginView.jsx         # Login & Daftar Siswa
│   │   │   ├── StudentLevelsView.jsx # Gabung Kelas, Soal Utama, & Soal Kelas
│   │   │   ├── GameWorkspace.jsx     # 10 soal/level, 3 slot, & kartu bebas geser
│   │   │   └── StaffDashboard.jsx    # Sidebar Admin/Guru, Kelas, Soal, Analitik, User
│   │   ├── App.jsx
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   └── package.json
├── dev.mjs
├── package.json
└── README.md
```

---

## 4. Cara Menjalankan

### Prasyarat
- **Node.js (LTS)** & **npm**
- **MySQL** (Laragon / XAMPP)

### Langkah 1: Impor Database
Nyalakan **MySQL**, lalu impor `database/db_monsakun.sql`:
```bash
mysql -u root < database/db_monsakun.sql
```

### Langkah 2: Salin & Sesuaikan `.env`
Salin `backend/.env.example` → `backend/.env` dan `frontend/.env.example` → `frontend/.env`, lalu pastikan `AUTH_SECRET` dan konfigurasi DB sesuai.

### Langkah 3: Install Dependencies & Jalankan
```bash
cd backend && npm install
cd ../frontend && npm install
cd ..
npm run dev
```

Aplikasi berjalan di:
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000

> **Akun Default (dari `database/db_monsakun.sql`):**
> - **Siswa:** `siswa1` / `123456`
> - **Guru:** `guru1` / `guru123` (Kelas contoh: `Kelas 1A`, kode gabung: `MONSA1`)
> - **Admin:** `admin` / `admin123`

---

## 5. Endpoint API Utama

| Method | Endpoint | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/login` | Publik | Login & mendapatkan token JWT |
| `POST` | `/api/register` | Publik | Registrasi mandiri akun `student` |
| `GET` | `/api/levels` | Login | Daftar Soal Utama & Soal Kelas sesuai role |
| `GET` | `/api/levels/:id` | Login | Detail level, daftar soal (`1–10`), & kartu acak |
| `POST` | `/api/levels/:id/check` | Login | Validasi 3 kartu (+ catat jenis kesalahan ke `attempt_logs`) |
| `GET` | `/api/student/classes` | `student` | Daftar kelas yang diikuti siswa |
| `POST` | `/api/student/join-class` | `student` | Gabung kelas lewat kode 6 karakter |
| `GET/POST/DELETE` | `/api/classes` | `teacher`, `admin` | Kelola kelas & kode gabung |
| `GET/DELETE/POST` | `/api/classes/:id/members` | `teacher`, `admin` | Lihat anggota, keluarkan siswa, & reset progres kelas |
| `GET` | `/api/admin/dashboard` | `teacher`, `admin` | KPI, distribusi status, **pola kesalahan**, & progres siswa |
| `GET` | `/api/admin/export-csv` | `teacher`, `admin` | Unduh rekap nilai (`nilai-monsakun.csv`) |
| `GET/POST/PUT/DELETE` | `/api/admin/levels` & `/questions` | `teacher`, `admin` | Kelola level & soal (maks 10 soal/level) |
| `GET/POST/DELETE` | `/api/admin/users` | `admin` | Kelola akun `student`, `teacher`, dan `admin` |
