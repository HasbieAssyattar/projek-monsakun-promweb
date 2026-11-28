import { useState } from 'react';

export default function StudentLevelsView({
  apiUrl,
  user,
  levels,
  studentClasses,
  authHeaders,
  onStartLevel,
  onRefreshLevels,
  onOpenStaffPanel,
  onLogout,
}) {
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joinNotice, setJoinNotice] = useState(null);

  const isStaff = user?.role === 'admin' || user?.role === 'teacher';

  const handleJoinClass = async (e) => {
    e.preventDefault();
    setJoinNotice(null);
    try {
      const res = await fetch(`${apiUrl}/student/join-class`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ joinCode: joinCodeInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal bergabung ke kelas.');
      setJoinCodeInput('');
      setJoinNotice({ type: 'correct', text: data.message });
      await onRefreshLevels();
    } catch (err) {
      setJoinNotice({ type: 'wrong', text: err.message || 'Gagal bergabung ke kelas.' });
    }
  };

  const mainLevels = levels.filter((lvl) => !lvl.class_id);
  const classLevels = levels.filter((lvl) => Boolean(lvl.class_id));
  const classGroups = classLevels.reduce((acc, lvl) => {
    const key = lvl.class_name || `Kelas #${lvl.class_id}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(lvl);
    return acc;
  }, {});

  const renderLevelCard = (lvl) => (
    <div key={lvl.id} className="card-box level-card">
      <div className="level-header">
        <span className="badge">Level {lvl.level_number}</span>
        {lvl.isCompleted ? (
          <span className="badge success">Selesai</span>
        ) : (
          <span className="badge muted">
            {lvl.completedQuestions ?? 0}/{lvl.totalQuestions ?? 0} soal
          </span>
        )}
      </div>
      <h4>{lvl.title}</h4>
      <p className="level-equation-line">
        Progres <strong>{lvl.completedQuestions ?? 0}/{lvl.totalQuestions ?? 0} soal</strong>
      </p>
      <button type="button" className="btn-primary" onClick={() => onStartLevel(lvl.id)}>
        {lvl.isCompleted
          ? 'Mainkan Lagi'
          : (lvl.completedQuestions ?? 0) > 0
          ? 'Lanjutkan Level'
          : 'Mulai Level'}
      </button>
    </div>
  );

  return (
    <div className="container">
      <header className="top-bar">
        <h2>Halo, {user?.username}</h2>
        <div className="admin-header-actions">
          {isStaff && (
            <button type="button" onClick={onOpenStaffPanel} className="btn-secondary">
              {user?.role === 'admin' ? 'Kembali ke Admin' : 'Kembali ke Panel Guru'}
            </button>
          )}
          <button type="button" onClick={onLogout} className="btn-secondary">
            Keluar
          </button>
        </div>
      </header>

      {user?.role === 'student' && (
        <div className="card-box join-class-panel">
          <h3 className="section-title">Kelas Saya</h3>
          <form className="join-class-row" onSubmit={handleJoinClass}>
            <input
              type="text"
              className="join-class-input"
              placeholder="KODE KELAS"
              maxLength={12}
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              required
            />
            <button type="submit" className="btn-primary">
              Gabung Kelas
            </button>
          </form>
          {joinNotice && (
            <div className={`feedback-box ${joinNotice.type}`}>{joinNotice.text}</div>
          )}
          {studentClasses.length > 0 && (
            <div className="joined-classes-list">
              {studentClasses.map((cls) => (
                <div key={cls.id} className="joined-class-chip">
                  <strong>{cls.name}</strong>
                  <span>
                    · {cls.join_code} · Guru: {cls.teacher_name}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {mainLevels.length > 0 && (
        <>
          <h3 className="page-section-title">Soal Utama</h3>
          <div className="level-grid">{mainLevels.map(renderLevelCard)}</div>
        </>
      )}

      {Object.entries(classGroups).map(([className, groupLevels]) => (
        <div key={className} style={{ marginTop: mainLevels.length > 0 ? 28 : 0 }}>
          <h3 className="page-section-title">Soal Kelas — {className}</h3>
          <div className="level-grid">{groupLevels.map(renderLevelCard)}</div>
        </div>
      ))}

      {levels.length === 0 && (
        <p className="admin-subtitle">Belum ada soal yang tersedia.</p>
      )}
    </div>
  );
}
