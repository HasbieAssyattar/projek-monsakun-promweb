# Web Pembelajaran MONSAKUN (Problem-Posing Math)

> **Status Proyek:** MVP Berjalan (Level 1 — Penjumlahan Dasar `3 + 4 = 7`)  
> **Target:** Aplikasi Web Edukasi Matematika Interaktif berbasis *Problem Posing*

---

## 1. Ringkasan Produk

**Monsakun** adalah media pembelajaran matematika interaktif di mana siswa belajar **menyusun soal cerita matematika sendiri** (*Problem Posing*) menggunakan potongan kartu kalimat, bukan sekadar menjawab soal.

Berdasarkan **Triplet Structure Model**, satu soal cerita tersusun dari **3 kartu kalimat** yang saling berkaitan secara struktur, objek, dan angka sesuai target operasi hitung:
1. **Slot 1 (Keadaan Awal):** *"Ani memiliki 3 buah apel."*
2. **Slot 2 (Kejadian / Perubahan):** *"Budi memberi Ani 4 buah apel lagi."*
3. **Slot 3 (Pertanyaan):** *"Berapa jumlah apel Ani sekarang?"*

Siswa dapat **drag-and-drop** atau **klik** kartu ke dalam 3 slot, lalu menekan **Periksa Susunan** untuk mendapatkan umpan balik diagnostik otomatis dari backend (cek struktur kalimat, konsistensi objek, dan kesesuaian angka).

---

## 2. Tech Stack

- **Frontend:** React 19 + Vite (`frontend/`)
- **Backend:** Node.js + Express 5 (`backend/`)
- **Database:** MySQL (Laragon) via `mysql2`
- **Dev Runner:** Script root `dev.mjs` (menjalankan backend & frontend bersamaan tanpa dependency tambahan)

---

## 3. Struktur Folder

```text
projek-monsakun-promweb/
├── backend/
│   ├── .env                 # Konfigurasi port & koneksi MySQL
│   ├── package.json
│   └── server.js            # Express API + validasi diagnostik Monsakun
├── frontend/
│   ├── .env                 # URL Backend API (VITE_API_URL)
│   ├── public/
│   ├── src/
│   │   ├── App.jsx          # Halaman Login, Pilih Level, & Workspace Game
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── dev.mjs                  # Runner paralel backend + frontend
├── package.json             # Script root (`npm run dev`)
└── README.md
```

---

## 4. Cara Menjalankan

### Prasyarat
- **Node.js (LTS)** & **npm**
- **MySQL** (misalnya melalui **Laragon** atau XAMPP)

### Langkah 1: Nyalakan MySQL & Siapkan Database
Nyalakan service **MySQL** (di Laragon klik **Start All** / start MySQL), lalu pastikan database `monsakun_db` sudah tersedia beserta tabel:
- `users` (`id`, `username`, `password`)
- `levels` (`id`, `level_number`, `title`, `instruction`, `target_equation`)
- `cards` (`id`, `level_id`, `sentence_text`, `card_role`, `object_name`, `quantity`)
- `user_progress` (`id`, `user_id`, `level_id`, `is_completed`, `attempts`, `completed_at`, dengan `UNIQUE(user_id, level_id)`)

### Langkah 2: Konfigurasi Environment (`.env`)
Pastikan file `.env` sudah sesuai di masing-masing folder:

**`backend/.env`**
```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=monsakun_db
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

> **Akun Login Default (jika menggunakan seed awal):**  
> Username: `siswa1` | Password: `123456`

---

## 5. Endpoint API

| Method | Endpoint | Fungsi |
| :--- | :--- | :--- |
| `POST` | `/api/login` | Login siswa (`{ username, password }`) |
| `GET` | `/api/levels?userId=:id` | Mengambil daftar level beserta status selesai & terbuka |
| `GET` | `/api/levels/:id` | Mengambil detail level dan daftar kartu (diacak dengan `RAND()`) |
| `POST` | `/api/levels/:id/check` | Memvalidasi 3 kartu di slot (`{ userId, slotCardIds }`), mengembalikan feedback diagnostik, & menyimpan progres |

---

## 6. Rencana Pengembangan Berikutnya

- [ ] Membuka dan melengkapi **Level 2+** (pengurangan, variasi angka/objek dinamis dari database).
- [ ] Menambahkan **Dashboard Guru (CRUD)** untuk mengelola level, kartu, dan rekap progres siswa.
- [ ] Hashing password & autentikasi berbasis JWT.
- [ ] Deploy produksi (Frontend ke Vercel/Netlify, Backend + DB ke Railway/Render/VPS).
