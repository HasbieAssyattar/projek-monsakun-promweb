// Tab Kelola Soal di StaffDashboard: editor soal cerita step-by-step, pratinjau siswa, dan daftar level
import { useState, useMemo } from 'react';
import { UIIcons, ConfirmDialog, RenameLevelDialog } from './MonsakunAssets';

// Template 3 kartu awal minimum (Keadaan Awal, Kejadian, Pertanyaan) untuk soal baru
const createDefaultQuestionCards = () => [
  { sentence_text: '', card_role: 'INITIAL', object_name: '', quantity: '', operation_type: '' },
  { sentence_text: '', card_role: 'CHANGE', object_name: '', quantity: '', operation_type: 'ADD' },
  { sentence_text: '', card_role: 'QUESTION', object_name: '', quantity: '', operation_type: '' },
];

// Pilihan 4 operator matematika yang ditampilkan di picker editor
const OP_BUTTONS = [
  { code: 'ADD', symbol: '+', label: 'Tambah' },
  { code: 'SUB', symbol: '−', label: 'Kurang' },
  { code: 'MUL', symbol: '×', label: 'Kali' },
  { code: 'DIV', symbol: '÷', label: 'Bagi' },
];

// Pecah string persamaan (mis. "8 + 5 = 13") menjadi angka pertama, kode operasi, dan angka kedua
function parseEquationParts(equationStr) {
  const m = String(equationStr || '').match(/(\d+)\s*([+\-−x×*÷/])\s*(\d+)/i);
  if (!m) return { a: '', op: 'ADD', b: '' };
  const sym = m[2].toLowerCase();
  const op =
    sym === '-' || sym === '−'
      ? 'SUB'
      : sym === 'x' || sym === '×' || sym === '*'
      ? 'MUL'
      : sym === '÷' || sym === '/'
      ? 'DIV'
      : 'ADD';
  return { a: m[1], op, b: m[3] };
}

// Susun kembali string persamaan otomatis saat angka atau operator diubah dari builder visual
function buildEquationString(a, op, b) {
  const symMap = { ADD: '+', SUB: '-', MUL: '×', DIV: '÷' };
  const sym = symMap[op] || '+';
  const n1 = Number(a);
  const n2 = Number(b);
  if (a === '' || b === '' || !Number.isFinite(n1) || !Number.isFinite(n2)) {
    return `${a || '?'} ${sym} ${b || '?'} = ?`;
  }
  let res = '?';
  if (op === 'ADD') res = n1 + n2;
  else if (op === 'SUB') res = n1 - n2;
  else if (op === 'MUL') res = n1 * n2;
  else if (op === 'DIV') res = n2 !== 0 ? Number((n1 / n2).toFixed(2)) : '?';
  return `${n1} ${sym} ${n2} = ${res}`;
}

// Validator kombinatorial sisi klien yang disamakan dengan aturan evaluateStorySlots backend
function validateDraftCombination(equationStr, cards) {
  const eqMatch = String(equationStr || '').match(/(\d+)\s*([+\-−x×*÷/])\s*(\d+)/i);
  const hasEquation = Boolean(eqMatch);
  const expectedFirst = eqMatch ? Number(eqMatch[1]) : null;
  const rawSym = eqMatch ? eqMatch[2].toLowerCase() : '+';
  const expectedSecond = eqMatch ? Number(eqMatch[3]) : null;
  const expectedOp =
    rawSym === '-' || rawSym === '−'
      ? 'SUB'
      : rawSym === 'x' || rawSym === '×' || rawSym === '*'
      ? 'MUL'
      : rawSym === '÷' || rawSym === '/'
      ? 'DIV'
      : rawSym === '+'
      ? 'ADD'
      : null;

  const filled = cards.filter((c) => c.sentence_text.trim() !== '');
  const hasInitial = filled.some((c) => c.card_role === 'INITIAL');
  const hasChange = filled.some((c) => c.card_role === 'CHANGE');
  const hasQuestion = filled.some((c) => c.card_role === 'QUESTION');

  const validTriples = [];
  const usedIndices = new Set();

  // Uji semua kombinasi 3 kartu berbeda untuk menghitung jumlah kunci jawaban valid
  if (hasEquation) {
    for (let i = 0; i < cards.length; i += 1) {
      for (let j = 0; j < cards.length; j += 1) {
        for (let k = 0; k < cards.length; k += 1) {
          if (i === j || j === k || i === k) continue;
          const s1 = cards[i];
          const s2 = cards[j];
          const s3 = cards[k];
          if (!s1.sentence_text.trim() || !s2.sentence_text.trim() || !s3.sentence_text.trim()) {
            continue;
          }
          if (
            s1.card_role !== 'INITIAL' ||
            s2.card_role !== 'CHANGE' ||
            s3.card_role !== 'QUESTION'
          ) {
            continue;
          }
          const o1 = s1.object_name.trim().toLowerCase();
          const o2 = s2.object_name.trim().toLowerCase();
          const o3 = s3.object_name.trim().toLowerCase();
          if (!o1 || o1 !== o2 || o2 !== o3) continue;
          if (expectedOp && s2.operation_type && s2.operation_type !== expectedOp) continue;
          if (Number(s1.quantity) !== expectedFirst || Number(s2.quantity) !== expectedSecond) {
            continue;
          }
          validTriples.push([s1, s2, s3]);
          usedIndices.add(i);
          usedIndices.add(j);
          usedIndices.add(k);
        }
      }
    }
  }

  // Kartu yang tidak termasuk kombinasi valid dianggap sebagai kartu pengecoh
  const distractors = cards.filter((c, idx) => c.sentence_text.trim() && !usedIndices.has(idx));
  return {
    hasEquation,
    hasRoles: hasInitial && hasChange && hasQuestion,
    validCount: validTriples.length,
    sampleTriple: validTriples[0] || null,
    distractors,
    usedIndices,
  };
}

