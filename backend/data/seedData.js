const users = [
  { id: 1, username: 'siswa1', password: '123456', role: 'student' },
  { id: 2, username: 'guru1', password: '123456', role: 'teacher' },
];

const levels = [
  {
    id: 1,
    level_number: 1,
    title: 'Penjumlahan Buah Apel',
    instruction: 'Susun 3 kartu kalimat menjadi soal cerita yang sesuai dengan rumus target.',
    target_equation: '3 + 4 = 7',
  },
  {
    id: 2,
    level_number: 2,
    title: 'Pengurangan Kue Donat',
    instruction: 'Susun 3 kartu kalimat untuk menceritakan pengurangan kue donat.',
    target_equation: '9 - 4 = 5',
  },
  {
    id: 3,
    level_number: 3,
    title: 'Penjumlahan Buku Tulis',
    instruction: 'Susun 3 kartu kalimat untuk cerita penjumlahan buku tulis.',
    target_equation: '5 + 3 = 8',
  },
  {
    id: 4,
    level_number: 4,
    title: 'Pengurangan Kelereng',
    instruction: 'Susun 3 kartu kalimat untuk cerita pengurangan kelereng.',
    target_equation: '12 - 5 = 7',
  },
];

const cards = [
  { id: 1, level_id: 1, sentence_text: 'Ani memiliki 3 buah apel di keranjang.', card_role: 'INITIAL', object_name: 'apel', quantity: 3, operation: 'NONE' },
  { id: 2, level_id: 1, sentence_text: 'Budi memberi Ani 4 buah apel lagi.', card_role: 'CHANGE', object_name: 'apel', quantity: 4, operation: 'ADD' },
  { id: 3, level_id: 1, sentence_text: 'Berapa jumlah apel Ani sekarang?', card_role: 'QUESTION', object_name: 'apel', quantity: null, operation: 'NONE' },
  { id: 4, level_id: 1, sentence_text: 'Ani memiliki 4 buah apel di keranjang.', card_role: 'INITIAL', object_name: 'apel', quantity: 4, operation: 'NONE' },
  { id: 5, level_id: 1, sentence_text: 'Siti membeli 3 buah jeruk di pasar.', card_role: 'DUMMY', object_name: 'jeruk', quantity: 3, operation: 'NONE' },
  { id: 6, level_id: 1, sentence_text: 'Ani memakan 4 buah apel.', card_role: 'CHANGE', object_name: 'apel', quantity: 4, operation: 'SUBTRACT' },

  { id: 7, level_id: 2, sentence_text: 'Ibu menggoreng 9 buah donat di dapur.', card_role: 'INITIAL', object_name: 'donat', quantity: 9, operation: 'NONE' },
  { id: 8, level_id: 2, sentence_text: 'Adik memakan 4 buah donat tersebut.', card_role: 'CHANGE', object_name: 'donat', quantity: 4, operation: 'SUBTRACT' },
  { id: 9, level_id: 2, sentence_text: 'Berapa sisa donat Ibu sekarang?', card_role: 'QUESTION', object_name: 'donat', quantity: null, operation: 'NONE' },
  { id: 10, level_id: 2, sentence_text: 'Ibu membeli 4 buah donat lagi.', card_role: 'CHANGE', object_name: 'donat', quantity: 4, operation: 'ADD' },
  { id: 11, level_id: 2, sentence_text: 'Ayah membawa 9 buah roti cokelat.', card_role: 'DUMMY', object_name: 'roti', quantity: 9, operation: 'NONE' },
  { id: 12, level_id: 2, sentence_text: 'Ibu menggoreng 4 buah donat di dapur.', card_role: 'INITIAL', object_name: 'donat', quantity: 4, operation: 'NONE' },

  { id: 13, level_id: 3, sentence_text: 'Rina memiliki 5 buah buku tulis.', card_role: 'INITIAL', object_name: 'buku', quantity: 5, operation: 'NONE' },
  { id: 14, level_id: 3, sentence_text: 'Paman menghadiahi Rina 3 buah buku tulis.', card_role: 'CHANGE', object_name: 'buku', quantity: 3, operation: 'ADD' },
  { id: 15, level_id: 3, sentence_text: 'Berapa jumlah buku tulis Rina seluruhnya?', card_role: 'QUESTION', object_name: 'buku', quantity: null, operation: 'NONE' },
  { id: 16, level_id: 3, sentence_text: 'Rina meminjamkan 3 buah buku tulis ke Dito.', card_role: 'CHANGE', object_name: 'buku', quantity: 3, operation: 'SUBTRACT' },
  { id: 17, level_id: 3, sentence_text: 'Dito memiliki 5 buah pensil warna.', card_role: 'DUMMY', object_name: 'pensil', quantity: 5, operation: 'NONE' },

  { id: 18, level_id: 4, sentence_text: 'Bima mempunyai 12 butir kelereng.', card_role: 'INITIAL', object_name: 'kelereng', quantity: 12, operation: 'NONE' },
  { id: 19, level_id: 4, sentence_text: 'Sebanyak 5 butir kelereng Bima diberikan kepada Edo.', card_role: 'CHANGE', object_name: 'kelereng', quantity: 5, operation: 'SUBTRACT' },
  { id: 20, level_id: 4, sentence_text: 'Berapa butir kelereng Bima yang tersisa?', card_role: 'QUESTION', object_name: 'kelereng', quantity: null, operation: 'NONE' },
  { id: 21, level_id: 4, sentence_text: 'Bima mempunyai 5 butir kelereng.', card_role: 'INITIAL', object_name: 'kelereng', quantity: 5, operation: 'NONE' },
  { id: 22, level_id: 4, sentence_text: 'Edo menemukan 12 butir batu kerikil.', card_role: 'DUMMY', object_name: 'kerikil', quantity: 12, operation: 'NONE' },
];

const progress = new Map();
const logs = [];

module.exports = { users, levels, cards, progress, logs };
