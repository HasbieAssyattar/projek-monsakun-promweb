# Web Pembelajaran MONSAKUN (Problem-Posing Math)

> **Status Proyek:** Berjalan — Panel Siswa (10 Soal per Level) & Panel Admin (Analitik, Kelola Soal, Ekspor CSV)  
> **Target:** Aplikasi Web Edukasi Matematika Interaktif berbasis *Problem Posing*

---

## 1. Ringkasan Produk

**Monsakun** adalah media pembelajaran matematika interaktif di mana siswa belajar **menyusun soal cerita matematika sendiri** (*Problem Posing*) menggunakan potongan kartu kalimat, bukan sekadar menjawab soal.

Berdasarkan **Triplet Structure Model**, satu soal cerita tersusun dari **3 kartu kalimat** yang saling berkaitan secara struktur, objek, dan angka sesuai target operasi hitung:
1. **Slot 1 (Keadaan Awal):** *"Ani memiliki 3 buah apel."*
2. **Slot 2 (Kejadian / Perubahan):** *"Budi memberi Ani 4 buah apel lagi."*
3. **Slot 3 (Pertanyaan):** *"Berapa jumlah apel Ani sekarang?"*

### Fitur Utama
- **Panel Siswa:**
  - Setiap level terdiri dari hingga **10 soal** dengan navigasi nomor soal (`1–10`) dan status progres per soal.
  - Kartu kalimat di sebelah kanan dapat di-**drag-and-drop bebas ke mana saja** di layar, dimasukkan ke 3 slot, ditukar antar-slot, atau diklik langsung (tersedia tombol **Rapikan Kartu**).
  - Umpan balik diagnostik otomatis dari backend (cek struktur kalimat, konsistensi objek, dan kesesuaian angka dengan rumus target soal).
- **Panel Admin (Sidebar):**
  - **Ringkasan:** jumlah siswa, rata-rata ketuntasan, siswa **Perlu Pendampingan**, rata-rata percobaan, ketuntasan per level, dan tabel progres siswa dengan filter status.
  - **Kelola Soal:** tambah level baru atau tambah soal ke level yang ada (maks 10 soal per level), **Edit** soal & kartu, **Ubah Judul** level, **Hapus** soal/level, serta collapse/expand form dan daftar level.
  - **Analitik & Nilai:** rata-rata nilai, nilai tertinggi/terendah, distribusi status siswa, kesulitan per level, rekap nilai, dan **Unduh Nilai CSV** (`nilai-monsakun.csv`).
  - **Akses Panel Siswa:** admin dapat berpindah ke tampilan siswa untuk mencoba soal tanpa memengaruhi data statistik siswa.

---

## 2. Tech Stack

- **Frontend:** React 19 + Vite (`frontend/`)
- **Backend:** Node.js + Express 5 (`backend/`)
- **Database:** MySQL (Laragon) via `mysql2` (`database/db_monsakun.sql`)
- **Dev Runner:** Script root `dev.mjs` (menjalankan backend & frontend bersamaan tanpa dependency tambahan)

---

## 3. Struktur Folder

```text
projek-monsakun-promweb/
├── backend/
│   ├── .env                   # Konfigurasi port & koneksi MySQL
│   ├── package.json
│   └── server.js              # Express API, validasi Monsakun, & endpoint admin
├── database/
│   └── db_monsakun.sql        # Dump database MySQL (skema + 10 soal Level 1 + user)
├── frontend/
│   ├── .env                   # URL Backend API (VITE_API_URL)
│   ├── public/
│   ├── src/
│   │   ├── App.jsx            # Login, Pilih Level, Workspace Game, & Panel Admin
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── dev.mjs                    # Runner paralel backend + frontend
├── package.json               # Script root (`npm run dev`)
└── README.md
```

---

## 4. Cara Menjalankan

### Prasyarat
- **Node.js (LTS)** & **npm**
- **MySQL** (misalnya melalui **Laragon** atau XAMPP)

