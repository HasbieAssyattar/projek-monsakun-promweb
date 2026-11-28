import { useState, useEffect, useCallback } from 'react';

const createDefaultQuestionCards = () => [
  { sentence_text: '', card_role: 'INITIAL', object_name: '', quantity: '', operation_type: '' },
  { sentence_text: '', card_role: 'CHANGE', object_name: '', quantity: '', operation_type: 'ADD' },
  { sentence_text: '', card_role: 'QUESTION', object_name: '', quantity: '', operation_type: '' },
];

export default function StaffDashboard({
  apiUrl,
  user,
  authHeaders,
  onUnauthorized,
  onOpenStudentPanel,
  onLogout,
}) {
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState('overview'); // 'overview' | 'classes' | 'questions' | 'analytics' | 'users'
  const [adminData, setAdminData] = useState(null);
  const [adminLevels, setAdminLevels] = useState([]);
  const [adminClasses, setAdminClasses] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [studentFilter, setStudentFilter] = useState('ALL');

  // Kelas & Anggota
  const [newClassName, setNewClassName] = useState('');
  const [classNotice, setClassNotice] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');
  const [expandedClassId, setExpandedClassId] = useState(null);
  const [classMembersMap, setClassMembersMap] = useState({});

  // Kelola Soal
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [isQuestionFormOpen, setIsQuestionFormOpen] = useState(true);
  const [collapsedLevelIds, setCollapsedLevelIds] = useState({});
  const [targetLevelId, setTargetLevelId] = useState('NEW');
  const [newLevelClassId, setNewLevelClassId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newEquation, setNewEquation] = useState('');
  const [newInstruction, setNewInstruction] = useState(
    'Susun 3 kartu kalimat menjadi soal cerita matematika yang sesuai dengan operasi target.'
  );
  const [newCards, setNewCards] = useState(createDefaultQuestionCards);
  const [questionSaving, setQuestionSaving] = useState(false);
  const [questionNotice, setQuestionNotice] = useState(null);

  // Kelola User (Admin)
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState('student');
  const [userNotice, setUserNotice] = useState(null);

  const fetchAll = useCallback(
    async (classIdOverride = undefined) => {
      const activeClassId = classIdOverride !== undefined ? classIdOverride : selectedClassId;
      const headers = authHeaders();
      const dashQuery = activeClassId ? `?classId=${encodeURIComponent(activeClassId)}` : '';

      setLoading(true);
      setError('');
      try {
        const requests = [
          fetch(`${apiUrl}/admin/dashboard${dashQuery}`, { headers }),
          fetch(`${apiUrl}/admin/levels`, { headers }),
          fetch(`${apiUrl}/classes`, { headers }),
        ];
        if (isAdmin) {
          requests.push(fetch(`${apiUrl}/admin/users`, { headers }));
        }
        const responses = await Promise.all(requests);
        if (responses.some((r) => r.status === 401)) {
          onUnauthorized();
          return;
        }
        const payloads = await Promise.all(responses.map((r) => r.json()));
        if (!responses[0].ok) throw new Error(payloads[0].error || payloads[0].message);
        if (!responses[1].ok) throw new Error(payloads[1].error || payloads[1].message);
        if (!responses[2].ok) throw new Error(payloads[2].error || payloads[2].message);

        setAdminData(payloads[0]);
        setAdminLevels(payloads[1]);
        setAdminClasses(payloads[2]);
        if (!isAdmin && payloads[2].length > 0) {
          setNewLevelClassId((prev) => prev || String(payloads[2][0].id));
        }
        if (isAdmin && responses[3]?.ok) {
          setAdminUsers(payloads[3]);
        }
      } catch (err) {
        setError(err.message || 'Gagal memuat data dashboard.');
      } finally {
        setLoading(false);
      }
    },
    [apiUrl, isAdmin, selectedClassId, authHeaders, onUnauthorized]
  );

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const fetchClassMembers = async (classId) => {
    try {
      const res = await fetch(`${apiUrl}/classes/${classId}/members`, {
        headers: authHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      setClassMembersMap((prev) => ({ ...prev, [classId]: data }));
    } catch {
      // Abaikan error sementara
    }
  };

  const handleToggleMembers = async (classId) => {
    if (expandedClassId === classId) {
      setExpandedClassId(null);
      return;
    }
    setExpandedClassId(classId);
    await fetchClassMembers(classId);
  };

  const handleRemoveMember = async (classId, member) => {
    if (!window.confirm(`Keluarkan siswa "${member.username}" dari kelas ini?`)) return;
    try {
      const res = await fetch(`${apiUrl}/classes/${classId}/members/${member.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Gagal mengeluarkan siswa.');
      setClassNotice({ type: 'correct', text: `Siswa "${member.username}" dikeluarkan dari kelas.` });
      await Promise.all([fetchClassMembers(classId), fetchAll()]);
    } catch (err) {
      setClassNotice({ type: 'wrong', text: err.message });
    }
  };

  const handleResetMemberProgress = async (classId, member) => {
    if (!window.confirm(`Reset seluruh progres "${member.username}" pada soal kelas ini?`)) return;
    try {
      const res = await fetch(`${apiUrl}/classes/${classId}/members/${member.id}/reset`, {
        method: 'POST',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Gagal mereset progres siswa.');
      setClassNotice({ type: 'correct', text: `Progres "${member.username}" di kelas ini telah direset.` });
      await Promise.all([fetchClassMembers(classId), fetchAll()]);
    } catch (err) {
      setClassNotice({ type: 'wrong', text: err.message });
    }
  };

  const handleCreateClass = async (e) => {
    e.preventDefault();
    setClassNotice(null);
    try {
      const res = await fetch(`${apiUrl}/classes`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ name: newClassName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal membuat kelas.');
      setNewClassName('');
      setClassNotice({
        type: 'correct',
        text: `Kelas "${data.name}" dibuat dengan kode ${data.join_code}.`,
      });
      await fetchAll();
    } catch (err) {
      setClassNotice({ type: 'wrong', text: err.message });
    }
  };

  const handleDeleteClass = async (cls) => {
    if (!window.confirm(`Hapus kelas "${cls.name}" (${cls.join_code}) beserta soal di dalamnya?`)) return;
    try {
      const res = await fetch(`${apiUrl}/classes/${cls.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal menghapus kelas.');
      if (String(cls.id) === selectedClassId) setSelectedClassId('');
      if (expandedClassId === cls.id) setExpandedClassId(null);
      setClassNotice({ type: 'correct', text: `Kelas "${cls.name}" berhasil dihapus.` });
      await fetchAll(String(cls.id) === selectedClassId ? '' : undefined);
    } catch (err) {
      setClassNotice({ type: 'wrong', text: err.message });
    }
  };

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? '' : prev)), 1600);
    } catch {
      // Abaikan
    }
  };

  const handleDownloadCsv = async () => {
    try {
      const query = selectedClassId ? `?classId=${encodeURIComponent(selectedClassId)}` : '';
      const res = await fetch(`${apiUrl}/admin/export-csv${query}`, { headers: authHeaders() });
      if (!res.ok) throw new Error('Gagal mengunduh CSV.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'nilai-monsakun.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Gagal mengunduh CSV.');
    }
  };

  // Handler Kelola Soal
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
            class_id: newLevelClassId ? Number(newLevelClassId) : null,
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
      await fetchAll();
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
      await fetchAll();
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
      await fetchAll();
    } catch (err) {
      setQuestionNotice({ type: 'wrong', text: err.message });
    }
  };

  const handleDeleteLevel = async (lvl) => {
    if (!window.confirm(`Hapus Level ${lvl.level_number}: "${lvl.title}" beserta semua soalnya?`)) return;
    try {
      const res = await fetch(`${apiUrl}/admin/levels/${lvl.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Gagal menghapus level.');
      setQuestionNotice({ type: 'correct', text: `Level ${lvl.level_number} dihapus.` });
      await fetchAll();
    } catch (err) {
      setQuestionNotice({ type: 'wrong', text: err.message });
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setUserNotice(null);
    try {
      const res = await fetch(`${apiUrl}/admin/users`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          username: newUserUsername,
          password: newUserPassword,
          role: newUserRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error);
      setNewUserUsername('');
      setNewUserPassword('');
      setNewUserRole('student');
      setUserNotice({ type: 'correct', text: `Akun "${data.username}" (${data.role}) ditambahkan.` });
      await fetchAll();
    } catch (err) {
      setUserNotice({ type: 'wrong', text: err.message });
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Hapus akun "${u.username}" (${u.role})?`)) return;
    try {
      const res = await fetch(`${apiUrl}/admin/users/${u.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error);
      setUserNotice({ type: 'correct', text: `Akun "${u.username}" dihapus.` });
      await fetchAll();
    } catch (err) {
      setUserNotice({ type: 'wrong', text: err.message });
    }
  };

  const summary = adminData?.summary ?? {
    totalStudents: 0,
    totalLevels: 0,
    totalQuestions: 0,
    totalErrorsLogged: 0,
    avgCompletionRate: 0,
    avgScore: 0,
    highestScore: 0,
    lowestScore: 0,
    completedAllCount: 0,
    needsGuidanceCount: 0,
    notStartedCount: 0,
    avgAttempts: 0,
  };
  const statusDistribution = adminData?.statusDistribution ?? [];
  const errorAnalytics = adminData?.errorAnalytics ?? [];
  const allStudents = adminData?.students ?? [];
  const filteredStudents =
    studentFilter === 'ALL'
      ? allStudents
      : allStudents.filter((s) => s.status === studentFilter);
  const levelStats = adminData?.levelStats ?? [];

  const statusBadgeClass = (status) => {
    if (status === 'Tuntas') return 'badge success';
    if (status === 'Perlu Pendampingan') return 'badge danger';
    if (status === 'Sedang Berjalan') return 'badge warning';
    return 'badge muted';
  };

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="sidebar-brand">
          <span className="brand-triplet" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <div>
            <strong className="sidebar-brand-name">MONSAKUN</strong>
            <span className="sidebar-brand-role">{isAdmin ? 'Panel Admin' : 'Panel Guru'}</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Menu panel">
          <button
            type="button"
            className={`sidebar-nav-item ${tab === 'overview' ? 'active' : ''}`}
            onClick={() => setTab('overview')}
          >
            Ringkasan
          </button>
          <button
            type="button"
            className={`sidebar-nav-item ${tab === 'classes' ? 'active' : ''}`}
            onClick={() => setTab('classes')}
          >
            <span>Kelas</span>
            <span className="sidebar-count">{adminClasses.length}</span>
          </button>
          <button
            type="button"
            className={`sidebar-nav-item ${tab === 'questions' ? 'active' : ''}`}
            onClick={() => setTab('questions')}
          >
            <span>Kelola Soal</span>
            <span className="sidebar-count">{adminLevels.length}</span>
          </button>
          <button
            type="button"
            className={`sidebar-nav-item ${tab === 'analytics' ? 'active' : ''}`}
            onClick={() => setTab('analytics')}
          >
            <span>Analitik &amp; Nilai</span>
          </button>
          {isAdmin && (
            <button
              type="button"
              className={`sidebar-nav-item ${tab === 'users' ? 'active' : ''}`}
              onClick={() => setTab('users')}
            >
              <span>Kelola User</span>
              <span className="sidebar-count">{adminUsers.length}</span>
            </button>
          )}
        </nav>

        <div className="sidebar-footer">
          <span className="sidebar-user">
            {user?.username} ({isAdmin ? 'Admin' : 'Guru'})
          </span>
          <button type="button" onClick={onOpenStudentPanel} className="btn-secondary btn-full">
            Panel Siswa
          </button>
          <button type="button" onClick={onLogout} className="btn-secondary btn-full">
            Keluar
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="top-bar">
          <div>
            <h2>
              {tab === 'overview'
                ? 'Ringkasan Siswa'
                : tab === 'classes'
                ? 'Kelola Kelas'
                : tab === 'questions'
                ? 'Kelola Soal'
                : tab === 'users'
                ? 'Kelola User'
                : 'Analitik & Nilai'}
            </h2>
            <p className="admin-subtitle">
              {tab === 'overview'
                ? 'Ketuntasan dan pemantauan progres siswa'
                : tab === 'classes'
                ? 'Buat kelas, bagikan kode, dan kelola anggota siswa'
                : tab === 'questions'
                ? 'Tambah atau ubah soal cerita beserta kartu kalimatnya'
                : tab === 'users'
                ? 'Tambah atau hapus akun siswa, guru, dan admin'
                : 'Distribusi hasil belajar, pola kesalahan, rekap nilai, & ekspor CSV'}
            </p>
          </div>
          <div className="admin-header-actions">
            {(tab === 'overview' || tab === 'analytics') && adminClasses.length > 0 && (
              <select
                aria-label="Filter kelas"
                className="class-filter-select"
                value={selectedClassId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedClassId(nextId);
                  fetchAll(nextId);
                }}
              >
                <option value="">{isAdmin ? 'Semua Siswa' : 'Semua Kelas Saya'}</option>
                {adminClasses.map((cls) => (
                  <option key={cls.id} value={String(cls.id)}>
                    {cls.name} ({cls.join_code})
                  </option>
                ))}
              </select>
            )}
            {tab === 'analytics' && (
              <button type="button" onClick={handleDownloadCsv} className="btn-primary">
                Unduh Nilai CSV
              </button>
            )}
            <button
              type="button"
              onClick={() => fetchAll()}
              className="btn-secondary"
              disabled={loading}
            >
              {loading ? 'Memuat...' : 'Muat Ulang'}
            </button>
          </div>
        </header>

        {error && <div className="feedback-box wrong">{error}</div>}

        {tab === 'overview' && (
          <>
            <div className="kpi-grid">
              <div className="card-box kpi-card">
                <span className="kpi-label">Jumlah Siswa</span>
                <strong className="kpi-value">{summary.totalStudents}</strong>
                <span className="kpi-meta">{summary.completedAllCount} tuntas semua soal</span>
              </div>
              <div className="card-box kpi-card">
                <span className="kpi-label">Rata-rata Ketuntasan</span>
                <strong className="kpi-value">{summary.avgCompletionRate}%</strong>
                <span className="kpi-meta">Dari {summary.totalQuestions} soal tersedia</span>
              </div>
              <div
                className={`card-box kpi-card ${summary.needsGuidanceCount > 0 ? 'kpi-alert' : ''}`}
              >
                <span className="kpi-label">Perlu Pendampingan</span>
                <strong className="kpi-value">{summary.needsGuidanceCount}</strong>
                <span className="kpi-meta">Belum tuntas &amp; sudah mencoba</span>
              </div>
              <div className="card-box kpi-card">
                <span className="kpi-label">Rata-rata Percobaan</span>
                <strong className="kpi-value">{summary.avgAttempts}x</strong>
                <span className="kpi-meta">{summary.notStartedCount} siswa belum mulai</span>
              </div>
            </div>

            <div className="card-box">
              <h3 className="section-title">Ketuntasan per Level</h3>
              <div className="level-stats-list">
                {levelStats.map((lvl) => (
                  <div key={lvl.id} className="level-stat-row">
                    <div className="level-stat-info">
                      <strong>
                        Level {lvl.levelNumber}: {lvl.title}
                      </strong>
                      <span className="level-stat-meta">
                        {lvl.totalQuestions} soal · {lvl.completedCount}/{lvl.totalStudents} siswa
                        tuntas · rata-rata {lvl.avgAttempts}x coba
                      </span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${lvl.completionRate}%` }} />
                    </div>
                    <span className="level-stat-pct">{lvl.completionRate}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-box">
              <div className="table-header-row">
                <h3 className="section-title">Daftar Progres Siswa</h3>
                <div className="filter-pills" role="group" aria-label="Filter status siswa">
                  {['ALL', 'Perlu Pendampingan', 'Tuntas', 'Belum Mulai'].map((key) => (
                    <button
                      key={key}
                      type="button"
                      className={`filter-pill ${studentFilter === key ? 'active' : ''}`}
                      onClick={() => setStudentFilter(key)}
                    >
                      {key === 'ALL' ? 'Semua' : key}
                    </button>
                  ))}
                </div>
              </div>

              <div className="table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Siswa</th>
                      <th className="num-col">Soal selesai</th>
                      <th className="num-col">Ketuntasan</th>
                      <th className="num-col">Percobaan</th>
                      <th>Status</th>
                      <th>Catatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="empty-table-cell">
                          Tidak ada siswa pada filter ini
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((s) => (
                        <tr key={s.id}>
                          <td><strong>{s.username}</strong></td>
                          <td className="num-col">
                            {s.completedQuestions ?? 0}/{s.totalQuestions ?? 0}
                          </td>
                          <td className="num-col">{s.completionRate}%</td>
                          <td className="num-col">{s.totalAttempts}x</td>
                          <td>
                            <span className={statusBadgeClass(s.status)}>{s.status}</span>
                          </td>
                          <td className="note-cell">{s.note}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {tab === 'classes' && (
          <>
            <div className="card-box">
              <h3 className="section-title">Buat Kelas Baru</h3>
              <form className="inline-create-form" onSubmit={handleCreateClass}>
                <div className="form-field">
                  <label htmlFor="new-class-name">Nama kelas</label>
                  <input
                    id="new-class-name"
                    type="text"
                    placeholder="Contoh: Kelas 2B — Matematika"
                    value={newClassName}
                    onChange={(e) => setNewClassName(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn-primary">
                  Buat Kelas
                </button>
              </form>
              {classNotice && (
                <div className={`feedback-box ${classNotice.type}`}>{classNotice.text}</div>
              )}
            </div>

            <div className="card-box">
              <h3 className="section-title">Daftar Kelas ({adminClasses.length})</h3>
              {adminClasses.length === 0 ? (
                <p className="admin-subtitle">
                  Belum ada kelas. Buat kelas di atas untuk mendapatkan kode gabung siswa.
                </p>
              ) : (
                <div className="class-grid">
                  {adminClasses.map((cls) => {
                    const isExpanded = expandedClassId === cls.id;
                    const members = classMembersMap[cls.id] ?? [];
                    return (
                      <div key={cls.id} className="class-card">
                        <div className="class-card-top">
                          <div>
                            <strong className="class-card-title">{cls.name}</strong>
                            <span className="level-stat-meta">
                              {cls.student_count} siswa
                              {isAdmin ? ` · Guru: ${cls.teacher_name}` : ''}
                            </span>
                          </div>
                          <div className="admin-header-actions">
                            <button
                              type="button"
                              className="btn-secondary btn-compact"
                              onClick={() => handleToggleMembers(cls.id)}
                            >
                              {isExpanded ? 'Tutup Anggota' : 'Anggota'}
                            </button>
                            <button
                              type="button"
                              className="btn-secondary btn-compact"
                              onClick={() => handleDeleteClass(cls)}
                            >
                              Hapus
                            </button>
                          </div>
                        </div>

                        <div className="class-code-box">
                          <span className="class-code-value">{cls.join_code}</span>
                          <button
                            type="button"
                            className="btn-secondary btn-compact"
                            onClick={() => handleCopyCode(cls.join_code)}
                          >
                            {copiedCode === cls.join_code ? 'Tersalin' : 'Salin Kode'}
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="class-members-box">
                            {members.length === 0 ? (
                              <p className="admin-subtitle">Belum ada siswa di kelas ini.</p>
                            ) : (
                              <ul className="class-members-list">
                                {members.map((m) => (
                                  <li key={m.id}>
                                    <div>
                                      <strong>{m.username}</strong>
                                      <span className="level-stat-meta">
                                        {m.completed_questions} soal selesai · {m.total_attempts}x coba
                                      </span>
                                    </div>
                                    <div className="admin-header-actions">
                                      <button
                                        type="button"
                                        className="btn-secondary btn-compact"
                                        onClick={() => handleResetMemberProgress(cls.id, m)}
                                      >
                                        Reset
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-secondary btn-compact"
                                        onClick={() => handleRemoveMember(cls.id, m)}
                                      >
                                        Keluarkan
                                      </button>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'questions' && (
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
                        <label htmlFor="q-class">
                          {isAdmin ? 'Kategori / Kelas' : 'Kelas tujuan'}
                        </label>
                        <select
                          id="q-class"
                          className="form-select"
                          value={newLevelClassId}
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
                            onChange={(e) =>
                              handleCardFieldChange(idx, 'sentence_text', e.target.value)
                            }
                            required
                          />
                          <select
                            aria-label="Peran kartu"
                            value={card.card_role}
                            onChange={(e) =>
                              handleCardFieldChange(idx, 'card_role', e.target.value)
                            }
                          >
                            <option value="INITIAL">Keadaan Awal</option>
                            <option value="CHANGE">Perubahan</option>
                            <option value="QUESTION">Pertanyaan</option>
                          </select>
                          <select
                            aria-label="Jenis operasi"
                            value={card.card_role === 'CHANGE' ? card.operation_type || 'ADD' : ''}
                            disabled={card.card_role !== 'CHANGE'}
                            onChange={(e) =>
                              handleCardFieldChange(idx, 'operation_type', e.target.value)
                            }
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
                            onChange={(e) =>
                              handleCardFieldChange(idx, 'object_name', e.target.value)
                            }
                            required
                          />
                          <input
                            type="number"
                            min="0"
                            placeholder={card.card_role === 'QUESTION' ? '-' : 'Angka'}
                            value={card.card_role === 'QUESTION' ? '' : card.quantity}
                            disabled={card.card_role === 'QUESTION'}
                            onChange={(e) =>
                              handleCardFieldChange(idx, 'quantity', e.target.value)
                            }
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
                    <div className={`feedback-box ${questionNotice.type}`}>
                      {questionNotice.text}
                    </div>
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
        )}

        {tab === 'analytics' && (
          <>
            <div className="kpi-grid">
              <div className="card-box kpi-card">
                <span className="kpi-label">Rata-rata Nilai</span>
                <strong className="kpi-value">{summary.avgScore}</strong>
                <span className="kpi-meta">Skala 0 – 100</span>
              </div>
              <div className="card-box kpi-card">
                <span className="kpi-label">Nilai Tertinggi</span>
                <strong className="kpi-value">{summary.highestScore}</strong>
                <span className="kpi-meta">Dari {summary.totalStudents} siswa</span>
              </div>
              <div className="card-box kpi-card">
                <span className="kpi-label">Nilai Terendah</span>
                <strong className="kpi-value">{summary.lowestScore}</strong>
                <span className="kpi-meta">{summary.notStartedCount} belum mulai</span>
              </div>
              <div className="card-box kpi-card">
                <span className="kpi-label">Rata-rata Ketuntasan</span>
                <strong className="kpi-value">{summary.avgCompletionRate}%</strong>
                <span className="kpi-meta">Rata-rata {summary.avgAttempts}x percobaan</span>
              </div>
            </div>

            <div className="analytics-grid">
              <div className="card-box analytics-card">
                <h3 className="section-title">Distribusi Status Siswa</h3>
                <div className="distribution-list">
                  {statusDistribution.map((item) => (
                    <div key={item.label} className="distribution-row">
                      <div className="distribution-top">
                        <span className="distribution-label">{item.label}</span>
                        <span className="distribution-meta">
                          {item.count} siswa ({item.percent}%)
                        </span>
                      </div>
                      <div className="progress-track">
                        <div
                          className={`progress-fill tone-${item.tone}`}
                          style={{ width: `${item.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card-box analytics-card">
                <h3 className="section-title">
                  Pola Kesalahan Siswa ({summary.totalErrorsLogged} tercatat)
                </h3>
                {summary.totalErrorsLogged === 0 ? (
                  <p className="admin-subtitle">
                    Belum ada catatan kesalahan jawaban pada cakupan ini.
                  </p>
                ) : (
                  <div className="distribution-list">
                    {errorAnalytics.map((item) => (
                      <div key={item.type} className="distribution-row">
                        <div className="distribution-top">
                          <span className="distribution-label">{item.label}</span>
                          <span className="distribution-meta">
                            {item.count}x ({item.percent}%)
                          </span>
                        </div>
                        <div className="progress-track">
                          <div
                            className="progress-fill tone-danger"
                            style={{ width: `${item.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="card-box">
              <div className="table-header-row">
                <div>
                  <h3 className="section-title">Rekap Nilai Siswa</h3>
                  <p className="score-rule-note">
                    Aturan nilai: 100 per soal tuntas pada percobaan pertama, -10 per percobaan
                    ulang (minimal 60 jika tuntas).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="btn-secondary btn-compact"
                >
                  Ekspor CSV
                </button>
              </div>

              <div className="table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Siswa</th>
                      <th className="num-col">Soal selesai</th>
                      <th className="num-col">Ketuntasan</th>
                      <th className="num-col">Percobaan</th>
                      <th className="num-col">Nilai</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allStudents.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="empty-table-cell">
                          Belum ada data siswa
                        </td>
                      </tr>
                    ) : (
                      allStudents.map((s) => (
                        <tr key={s.id}>
                          <td><strong>{s.username}</strong></td>
                          <td className="num-col">
                            {s.completedQuestions ?? 0}/{s.totalQuestions ?? 0}
                          </td>
                          <td className="num-col">{s.completionRate}%</td>
                          <td className="num-col">{s.totalAttempts}x</td>
                          <td className="num-col"><strong>{s.score}</strong></td>
                          <td>
                            <span className={statusBadgeClass(s.status)}>{s.status}</span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {tab === 'users' && isAdmin && (
          <>
            <div className="card-box">
              <h3 className="section-title">Tambah Akun Baru</h3>
              <form className="inline-create-form" onSubmit={handleCreateUser}>
                <div className="form-field">
                  <label htmlFor="u-username">Username</label>
                  <input
                    id="u-username"
                    type="text"
                    placeholder="Contoh: guru2 atau siswa2"
                    value={newUserUsername}
                    onChange={(e) => setNewUserUsername(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="u-password">Password</label>
                  <input
                    id="u-password"
                    type="text"
                    placeholder="Password awal"
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="u-role">Role</label>
                  <select
                    id="u-role"
                    className="form-select"
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value)}
                  >
                    <option value="student">Siswa (student)</option>
                    <option value="teacher">Guru (teacher)</option>
                    <option value="admin">Admin (admin)</option>
                  </select>
                </div>
                <button type="submit" className="btn-primary">
                  Tambah User
                </button>
              </form>
              {userNotice && (
                <div className={`feedback-box ${userNotice.type}`}>{userNotice.text}</div>
              )}
            </div>

            <div className="card-box">
              <h3 className="section-title">Daftar Akun ({adminUsers.length})</h3>
              <div className="table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Username</th>
                      <th>Role</th>
                      <th className="num-col">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {adminUsers.map((u) => (
                      <tr key={u.id}>
                        <td>{u.id}</td>
                        <td><strong>{u.username}</strong></td>
                        <td>
                          <span
                            className={
                              u.role === 'admin'
                                ? 'badge'
                                : u.role === 'teacher'
                                ? 'badge warning'
                                : 'badge muted'
                            }
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="num-col">
                          <button
                            type="button"
                            className="btn-secondary btn-compact"
                            disabled={u.id === user?.id}
                            onClick={() => handleDeleteUser(u)}
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
