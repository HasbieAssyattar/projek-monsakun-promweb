import { useState } from 'react';

export default function ClassesTab({
  apiUrl,
  isAdmin,
  adminClasses,
  selectedClassId,
  authHeaders,
  onClearSelectedClass,
  onRefresh,
}) {
  const [newClassName, setNewClassName] = useState('');
  const [classNotice, setClassNotice] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');
  const [expandedClassId, setExpandedClassId] = useState(null);
  const [classMembersMap, setClassMembersMap] = useState({});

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
      await onRefresh();
    } catch (err) {
      setClassNotice({ type: 'wrong', text: err.message });
    }
  };

  const handleDeleteClass = async (cls) => {
    if (!window.confirm(`Hapus kelas "${cls.name}" (${cls.join_code}) beserta soal di dalamnya?`)) {
      return;
    }
    try {
      const res = await fetch(`${apiUrl}/classes/${cls.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal menghapus kelas.');
      const cleared = String(cls.id) === selectedClassId;
      if (cleared) onClearSelectedClass();
      if (expandedClassId === cls.id) setExpandedClassId(null);
      setClassNotice({ type: 'correct', text: `Kelas "${cls.name}" berhasil dihapus.` });
      await onRefresh(cleared ? '' : undefined);
    } catch (err) {
      setClassNotice({ type: 'wrong', text: err.message });
    }
  };

  const handleRemoveMember = async (classId, member) => {
    if (!window.confirm(`Keluarkan siswa "${member.username}" dari kelas ini?`)) return;
    try {
      const res = await fetch(`${apiUrl}/classes/${classId}/members/${member.id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Gagal mengeluarkan siswa.');
      setClassNotice({
        type: 'correct',
        text: `Siswa "${member.username}" dikeluarkan dari kelas.`,
      });
      await Promise.all([fetchClassMembers(classId), onRefresh()]);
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
      setClassNotice({
        type: 'correct',
        text: `Progres "${member.username}" di kelas ini telah direset.`,
      });
      await Promise.all([fetchClassMembers(classId), onRefresh()]);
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

  return (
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
  );
}