export default function QuestionsTab({
  apiUrl,
  isAdmin,
  adminLevels,
  adminClasses,
  authHeaders,
  onRefresh,
  pushToast,
}) {
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [collapsedLevelIds, setCollapsedLevelIds] = useState({});
  const [targetLevelId, setTargetLevelId] = useState('NEW');
  const [newLevelClassId, setNewLevelClassId] = useState(() =>
    !isAdmin && adminClasses.length > 0 ? String(adminClasses[0].id) : ''
  );
  const [newTitle, setNewTitle] = useState('');
  const [newEquation, setNewEquation] = useState('');
  const [newInstruction, setNewInstruction] = useState(
    'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.'
  );
  const [newCards, setNewCards] = useState(createDefaultQuestionCards);
  const [questionSaving, setQuestionSaving] = useState(false);
  const [questionNotice, setQuestionNotice] = useState(null);

  const [confirmDialog, setConfirmDialog] = useState(null);
  const [renamingLevel, setRenamingLevel] = useState(null);

  // Pastikan guru selalu memilih kelas miliknya saat membuat level baru
  const effectiveClassId =
    newLevelClassId || (!isAdmin && adminClasses.length > 0 ? String(adminClasses[0].id) : '');

  const notify = (text, tone = 'success') => {
    setQuestionNotice({ type: tone === 'coral' ? 'wrong' : 'correct', text });
    if (pushToast) pushToast(text, tone);
  };

  // Perbarui kolom kartu tertentu dan atur operation_type otomatis bila peran bukan CHANGE
  const handleCardFieldChange = (index, field, value) => {
    setNewCards((prev) =>
      prev.map((card, i) => {
        if (i !== index) return card;
        const next = { ...card, [field]: value };
        if (field === 'card_role') {
          next.operation_type = value === 'CHANGE' ? card.operation_type || 'ADD' : '';
        }
        return next;
      })
    );
  };

  // Muat data soal terpilih ke editor lalu gulir ke atas halaman panel
  const handleStartEditQuestion = (lvl, q) => {
    setEditingQuestion({
      id: q.id,
      levelNumber: lvl.level_number,
      questionNumber: q.question_number,
      levelTitle: lvl.title,
    });
    setNewEquation(q.target_equation || '');
    setNewInstruction(q.instruction || '');
    setNewCards(
      q.cards && q.cards.length >= 3
        ? q.cards.map((c) => ({
            sentence_text: c.sentence_text || '',
            card_role: c.card_role || 'INITIAL',
            object_name: c.object_name || '',
            quantity: c.quantity === null || c.quantity === undefined ? '' : String(c.quantity),
            operation_type: c.operation_type || (c.card_role === 'CHANGE' ? 'ADD' : ''),
          }))
        : createDefaultQuestionCards()
    );
    setQuestionNotice(null);
    const pane = document.querySelector('.admin-main');
    if (pane) pane.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Bersihkan editor dan kembalikan ke mode tambah soal baru
  const handleCancelEditQuestion = () => {
    setEditingQuestion(null);
    setNewTitle('');
    setNewEquation('');
    setNewInstruction(
      'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.'
    );
    setNewCards(createDefaultQuestionCards());
    setQuestionNotice(null);
  };

  // Simpan level baru, tambah soal ke level ada, atau perbarui soal yang sedang diedit
  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    setQuestionSaving(true);
    setQuestionNotice(null);
    try {
      const isEditing = Boolean(editingQuestion);
      const isNewLevel = !isEditing && targetLevelId === 'NEW';
      const url = isEditing
        ? `${apiUrl}/admin/questions/${editingQuestion.id}`
        : isNewLevel
        ? `${apiUrl}/admin/levels`
        : `${apiUrl}/admin/levels/${targetLevelId}/questions`;
      const method = isEditing ? 'PUT' : 'POST';
      const payload = isNewLevel
        ? {
            title: newTitle,
            instruction: newInstruction,
            target_equation: newEquation,
            class_id: effectiveClassId ? Number(effectiveClassId) : null,
            cards: newCards,
          }
        : { instruction: newInstruction, target_equation: newEquation, cards: newCards };

      const res = await fetch(url, {
        method,
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal menyimpan soal.');

      setEditingQuestion(null);
      setNewTitle('');
      setNewEquation('');
      setNewCards(createDefaultQuestionCards());
      notify(
        isEditing
          ? `Soal ${data.question_number} (${data.target_equation}) berhasil diperbarui.`
          : isNewLevel
          ? `Level ${data.level_number} (${data.title}) berhasil dibuat dengan Soal 1.`
          : `Soal ${data.question_number} (${data.target_equation}) berhasil ditambahkan.`
      );
      await onRefresh();
    } catch (err) {
      notify(err.message || 'Gagal menyimpan soal.', 'coral');
    } finally {
      setQuestionSaving(false);
    }
  };

  // Kirim pembaruan judul level dari RenameLevelDialog ke PUT /api/admin/levels/:id
  const submitRenameLevel = async (lvl, nextTitle) => {
    if (!nextTitle || nextTitle === lvl.title) return;
    try {
      const res = await fetch(`${apiUrl}/admin/levels/${lvl.id}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ title: nextTitle }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error);
      notify(`Judul Level ${lvl.level_number} diperbarui menjadi "${nextTitle}".`);
      await onRefresh();
    } catch (err) {
      notify(err.message || 'Gagal mengubah judul level.', 'coral');
    }
  };

  // Konfirmasi lalu hapus satu soal dari level
  const handleDeleteQuestion = (q) => {
    setConfirmDialog({
      title: `Hapus Soal ${q.question_number}?`,
      message: `Soal dengan target operasi "${q.target_equation}" ini akan dihapus permanen.`,
      confirmLabel: 'Hapus Soal',
      onConfirm: async () => {
        try {
          const res = await fetch(`${apiUrl}/admin/questions/${q.id}`, {
            method: 'DELETE',
            headers: authHeaders(),
          });
          if (!res.ok) throw new Error('Gagal menghapus soal.');
          notify(`Soal ${q.question_number} berhasil dihapus.`);
          await onRefresh();
        } catch (err) {
          notify(err.message || 'Gagal menghapus soal.', 'coral');
        }
      },
    });
  };

  // Konfirmasi lalu hapus level beserta seluruh soal dan kartunya
  const handleDeleteLevel = (lvl) => {
    setConfirmDialog({
      title: `Hapus Level ${lvl.level_number}: "${lvl.title}"?`,
      message: 'Seluruh soal dan kartu kalimat di dalam level ini akan ikut dihapus.',
      confirmLabel: 'Hapus Level',
      onConfirm: async () => {
        try {
          const res = await fetch(`${apiUrl}/admin/levels/${lvl.id}`, {
            method: 'DELETE',
            headers: authHeaders(),
          });
          if (!res.ok) throw new Error('Gagal menghapus level.');
          notify(`Level ${lvl.level_number} berhasil dihapus.`);
          await onRefresh();
        } catch (err) {
          notify(err.message || 'Gagal menghapus level.', 'coral');
        }
      },
    });
  };

  // Hitung hasil validasi kombinasi dan bagian persamaan secara reaktif saat input berubah
  const validation = useMemo(
    () => validateDraftCombination(newEquation, newCards),
    [newEquation, newCards]
  );
  const eqParts = useMemo(() => parseEquationParts(newEquation), [newEquation]);

  const selectedExistingLevel = adminLevels.find((l) => String(l.id) === String(targetLevelId));
  const previewHeading = editingQuestion
    ? `LEVEL ${editingQuestion.levelNumber} · SOAL ${editingQuestion.questionNumber}`
    : targetLevelId === 'NEW'
    ? newTitle.trim() || 'LEVEL BARU'
    : selectedExistingLevel
    ? `LEVEL ${selectedExistingLevel.level_number} · ${selectedExistingLevel.title}`
    : 'PRATINJAU SOAL';

  // Ambil kalimat contoh tiap peran untuk pratinjau tampilan siswa di kolom kanan
  const previewS1 =
    validation.sampleTriple?.[0]?.sentence_text ||
    newCards.find((c) => c.card_role === 'INITIAL' && c.sentence_text.trim())?.sentence_text ||
    'Belum ada kalimat Keadaan Awal';
  const previewS2 =
    validation.sampleTriple?.[1]?.sentence_text ||
    newCards.find((c) => c.card_role === 'CHANGE' && c.sentence_text.trim())?.sentence_text ||
    'Belum ada kalimat Kejadian / Perubahan';
  const previewS3 =
    validation.sampleTriple?.[2]?.sentence_text ||
    newCards.find((c) => c.card_role === 'QUESTION' && c.sentence_text.trim())?.sentence_text ||
    'Belum ada kalimat Pertanyaan';

  const roleLabelID = (r) =>
    r === 'INITIAL' ? 'Keadaan Awal' : r === 'CHANGE' ? 'Kejadian' : 'Pertanyaan';

  return (
    <>
      <form className="editor-split-grid" onSubmit={handleSaveQuestion}>
        {/* Kolom kiri: form input tujuan level, target hitungan, dan daftar kartu */}
        <div className="card-box" style={{ marginBottom: 0 }}>
          <div className="table-header-row">
            <h3 className="section-title">
              {editingQuestion
                ? `Edit Level ${editingQuestion.levelNumber} · Soal ${editingQuestion.questionNumber}`
                : '1. Tujuan Level & Target Hitungan'}
            </h3>
            {editingQuestion && (
              <button
                type="button"
                className="btn-soft btn-compact"
                onClick={handleCancelEditQuestion}
              >
                Batal Edit
              </button>
            )}
          </div>

          {!editingQuestion && (
            <div
              className="seg-tabs"
              data-idx={targetLevelId === 'NEW' ? '1' : '0'}
              style={{ maxWidth: 360, marginBottom: 18 }}
            >
              <div className="seg-pill" />
              <button
                type="button"
                className={`seg-tab-btn ${targetLevelId !== 'NEW' ? 'active' : ''}`}
                onClick={() => {
                  if (adminLevels.length > 0) {
                    const available =
                      adminLevels.find((l) => (l.questions?.length ?? 0) < 10) || adminLevels[0];
                    setTargetLevelId(String(available.id));
                  }
                }}
              >
                Tambah ke Level Ada
              </button>
              <button
                type="button"
                className={`seg-tab-btn ${targetLevelId === 'NEW' ? 'active' : ''}`}
                onClick={() => setTargetLevelId('NEW')}
              >
                Buat Level Baru
              </button>
            </div>
          )}

          <div className="question-meta-grid">
            {!editingQuestion && targetLevelId !== 'NEW' && (
              <div className="form-field">
                <label htmlFor="q-target-level">PILIH LEVEL (MAKS 10 SOAL)</label>
                <select
                  id="q-target-level"
                  className="form-select"
                  value={targetLevelId}
                  onChange={(e) => setTargetLevelId(e.target.value)}
                >
                  {adminLevels.map((lvl) => {
                    const count = lvl.questions?.length ?? 0;
                    return (
                      <option key={lvl.id} value={String(lvl.id)} disabled={count >= 10}>
                        Level {lvl.level_number}: {lvl.title} ({count}/10 soal
                        {count >= 10 ? ' · Penuh' : ''})
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {!editingQuestion && targetLevelId === 'NEW' && (
              <>
                <div className="form-field">
                  <label htmlFor="q-title">JUDUL LEVEL BARU</label>
                  <input
                    id="q-title"
                    type="text"
                    placeholder="Contoh: Cerita Pengurangan Kelas 5"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="q-class">{isAdmin ? 'KATEGORI / KELAS' : 'KELAS TUJUAN'}</label>
                  <select
                    id="q-class"
                    className="form-select"
                    value={effectiveClassId}
                    onChange={(e) => setNewLevelClassId(e.target.value)}
                    required={!isAdmin}
                  >
                    {isAdmin && <option value="">Soal Utama (Semua Siswa)</option>}
                    {!isAdmin && adminClasses.length === 0 && (
                      <option value="">Buat kelas dulu di menu Kelas</option>
                    )}
                    {adminClasses.map((cls) => (
                      <option key={cls.id} value={String(cls.id)}>
                        {cls.name} ({cls.join_code})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="form-field form-field-full">
              <label htmlFor="q-equation">TARGET HITUNGAN (+, −, ×, ÷)</label>
              <div className="op-builder-row">
                <input
                  type="number"
                  min="0"
                  aria-label="Angka pertama"
                  className="op-num-input num"
                  placeholder="8"
                  value={eqParts.a}
                  onChange={(e) => {
                    setNewEquation(buildEquationString(e.target.value, eqParts.op, eqParts.b));
                  }}
                />
                <div className="op-btn-group" role="group" aria-label="Pilih operator matematika">
                  {OP_BUTTONS.map((btn) => {
                    const active = eqParts.op === btn.code;
                    return (
                      <button
                        key={btn.code}
                        type="button"
                        title={btn.label}
                        className={`op-picker-btn ${active ? 'active' : ''}`}
                        onClick={() => {
                          const prevOp = eqParts.op;
                          setNewEquation(buildEquationString(eqParts.a, btn.code, eqParts.b));
                          setNewCards((prev) =>
                            prev.map((c) =>
                              c.card_role === 'CHANGE' &&
                              (!c.operation_type || c.operation_type === prevOp)
                                ? { ...c, operation_type: btn.code }
                                : c
                            )
                          );
                        }}
                      >
                        {btn.symbol}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="number"
                  min="0"
                  aria-label="Angka kedua"
                  className="op-num-input num"
                  placeholder="5"
                  value={eqParts.b}
                  onChange={(e) => {
                    setNewEquation(buildEquationString(eqParts.a, eqParts.op, e.target.value));
                  }}
                />
                <span className="op-eq-equals">= ?</span>
                <input
                  id="q-equation"
                  type="text"
                  className="op-eq-raw num"
                  placeholder="Contoh: 8 + 5 = 13 atau 12 ÷ 4 = 3"
                  value={newEquation}
                  onChange={(e) => setNewEquation(e.target.value)}
                  required
                />
              </div>
            </div>
          </div>

          <div className="form-field" style={{ marginBottom: 20 }}>
            <label htmlFor="q-instruction">INSTRUKSI SOAL</label>
            <input
              id="q-instruction"
              type="text"
              value={newInstruction}
              onChange={(e) => setNewInstruction(e.target.value)}
              required
            />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <h3 className="section-title" style={{ marginBottom: 0 }}>
              2. Daftar Kartu Kalimat ({newCards.length} Kartu)
            </h3>
            <button
              type="button"
              className="btn-soft btn-soft-blue btn-compact"
              onClick={() =>
                setNewCards((prev) => [
                  ...prev,
                  {
                    sentence_text: '',
                    card_role: 'INITIAL',
                    object_name: prev[0]?.object_name || '',
                    quantity: '',
                    operation_type: '',
                  },
                ])
              }
            >
              {UIIcons.plus}
              <span>Tambah Kartu</span>
            </button>
          </div>

          <div className="editor-cards-stack">
            {newCards.map((card, idx) => {
              const isDist =
                validation.validCount > 0 &&
                card.sentence_text.trim() !== '' &&
                !validation.usedIndices.has(idx);
              return (
                <div
                  key={idx}
                  className={`editor-card-item role-${card.card_role} ${
                    isDist ? 'is-distractor' : ''
                  }`}
                >
                  <div className="editor-card-meta">
                    <span>
                      Kartu {idx + 1}
                      {isDist ? ' (Pengecoh)' : ''} · Peran: {roleLabelID(card.card_role)}
                      {card.object_name ? ` · Benda: ${card.object_name}` : ''}
                      {card.card_role !== 'QUESTION' && card.quantity !== ''
                        ? ` · Angka: ${card.quantity}`
                        : ''}
                    </span>
                    {newCards.length > 3 && (
                      <button
                        type="button"
                        style={{ color: 'inherit', opacity: 0.85 }}
                        title="Hapus kartu"
                        onClick={() =>
                          setNewCards((prev) =>
                            prev.length <= 3 ? prev : prev.filter((_, i) => i !== idx)
                          )
                        }
                      >
                        {UIIcons.trash}
                      </button>
                    )}
                  </div>

                  <input
                    className="mini-input"
                    type="text"
                    placeholder="Tulis teks kalimat kartu..."
                    value={card.sentence_text}
                    onChange={(e) => handleCardFieldChange(idx, 'sentence_text', e.target.value)}
                    required
                  />

                  <div className="editor-mini-row">
                    <select
                      className="mini-select"
                      aria-label="Peran kartu"
                      value={card.card_role}
                      onChange={(e) => handleCardFieldChange(idx, 'card_role', e.target.value)}
                    >
                      <option value="INITIAL">Peran: Keadaan Awal</option>
                      <option value="CHANGE">Peran: Kejadian / Perubahan</option>
                      <option value="QUESTION">Peran: Pertanyaan</option>
                    </select>

                    <select
                      className="mini-select"
                      aria-label="Jenis operasi"
                      value={card.card_role === 'CHANGE' ? card.operation_type || 'ADD' : ''}
                      disabled={card.card_role !== 'CHANGE'}
                      onChange={(e) => handleCardFieldChange(idx, 'operation_type', e.target.value)}
                    >
                      {card.card_role !== 'CHANGE' ? (
                        <option value="">Operasi: Otomatis (-)</option>
                      ) : (
                        <>
                          <option value="ADD">Operasi: Penjumlahan (+)</option>
                          <option value="SUB">Operasi: Pengurangan (−)</option>
                          <option value="MUL">Operasi: Perkalian (×)</option>
                          <option value="DIV">Operasi: Pembagian (÷)</option>
                        </>
                      )}
                    </select>

                    <input
                      className="mini-input"
                      type="text"
                      placeholder="Nama benda (mis. apel)"
                      value={card.object_name}
                      onChange={(e) => handleCardFieldChange(idx, 'object_name', e.target.value)}
                      required
                    />

                    <input
                      className="mini-input num"
                      type="number"
                      min="0"
                      placeholder={card.card_role === 'QUESTION' ? 'Tanpa angka' : 'Jumlah / Angka'}
                      value={card.card_role === 'QUESTION' ? '' : card.quantity}
                      disabled={card.card_role === 'QUESTION'}
                      onChange={(e) => handleCardFieldChange(idx, 'quantity', e.target.value)}
                      required={card.card_role !== 'QUESTION'}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {questionNotice && (
            <div className={`feedback-box ${questionNotice.type}`}>{questionNotice.text}</div>
          )}
        </div>

        {/* Kolom kanan: pratinjau tampilan siswa dan indikator validasi otomatis */}
        <div>
          <div className="card-box">
            <h3 className="section-title">Pratinjau Tampilan Siswa</h3>
            <div className="preview-box-surface">
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 800,
                  color: 'var(--brand-primary)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                {previewHeading}
              </div>
              <div
                className="num"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 800,
                  fontSize: 25,
                  margin: '4px 0 12px',
                }}
              >
                {newEquation.trim() || '3 + 4 = 7'}
              </div>
              <div className="preview-slot-pill s1">1. {previewS1}</div>
              <div className="preview-slot-pill s2">2. {previewS2}</div>
              <div className="preview-slot-pill s3">3. {previewS3}</div>
              <div className="preview-slot-pill sd">
                Kartu pengecoh:{' '}
                {validation.distractors[0]?.sentence_text ||
                  'Tambahkan kartu ke-4 dst. sebagai pengecoh'}
              </div>
            </div>
          </div>

          <div className="card-box" style={{ marginBottom: 0 }}>
            <h3 className="section-title">Validasi Otomatis Sebelum Simpan</h3>
            <div className={`valid-status-box ${validation.validCount > 0 ? 'ok' : 'warn'}`}>
              <span style={{ marginTop: 2 }}>
                {validation.validCount > 0 ? UIIcons.check : UIIcons.bulb}
              </span>
              <div>
                <div
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    fontSize: 14.5,
                  }}
                >
                  {validation.validCount > 0 ? 'Siap disimpan' : 'Periksa kelengkapan kartu'}
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
                  {validation.validCount > 0
                    ? `Ditemukan ${validation.validCount} kombinasi jawaban benar yang valid.`
                    : 'Pastikan persamaan, nama benda yang sama, dan angka kartu cocok.'}
                </div>
              </div>
            </div>

            <ul className="check-list-clean">
              <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: validation.hasEquation ? 'var(--state-success)' : 'var(--text-muted)' }}>
                  {UIIcons.check}
                </span>
                <span>Target hitungan: {newEquation.trim() || 'Belum diisi'}</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: validation.hasRoles ? 'var(--state-success)' : 'var(--text-muted)' }}>
                  {UIIcons.check}
                </span>
                <span>Minimal 1 Keadaan Awal, 1 Kejadian, 1 Pertanyaan</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: validation.distractors.length > 0 ? 'var(--state-success)' : 'var(--text-muted)' }}>
                  {UIIcons.check}
                </span>
                <span>{validation.distractors.length} kartu pengecoh aktif</span>
              </li>
            </ul>

            <button
              type="submit"
              className="btn-primary btn-full"
              disabled={questionSaving}
            >
              {questionSaving
                ? 'Menyimpan...'
                : editingQuestion
                ? 'Simpan Perubahan Soal'
                : 'Simpan Soal Cerita'}
            </button>
          </div>
        </div>
      </form>

      {/* Daftar level dan soal yang sudah tersimpan beserta kontrol ubah nama/edit/hapus */}
      <div className="card-box">
        <h3 className="section-title">
          {isAdmin
            ? `Daftar Level & Soal (${adminLevels.length} level)`
            : `Soal Buatan Saya (${adminLevels.length} level)`}
        </h3>
        {adminLevels.length === 0 ? (
          <p className="admin-subtitle">
            Belum ada soal buatanmu. Tambahkan level &amp; soal baru lewat editor di atas.
          </p>
        ) : (
          <div className="admin-levels-list">
            {adminLevels.map((lvl) => {
              const questions = lvl.questions ?? [];
              const isCollapsed = Boolean(collapsedLevelIds[lvl.id]);
              const toggleLevel = () =>
                setCollapsedLevelIds((prev) => ({ ...prev, [lvl.id]: !prev[lvl.id] }));

              return (
                <div key={lvl.id} className="admin-level-item">
                  <div className={`admin-level-top ${isCollapsed ? 'is-collapsed' : ''}`}>
                    <button
                      type="button"
                      className="level-collapse-trigger"
                      aria-expanded={!isCollapsed}
                      onClick={toggleLevel}
                    >
                      <span className="badge">Level {lvl.level_number}</span>
                      <span className={lvl.is_main ? 'badge success' : 'badge warning'}>
                        {lvl.is_main ? 'Soal Utama' : `Kelas: ${lvl.class_name || '-'}`}
                      </span>
                      <strong className="admin-level-title">{lvl.title}</strong>
                      <span className="level-stat-meta">{questions.length}/10 soal</span>
                    </button>
                    <div className="admin-header-actions">
                      <button
                        type="button"
                        className="btn-outline btn-compact"
                        onClick={() => setRenamingLevel(lvl)}
                      >
                        Ubah Nama Level
                      </button>
                      <button
                        type="button"
                        className="btn-danger-soft"
                        onClick={() => handleDeleteLevel(lvl)}
                      >
                        {UIIcons.trash}
                        <span>Hapus Level</span>
                      </button>
                    </div>
                  </div>
                  {!isCollapsed && (
                    <ul className="admin-card-preview-list">
                      {questions.map((q) => (
                        <li key={q.id}>
                          <span className="badge muted">Soal {q.question_number}</span>
                          <span>
                            <strong>{q.target_equation}</strong> · {q.cards?.length ?? 0} kartu
                          </span>
                          <div className="admin-header-actions">
                            <button
                              type="button"
                              className="btn-soft btn-soft-blue btn-compact"
                              onClick={() => handleStartEditQuestion(lvl, q)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn-danger-soft"
                              onClick={() => handleDeleteQuestion(q)}
                            >
                              Hapus
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />
      <RenameLevelDialog
        key={renamingLevel ? `${renamingLevel.id}-${renamingLevel.title}` : 'closed'}
        level={renamingLevel}
        onClose={() => setRenamingLevel(null)}
        onSubmit={submitRenameLevel}
      />
    </>
  );
}
