USE monsakun_db;

INSERT IGNORE INTO users (id, username, password, role) VALUES
(1, 'siswa1', '123456', 'student'),
(2, 'guru1', '123456', 'teacher');

INSERT IGNORE INTO levels (id, level_number, title, instruction, target_equation) VALUES
(1, 1, 'Penjumlahan Buah Apel', 'Susun 3 kartu kalimat menjadi soal cerita yang sesuai dengan rumus target.', '3 + 4 = 7'),
(2, 2, 'Pengurangan Kue Donat', 'Susun 3 kartu kalimat untuk menceritakan pengurangan kue donat.', '9 - 4 = 5'),
(3, 3, 'Penjumlahan Buku Tulis', 'Susun 3 kartu kalimat untuk cerita penjumlahan buku tulis.', '5 + 3 = 8'),
(4, 4, 'Pengurangan Kelereng', 'Susun 3 kartu kalimat untuk cerita pengurangan kelereng.', '12 - 5 = 7');

INSERT IGNORE INTO cards (id, level_id, sentence_text, card_role, object_name, quantity, operation) VALUES
-- Level 1: 3 + 4 = 7 (Apel)
(1, 1, 'Ani memiliki 3 buah apel di keranjang.', 'INITIAL', 'apel', 3, 'NONE'),
(2, 1, 'Budi memberi Ani 4 buah apel lagi.', 'CHANGE', 'apel', 4, 'ADD'),
(3, 1, 'Berapa jumlah apel Ani sekarang?', 'QUESTION', 'apel', NULL, 'NONE'),
(4, 1, 'Ani memiliki 4 buah apel di keranjang.', 'INITIAL', 'apel', 4, 'NONE'),
(5, 1, 'Siti membeli 3 buah jeruk di pasar.', 'DUMMY', 'jeruk', 3, 'NONE'),
(6, 1, 'Ani memakan 4 buah apel.', 'CHANGE', 'apel', 4, 'SUBTRACT'),

-- Level 2: 9 - 4 = 5 (Donat)
(7, 2, 'Ibu menggoreng 9 buah donat di dapur.', 'INITIAL', 'donat', 9, 'NONE'),
(8, 2, 'Adik memakan 4 buah donat tersebut.', 'CHANGE', 'donat', 4, 'SUBTRACT'),
(9, 2, 'Berapa sisa donat Ibu sekarang?', 'QUESTION', 'donat', NULL, 'NONE'),
(10, 2, 'Ibu membeli 4 buah donat lagi.', 'CHANGE', 'donat', 4, 'ADD'),
(11, 2, 'Ayah membawa 9 buah roti cokelat.', 'DUMMY', 'roti', 9, 'NONE'),
(12, 2, 'Ibu menggoreng 4 buah donat di dapur.', 'INITIAL', 'donat', 4, 'NONE'),

-- Level 3: 5 + 3 = 8 (Buku)
(13, 3, 'Rina memiliki 5 buah buku tulis.', 'INITIAL', 'buku', 5, 'NONE'),
(14, 3, 'Paman menghadiahi Rina 3 buah buku tulis.', 'CHANGE', 'buku', 3, 'ADD'),
(15, 3, 'Berapa jumlah buku tulis Rina seluruhnya?', 'QUESTION', 'buku', NULL, 'NONE'),
(16, 3, 'Rina meminjamkan 3 buah buku tulis ke Dito.', 'CHANGE', 'buku', 3, 'SUBTRACT'),
(17, 3, 'Dito memiliki 5 buah pensil warna.', 'DUMMY', 'pensil', 5, 'NONE'),

-- Level 4: 12 - 5 = 7 (Kelereng)
(18, 4, 'Bima mempunyai 12 butir kelereng.', 'INITIAL', 'kelereng', 12, 'NONE'),
(19, 4, 'Sebanyak 5 butir kelereng Bima diberikan kepada Edo.', 'CHANGE', 'kelereng', 5, 'SUBTRACT'),
(20, 4, 'Berapa butir kelereng Bima yang tersisa?', 'QUESTION', 'kelereng', NULL, 'NONE'),
(21, 4, 'Bima mempunyai 5 butir kelereng.', 'INITIAL', 'kelereng', 5, 'NONE'),
(22, 4, 'Edo menemukan 12 butir batu kerikil.', 'DUMMY', 'kerikil', 12, 'NONE');
