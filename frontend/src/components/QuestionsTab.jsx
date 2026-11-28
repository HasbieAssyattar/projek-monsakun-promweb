import { useState } from 'react';

const createDefaultQuestionCards = () => [
  { sentence_text: '', card_role: 'INITIAL', object_name: '', quantity: '', operation_type: '' },
  { sentence_text: '', card_role: 'CHANGE', object_name: '', quantity: '', operation_type: 'ADD' },
  { sentence_text: '', card_role: 'QUESTION', object_name: '', quantity: '', operation_type: '' },
];

export default function QuestionsTab({
  apiUrl,
  isAdmin,
  adminLevels,
  adminClasses,
  authHeaders,
  onRefresh,
}) {
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [isQuestionFormOpen, setIsQuestionFormOpen] = useState(true);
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

  const effectiveClassId =
    newLevelClassId || (!isAdmin && adminClasses.length > 0 ? String(adminClasses[0].id) : '');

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

  const handleStartEditQuestion = (lvl, q) => {
    setIsQuestionFormOpen(true);
    setEditingQuestion({
      id: q.id,
      levelNumber: lvl.level_number,
      questionNumber: q.question_number,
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
      setQuestionNotice({
        type: 'correct',
        text: isEditing
          ? `Soal ${data.question_number} (${data.target_equation}) berhasil diperbarui.`
          : isNewLevel
          ? `Level ${data.level_number} (${data.title}) berhasil dibuat dengan Soal 1.`
          : `Soal ${data.question_number} (${data.target_equation}) berhasil ditambahkan.`,
      });
      await onRefresh();
    } catch (err) {
      setQuestionNotice({ type: 'wrong', text: err.message });
    } finally {
      setQuestionSaving(false);
    }
  };

  const handleRenameLevel = async (lvl) => {
    const nextTitle = window.prompt(`Ubah judul Level ${lvl.level_number}:`, lvl.title);
    if (!nextTitle || nextTitle.trim() === '' || nextTitle.trim() === lvl.title) return;
    try {
      const res = await fetch(`${apiUrl}/admin/levels/${lvl.id}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ title: nextTitle.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error);
      setQuestionNotice({ type: 'correct', text: `Judul Level ${lvl.level_number} diperbarui.` });
      await onRefresh();
    } catch (err) {
      setQuestionNotice({ type: 'wrong', text: err.message });
    }
  };

  const handleDeleteQuestion = async (q) => {
    if (!window.confirm(`Hapus Soal ${q.question_number} (${q.target_equation})?`)) return;
    try {
      const res = await fetch(`${apiUrl}/admin/questions/${q.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Gagal menghapus soal.');
      setQuestionNotice({ type: 'correct', text: `Soal ${q.question_number} dihapus.` });
      await onRefresh();
    } catch (err) {
      setQuestionNotice({ type: 'wrong', text: err.message });
    }
  };

  const handleDeleteLevel = async (lvl) => {
    if (!window.confirm(`Hapus Level ${lvl.level_number}: "${lvl.title}" beserta semua soalnya?`)) {
      return;
    }
    try {
      const res = await fetch(`${apiUrl}/admin/levels/${lvl.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Gagal menghapus level.');
      setQuestionNotice({ type: 'correct', text: `Level ${lvl.level_number} dihapus.` });
      await onRefresh();
    } catch (err) {
      setQuestionNotice({ type: 'wrong', text: err.message });
    }
  };

  return (
    <>
      <div className="card-box">
        <div className="table-header-row">
          <h3 className="section-title">
            {editingQuestion
              ? `Edit Level ${editingQuestion.levelNumber} — Soal ${editingQuestion.questionNumber}`
              : 'Tambah Soal Baru (Maks 10 soal per level)'}
          </h3>
          <div className="admin-header-actions">
            {editingQuestion && (
              <button
                type="button"
                className="btn-secondary btn-compact"
                onClick={handleCancelEditQuestion}
              >
                Batal Edit
              </button>
            )}
            <button
              type="button"
              className="btn-secondary btn-compact"
              aria-expanded={isQuestionFormOpen}
              aria-label={isQuestionFormOpen ? 'Tutup form' : 'Buka form'}
              onClick={() => setIsQuestionFormOpen((prev) => !prev)}
            >
              {isQuestionFormOpen ? '▾' : '▸'}
            </button>
          </div>
        </div>

        {isQuestionFormOpen && (
          <form className="question-form" onSubmit={handleSaveQuestion}>
            <div className="question-meta-grid">
              {!editingQuestion && (
                <div className="form-field">
                  <label htmlFor="q-target-level">Tujuan level</label>
                  <select
                    id="q-target-level"
                    className="form-select"
                    value={targetLevelId}
                    onChange={(e) => setTargetLevelId(e.target.value)}
                  >
                    <option value="NEW">+ Buat Level Baru</option>
                    {adminLevels.map((lvl) => {
                      const count = lvl.questions?.length ?? 0;
                      return (
                        <option key={lvl.id} value={String(lvl.id)} disabled={count >= 10}>
                          Level {lvl.level_number}: {lvl.title} ({count}/10 soal
                          {count >= 10 ? ' — Penuh' : ''})
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
              <div className="form-field">
                <label htmlFor="q-equation">Target operasi</label>
                <input
                  id="q-equation"
                  type="text"
                  placeholder="Contoh: 9 - 4 = 5"
                  value={newEquation}
                  onChange={(e) => setNewEquation(e.target.value)}
                  required
                />
              </div>
            </div>

            {!editingQuestion && targetLevelId === 'NEW' && (
              <div className="question-meta-grid">
                <div className="form-field">
                  <label htmlFor="q-title">Judul level baru</label>
                  <input
                    id="q-title"
                    type="text"
                    placeholder="Contoh: Cerita Pengurangan Dasar"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="q-class">{isAdmin ? 'Kategori / Kelas' : 'Kelas tujuan'}</label>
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
              </div>
            )}

            <div className="form-field">
              <label htmlFor="q-instruction">Instruksi</label>
              <input
                id="q-instruction"
                type="text"
                value={newInstruction}
                onChange={(e) => setNewInstruction(e.target.value)}
                required
              />
            </div>

            <div className="cards-editor">
              <div className="cards-editor-header">
                <span className="cards-editor-title">Kartu kalimat ({newCards.length})</span>
                <button
                  type="button"
                  className="btn-secondary btn-compact"
                  onClick={() =>
                    setNewCards((prev) => [
                      ...prev,
                      {
                        sentence_text: '',
                        card_role: 'INITIAL',
                        object_name: '',
                        quantity: '',
                        operation_type: '',
                      },
                    ])
                  }
                >
                  + Tambah Kartu
                </button>
              </div>

              <div className="cards-editor-list">
                {newCards.map((card, idx) => (
                  <div key={idx} className="card-editor-row">
                    <input
                      type="text"
                      placeholder="Teks kalimat kartu..."
                      value={card.sentence_text}
                      onChange={(e) => handleCardFieldChange(idx, 'sentence_text', e.target.value)}
                      required
                    />
                    <select
                      aria-label="Peran kartu"
                      value={card.card_role}
                      onChange={(e) => handleCardFieldChange(idx, 'card_role', e.target.value)}
                    >
                      <option value="INITIAL">Keadaan Awal</option>
                      <option value="CHANGE">Perubahan</option>
                      <option value="QUESTION">Pertanyaan</option>
                    </select>
                    <select
                      aria-label="Jenis operasi"
                      value={card.card_role === 'CHANGE' ? card.operation_type || 'ADD' : ''}
                      disabled={card.card_role !== 'CHANGE'}
                      onChange={(e) => handleCardFieldChange(idx, 'operation_type', e.target.value)}
                    >
                      {card.card_role !== 'CHANGE' ? (
                        <option value="">-</option>
                      ) : (
                        <>
                          <option value="ADD">Tambah (+)</option>
                          <option value="SUB">Kurang (-)</option>
                        </>
                      )}
                    </select>
                    <input
                      type="text"
                      placeholder="Objek (apel)"
                      value={card.object_name}
                      onChange={(e) => handleCardFieldChange(idx, 'object_name', e.target.value)}
                      required
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder={card.card_role === 'QUESTION' ? '-' : 'Angka'}
                      value={card.card_role === 'QUESTION' ? '' : card.quantity}
                      disabled={card.card_role === 'QUESTION'}
                      onChange={(e) => handleCardFieldChange(idx, 'quantity', e.target.value)}
                      required={card.card_role !== 'QUESTION'}
                    />
                    <button
                      type="button"
                      className="btn-secondary btn-compact"
                      disabled={newCards.length <= 3}
                      onClick={() =>
                        setNewCards((prev) =>
                          prev.length <= 3 ? prev : prev.filter((_, i) => i !== idx)
                        )
                      }
                    >
                      Hapus
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {questionNotice && (
              <div className={`feedback-box ${questionNotice.type}`}>{questionNotice.text}</div>
            )}

            <div className="question-form-actions">
              {editingQuestion && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleCancelEditQuestion}
                >
                  Batal
                </button>
              )}
              <button type="submit" className="btn-primary" disabled={questionSaving}>
                {questionSaving
                  ? 'Menyimpan...'
                  : editingQuestion
                  ? 'Simpan Perubahan'
                  : 'Simpan Soal'}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="card-box">
        <h3 className="section-title">
          {isAdmin
            ? `Daftar Level & Soal (${adminLevels.length} level)`
            : `Soal Buatan Saya (${adminLevels.length} level)`}
        </h3>
        {adminLevels.length === 0 ? (
          <p className="admin-subtitle">
            Belum ada soal buatanmu. Tambahkan level &amp; soal baru lewat form di atas.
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
                      <span className="collapse-chevron" aria-hidden="true">
                        {isCollapsed ? '▸' : '▾'}
                      </span>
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
                        className="btn-secondary btn-compact"
                        onClick={() => handleRenameLevel(lvl)}
                      >
                        Ubah Judul
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-compact"
                        onClick={() => handleDeleteLevel(lvl)}
                      >
                        Hapus Level
                      </button>
                    </div>
                  </div>
                  {!isCollapsed && (
                    <ul className="admin-card-preview-list">
                      {questions.map((q) => (
                        <li key={q.id}>
                          <span className="badge muted">Soal {q.question_number}</span>
                          <span className="admin-card-sentence">
                            <strong>{q.target_equation}</strong> · {q.cards?.length ?? 0} kartu
                          </span>
                          <div className="admin-header-actions">
                            <button
                              type="button"
                              className="btn-secondary btn-compact"
                              onClick={() => handleStartEditQuestion(lvl, q)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn-secondary btn-compact"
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
    </>
  );
}