### Langkah 1: Nyalakan MySQL & Impor Database
Nyalakan service **MySQL** (di Laragon klik **Start All** / start MySQL), lalu impor file `database/db_monsakun.sql` (melalui HeidiSQL/phpMyAdmin atau terminal):
```bash
mysql -u root < database/db_monsakun.sql
```

Database `db_monsakun` berisi tabel:
- `users` (`id`, `username`, `password`, `role`)
- `levels` (`id`, `level_number`, `title`, `instruction`, `target_equation`)
- `questions` (`id`, `level_id`, `question_number`, `instruction`, `target_equation`)
- `cards` (`id`, `level_id`, `question_id`, `sentence_text`, `card_role`, `object_name`, `quantity`)
- `user_progress` (`id`, `user_id`, `level_id`, `is_completed`, `attempts`, `completed_at`)
- `user_question_progress` (`id`, `user_id`, `level_id`, `question_id`, `is_completed`, `attempts`, `completed_at`)

### Langkah 2: Konfigurasi Environment (`.env`)
Pastikan file `.env` sudah sesuai di masing-masing folder:

**`backend/.env`**
```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=db_monsakun
```

**`frontend/.env`**
```env
VITE_API_URL=http://localhost:5000/api
```

### Langkah 3: Install Dependencies (sekali di awal)
```bash
cd backend && npm install
cd ../frontend && npm install
```

### Langkah 4: Jalankan Aplikasi (dari Folder Root)
Cukup jalankan satu perintah dari folder root `projek-monsakun-promweb`:
```bash
npm run dev
```

Aplikasi akan langsung berjalan bersamaan di:
- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000

Tekan `Ctrl + C` di terminal untuk menghentikan keduanya sekaligus.

> **Akun Login Default (dari `database/db_monsakun.sql`):**  
> - **Siswa:** Username `siswa1` | Password `123456`  
> - **Admin:** Username `admin` | Password `admin123`

---

## 5. Endpoint API

| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `POST` | `/api/login` | Login siswa / admin (`{ username, password }`) |
| `GET` | `/api/levels?userId=:id` | Mengambil daftar level beserta jumlah soal selesai & status |
| `GET` | `/api/levels/:id?userId=:id` | Mengambil detail level, daftar soal (`1–10`), & kartu acak per soal |
| `POST` | `/api/levels/:id/check` | Validasi 3 kartu pada `questionId` (`{ userId, questionId, slotCardIds }`) & simpan progres |
| `GET` | `/api/admin/dashboard` | Ringkasan KPI, distribusi status, analitik nilai, & progres siswa |
| `GET` | `/api/admin/export-csv` | Mengunduh rekap nilai & progres siswa (`nilai-monsakun.csv`) |
| `GET` | `/api/admin/levels` | Mengambil semua level beserta daftar soal dan kartunya |
| `POST` | `/api/admin/levels` | Membuat level baru sekaligus soal pertamanya |
| `PUT` | `/api/admin/levels/:id` | Mengubah judul level |
| `DELETE` | `/api/admin/levels/:id` | Menghapus level beserta seluruh soal, kartu, & progresnya |
| `POST` | `/api/admin/levels/:id/questions` | Menambah soal baru ke level tertentu (maks 10 soal/level) |
| `PUT` | `/api/admin/questions/:id` | Memperbarui target operasi, instruksi, & kartu pada soal |
| `DELETE` | `/api/admin/questions/:id` | Menghapus satu soal beserta kartu & progresnya |

---

## 6. Rencana Pengembangan Berikutnya

- [x] Mendukung 10 soal per level & validasi dinamis sesuai target operasi.
- [x] Dashboard Admin (Ringkasan, Kelola Soal CRUD, Analitik, & Ekspor CSV).
- [ ] Manajemen akun siswa (CRUD siswa) dari panel admin.
- [ ] Hashing password (`bcrypt`) & autentikasi berbasis JWT untuk endpoint siswa dan admin.
- [ ] Deploy produksi (Frontend ke Vercel/Netlify, Backend + DB ke Railway/Render/VPS).
