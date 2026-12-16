// Data Level 3 (Cerita Perkalian Dasar) yang diseed sekali secara idempoten oleh ensureSchema().
const LEVEL_3_DATA = {
  level_number: 3,
  title: 'Cerita Perkalian Dasar',
  instruction: 'Susun 3 kartu kalimat menjadi soal cerita perkalian yang sesuai dengan rumus target.',
  target_equation: '3 × 4 = 12',
  questions: [
    {
      question_number: 1,
      target_equation: '3 × 4 = 12',
      cards: [
        { sentence_text: 'Ani memiliki 3 keranjang apel.', card_role: 'INITIAL', object_name: 'apel', quantity: 3, operation_type: null },
        { sentence_text: 'Setiap keranjang berisi 4 buah apel.', card_role: 'CHANGE', object_name: 'apel', quantity: 4, operation_type: 'MUL' },
        { sentence_text: 'Berapa jumlah seluruh apel Ani?', card_role: 'QUESTION', object_name: 'apel', quantity: null, operation_type: null },
        { sentence_text: 'Budi memberi Ani 4 buah apel lagi.', card_role: 'CHANGE', object_name: 'apel', quantity: 4, operation_type: 'ADD' },
        { sentence_text: 'Ani memiliki 4 keranjang apel.', card_role: 'INITIAL', object_name: 'apel', quantity: 4, operation_type: null },
        { sentence_text: 'Setiap keranjang berisi 4 buah jeruk.', card_role: 'CHANGE', object_name: 'jeruk', quantity: 4, operation_type: 'MUL' },
      ],
    },
    {
      question_number: 2,
      target_equation: '2 × 5 = 10',
      cards: [
        { sentence_text: 'Di meja ada 2 kotak pensil.', card_role: 'INITIAL', object_name: 'pensil', quantity: 2, operation_type: null },
        { sentence_text: 'Tiap kotak berisi 5 batang pensil.', card_role: 'CHANGE', object_name: 'pensil', quantity: 5, operation_type: 'MUL' },
        { sentence_text: 'Berapa jumlah seluruh pensil di meja?', card_role: 'QUESTION', object_name: 'pensil', quantity: null, operation_type: null },
        { sentence_text: 'Rudi menambah 5 batang pensil di meja.', card_role: 'CHANGE', object_name: 'pensil', quantity: 5, operation_type: 'ADD' },
        { sentence_text: 'Di meja ada 5 kotak pensil.', card_role: 'INITIAL', object_name: 'pensil', quantity: 5, operation_type: null },
        { sentence_text: 'Tiap kotak berisi 5 buah penghapus.', card_role: 'CHANGE', object_name: 'penghapus', quantity: 5, operation_type: 'MUL' },
      ],
    },
    {
      question_number: 3,
      target_equation: '4 × 3 = 12',
      cards: [
        { sentence_text: 'Ibu menyiapkan 4 piring kue.', card_role: 'INITIAL', object_name: 'kue', quantity: 4, operation_type: null },
        { sentence_text: 'Setiap piring berisi 3 potong kue.', card_role: 'CHANGE', object_name: 'kue', quantity: 3, operation_type: 'MUL' },
        { sentence_text: 'Berapa jumlah seluruh kue ibu?', card_role: 'QUESTION', object_name: 'kue', quantity: null, operation_type: null },
        { sentence_text: 'Adik memakan 3 potong kue.', card_role: 'CHANGE', object_name: 'kue', quantity: 3, operation_type: 'SUB' },
        { sentence_text: 'Ibu menyiapkan 3 piring kue.', card_role: 'INITIAL', object_name: 'kue', quantity: 3, operation_type: null },
        { sentence_text: 'Setiap piring berisi 3 potong roti.', card_role: 'CHANGE', object_name: 'roti', quantity: 3, operation_type: 'MUL' },
      ],
    },
    {
      question_number: 4,
      target_equation: '3 × 5 = 15',
      cards: [
        { sentence_text: 'Siti mempunyai 3 kantong kelereng.', card_role: 'INITIAL', object_name: 'kelereng', quantity: 3, operation_type: null },
        { sentence_text: 'Setiap kantong berisi 5 butir kelereng.', card_role: 'CHANGE', object_name: 'kelereng', quantity: 5, operation_type: 'MUL' },
        { sentence_text: 'Berapa jumlah seluruh kelereng Siti?', card_role: 'QUESTION', object_name: 'kelereng', quantity: null, operation_type: null },
        { sentence_text: 'Tono memberi Siti 5 butir kelereng lagi.', card_role: 'CHANGE', object_name: 'kelereng', quantity: 5, operation_type: 'ADD' },
        { sentence_text: 'Siti mempunyai 5 kantong kelereng.', card_role: 'INITIAL', object_name: 'kelereng', quantity: 5, operation_type: null },
        { sentence_text: 'Setiap kantong berisi 5 buah bola.', card_role: 'CHANGE', object_name: 'bola', quantity: 5, operation_type: 'MUL' },
      ],
    },
    {
      question_number: 5,
      target_equation: '4 × 5 = 20',
      cards: [
        { sentence_text: 'Di taman ada 4 pot bunga.', card_role: 'INITIAL', object_name: 'bunga', quantity: 4, operation_type: null },
        { sentence_text: 'Setiap pot memiliki 5 tangkai bunga.', card_role: 'CHANGE', object_name: 'bunga', quantity: 5, operation_type: 'MUL' },
        { sentence_text: 'Berapa jumlah seluruh bunga di taman?', card_role: 'QUESTION', object_name: 'bunga', quantity: null, operation_type: null },
        { sentence_text: 'Nadia menanam 5 tangkai bunga lagi.', card_role: 'CHANGE', object_name: 'bunga', quantity: 5, operation_type: 'ADD' },
        { sentence_text: 'Di taman ada 5 pot bunga.', card_role: 'INITIAL', object_name: 'bunga', quantity: 5, operation_type: null },
        { sentence_text: 'Setiap pot memiliki 5 lembar daun.', card_role: 'CHANGE', object_name: 'daun', quantity: 5, operation_type: 'MUL' },
      ],
    },
    {
      question_number: 6,
      target_equation: '2 × 6 = 12',
      cards: [
        { sentence_text: 'Ayah membeli 2 ikat pisang.', card_role: 'INITIAL', object_name: 'pisang', quantity: 2, operation_type: null },
        { sentence_text: 'Setiap ikat terdiri dari 6 buah pisang.', card_role: 'CHANGE', object_name: 'pisang', quantity: 6, operation_type: 'MUL' },
        { sentence_text: 'Berapa jumlah seluruh pisang ayah?', card_role: 'QUESTION', object_name: 'pisang', quantity: null, operation_type: null },
        { sentence_text: 'Kakak memakan 6 buah pisang.', card_role: 'CHANGE', object_name: 'pisang', quantity: 6, operation_type: 'SUB' },
        { sentence_text: 'Ayah membeli 6 ikat pisang.', card_role: 'INITIAL', object_name: 'pisang', quantity: 6, operation_type: null },
        { sentence_text: 'Setiap ikat terdiri dari 6 buah mangga.', card_role: 'CHANGE', object_name: 'mangga', quantity: 6, operation_type: 'MUL' },
      ],
    },
    {
      question_number: 7,
      target_equation: '5 × 3 = 15',
      cards: [
        { sentence_text: 'Di kelas ada 5 rak buku.', card_role: 'INITIAL', object_name: 'buku', quantity: 5, operation_type: null },
        { sentence_text: 'Setiap rak berisi 3 buah buku cerita.', card_role: 'CHANGE', object_name: 'buku', quantity: 3, operation_type: 'MUL' },
        { sentence_text: 'Berapa jumlah seluruh buku cerita di kelas?', card_role: 'QUESTION', object_name: 'buku', quantity: null, operation_type: null },
        { sentence_text: 'Lina meletakkan 3 buah buku cerita lagi.', card_role: 'CHANGE', object_name: 'buku', quantity: 3, operation_type: 'ADD' },
        { sentence_text: 'Di kelas ada 3 rak buku.', card_role: 'INITIAL', object_name: 'buku', quantity: 3, operation_type: null },
        { sentence_text: 'Setiap rak berisi 3 buah tas.', card_role: 'CHANGE', object_name: 'tas', quantity: 3, operation_type: 'MUL' },
      ],
    },
    {
      question_number: 8,
      target_equation: '3 × 6 = 18',
      cards: [
        { sentence_text: 'Paman memiliki 3 akuarium ikan.', card_role: 'INITIAL', object_name: 'ikan', quantity: 3, operation_type: null },
        { sentence_text: 'Setiap akuarium berisi 6 ekor ikan mas.', card_role: 'CHANGE', object_name: 'ikan', quantity: 6, operation_type: 'MUL' },
        { sentence_text: 'Berapa jumlah seluruh ikan mas paman?', card_role: 'QUESTION', object_name: 'ikan', quantity: null, operation_type: null },
        { sentence_text: 'Paman memindahkan 6 ekor ikan mas.', card_role: 'CHANGE', object_name: 'ikan', quantity: 6, operation_type: 'SUB' },
        { sentence_text: 'Paman memiliki 6 akuarium ikan.', card_role: 'INITIAL', object_name: 'ikan', quantity: 6, operation_type: null },
        { sentence_text: 'Setiap akuarium berisi 6 ekor katak.', card_role: 'CHANGE', object_name: 'katak', quantity: 6, operation_type: 'MUL' },
      ],
    },
    {
      question_number: 9,
      target_equation: '4 × 6 = 24',
      cards: [
        { sentence_text: 'Dina membawa 4 ikat balon.', card_role: 'INITIAL', object_name: 'balon', quantity: 4, operation_type: null },
        { sentence_text: 'Setiap ikat terdiri dari 6 buah balon.', card_role: 'CHANGE', object_name: 'balon', quantity: 6, operation_type: 'MUL' },
        { sentence_text: 'Berapa jumlah seluruh balon Dina?', card_role: 'QUESTION', object_name: 'balon', quantity: null, operation_type: null },
        { sentence_text: 'Sebanyak 6 buah balon Dina meletus.', card_role: 'CHANGE', object_name: 'balon', quantity: 6, operation_type: 'SUB' },
        { sentence_text: 'Dina membawa 6 ikat balon.', card_role: 'INITIAL', object_name: 'balon', quantity: 6, operation_type: null },
        { sentence_text: 'Setiap ikat terdiri dari 6 buah topi.', card_role: 'CHANGE', object_name: 'topi', quantity: 6, operation_type: 'MUL' },
      ],
    },
    {
      question_number: 10,
      target_equation: '5 × 4 = 20',
      cards: [
        { sentence_text: 'Di halaman ada 5 sangkar burung.', card_role: 'INITIAL', object_name: 'burung', quantity: 5, operation_type: null },
        { sentence_text: 'Setiap sangkar berisi 4 ekor burung.', card_role: 'CHANGE', object_name: 'burung', quantity: 4, operation_type: 'MUL' },
        { sentence_text: 'Berapa jumlah seluruh burung di halaman?', card_role: 'QUESTION', object_name: 'burung', quantity: null, operation_type: null },
        { sentence_text: 'Datang lagi 4 ekor burung ke halaman.', card_role: 'CHANGE', object_name: 'burung', quantity: 4, operation_type: 'ADD' },
        { sentence_text: 'Di halaman ada 4 sangkar burung.', card_role: 'INITIAL', object_name: 'burung', quantity: 4, operation_type: null },
        { sentence_text: 'Setiap sangkar berisi 4 ekor kupu-kupu.', card_role: 'CHANGE', object_name: 'kupu-kupu', quantity: 4, operation_type: 'MUL' },
      ],
    },
  ],
};

module.exports = LEVEL_3_DATA;
