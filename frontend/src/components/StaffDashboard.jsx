import { useState, useEffect, useCallback } from 'react';
import ClassesTab from './ClassesTab';
import QuestionsTab from './QuestionsTab';
import { UIIcons, ConfirmDialog, useToasts, ToastRegion } from './MonsakunAssets';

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

  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState('student');
  const [userNotice, setUserNotice] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const { toasts, pushToast } = useToasts();

  const loadDashboardData = useCallback(
    async (classId) => {
      const headers = authHeaders();
      const dashQuery = classId ? `?classId=${encodeURIComponent(classId)}` : '';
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
        return { unauthorized: true };
      }
      const payloads = await Promise.all(responses.map((r) => r.json()));
      if (!responses[0].ok) throw new Error(payloads[0].error || payloads[0].message);
      if (!responses[1].ok) throw new Error(payloads[1].error || payloads[1].message);
      if (!responses[2].ok) throw new Error(payloads[2].error || payloads[2].message);
      return {
        unauthorized: false,
        dash: payloads[0],
        levels: payloads[1],
        classes: payloads[2],
        users: isAdmin && responses[3]?.ok ? payloads[3] : null,
      };
    },
    [apiUrl, isAdmin, authHeaders]
  );

  const fetchAll = useCallback(
    async (classIdOverride = undefined) => {
      const activeClassId = classIdOverride !== undefined ? classIdOverride : selectedClassId;
      setLoading(true);
      setError('');
      try {
        const result = await loadDashboardData(activeClassId);
        if (result.unauthorized) {
          onUnauthorized();
          return;
        }
        setAdminData(result.dash);
        setAdminLevels(result.levels);
        setAdminClasses(result.classes);
        if (result.users) setAdminUsers(result.users);
      } catch (err) {
        setError(err.message || 'Gagal memuat data dashboard.');
      } finally {
        setLoading(false);
      }
    },
    [selectedClassId, loadDashboardData, onUnauthorized]
  );

  useEffect(() => {
    let cancelled = false;
    loadDashboardData(selectedClassId)
      .then((result) => {
        if (cancelled) return;
        if (result.unauthorized) {
          onUnauthorized();
          return;
        }
        setAdminData(result.dash);
        setAdminLevels(result.levels);
        setAdminClasses(result.classes);
        if (result.users) setAdminUsers(result.users);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Gagal memuat data dashboard.');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedClassId, loadDashboardData, onUnauthorized]);

  const handleDownloadCsv = async () => {
    try {
      const query = selectedClassId ? `?classId=${encodeURIComponent(selectedClassId)}` : '';
      const res = await fetch(`${apiUrl}/admin/export-csv${query}`, { headers: authHeaders() });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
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
      pushToast('Rekap nilai CSV berhasil diunduh (nilai-monsakun.csv)');
    } catch (err) {
      setError(err.message || 'Gagal mengunduh CSV.');
      pushToast(err.message || 'Gagal mengunduh CSV.', 'coral');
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
      const msg = `Akun "${data.username}" (${data.role}) ditambahkan.`;
      setUserNotice({ type: 'correct', text: msg });
      pushToast(msg);
      await fetchAll();
    } catch (err) {
      setUserNotice({ type: 'wrong', text: err.message });
      pushToast(err.message || 'Gagal menambahkan user.', 'coral');
    }
  };

  const handleDeleteUser = (u) => {
    setConfirmDialog({
      title: `Hapus Akun "${u.username}"?`,
      message: `Akun dengan role "${u.role}" ini akan dihapus permanen dari sistem MONSAKUN.`,
      confirmLabel: 'Hapus Akun',
      onConfirm: async () => {
        try {
          const res = await fetch(`${apiUrl}/admin/users/${u.id}`, {
            method: 'DELETE',
            headers: authHeaders(),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.message || data.error);
          const msg = `Akun "${u.username}" dihapus.`;
          setUserNotice({ type: 'correct', text: msg });
          pushToast(msg);
          await fetchAll();
        } catch (err) {
          setUserNotice({ type: 'wrong', text: err.message });
          pushToast(err.message || 'Gagal menghapus user.', 'coral');
        }
      },
    });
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
          <div className="mk-brand-mark">
            <div className="mk-brand-icon">{UIIcons.foxMark}</div>
            <div>
              <span className="mk-brand-title">MONSAKUN</span>
              <div className="mk-brand-sub">{isAdmin ? 'Panel Guru & Admin' : 'Panel Guru'}</div>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Menu panel">
          <button
            type="button"
            className={`sidebar-nav-item ${tab === 'overview' ? 'active' : ''}`}
            onClick={() => setTab('overview')}
          >
            <span>Ringkasan</span>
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
            Login: {user?.username} ({isAdmin ? 'Admin' : 'Guru'})
          </span>
          <button type="button" onClick={onOpenStudentPanel} className="btn-soft btn-full">
            Panel Siswa
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="logout-btn"
            style={{ justifyContent: 'center', width: '100%' }}
          >
            {UIIcons.logout}
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <main className="admin-main view-animate">
        <header className="top-bar">
          <div>
            <h2>
              {tab === 'overview'
                ? 'Ringkasan Kelas'
                : tab === 'classes'
                ? 'Manajemen Kelas'
                : tab === 'questions'
                ? 'Buat & Kelola Soal Cerita'
                : tab === 'users'
                ? 'Kelola User'
                : 'Analitik & Rekap Nilai'}
            </h2>
            <p className="admin-subtitle">
              {tab === 'overview'
                ? 'Pantau progres ketuntasan siswa dan deteksi siapa yang perlu pendampingan.'
                : tab === 'classes'
                ? 'Buat kelas dengan kode gabung otomatis dan kelola anggota siswa.'
                : tab === 'questions'
                ? 'Susun target operasi dan kartu kalimat dengan pratinjau langsung tampilan siswa.'
                : tab === 'users'
                ? 'Tambahkan atau hapus akun siswa, guru, dan admin pada sistem.'
                : 'Pola kesalahan 5 tipe diagnostik, distribusi status, dan ekspor CSV lengkap.'}
            </p>
          </div>
          <div className="admin-header-actions">
            {(tab === 'overview' || tab === 'analytics') && adminClasses.length > 0 && (
              <select
                aria-label="Filter kelas"
                className="class-filter-select"
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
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
              <button type="button" onClick={handleDownloadCsv} className="btn-emerald">
                {UIIcons.download}
                <span>Export CSV</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => fetchAll()}
              className="btn-outline"
              disabled={loading}
            >
              {UIIcons.refresh}
              <span>{loading ? 'Memuat...' : 'Muat Ulang'}</span>
            </button>
          </div>
        </header>

        {error && (
          <div className="feedback-box wrong" style={{ marginBottom: 18, marginTop: 0 }}>
            {error}
          </div>
        )}

        {tab === 'overview' && (
          <>
            <div className="kpi-grid">
              <div className="card-box kpi-card">
                <span className="kpi-label">Jumlah Siswa</span>
                <strong className="kpi-value">{summary.totalStudents}</strong>
                <span className="kpi-meta" style={{ color: 'var(--state-success)' }}>
                  {summary.completedAllCount} tuntas semua soal
                </span>
              </div>
              <div className="card-box kpi-card">
                <span className="kpi-label">Rata-rata Ketuntasan</span>
                <strong className="kpi-value" style={{ color: 'var(--brand-primary)' }}>
                  {summary.avgCompletionRate}%
                </strong>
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
              <h3 className="section-title">Progres Ketuntasan per Level</h3>
              <div className="level-stats-list">
                {levelStats.map((lvl, idx) => (
                  <div key={lvl.id} className="level-stat-row">
                    <div className="level-stat-info">
                      <strong>
                        Level {lvl.levelNumber} · {lvl.title}
                      </strong>
                      <span className="level-stat-meta">
                        {lvl.totalQuestions} soal · {lvl.completedCount}/{lvl.totalStudents} siswa
                        tuntas · rata-rata {lvl.avgAttempts}x coba
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className={`progress-fill ${idx % 2 === 0 ? 'tone-success' : ''}`}
                        style={{ width: `${lvl.completionRate}%` }}
                      />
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
                      {key === 'ALL' ? `Semua (${allStudents.length})` : key}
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
                          <td>
                            <strong>{s.username}</strong>
                          </td>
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
          <ClassesTab
            apiUrl={apiUrl}
            isAdmin={isAdmin}
            adminClasses={adminClasses}
            selectedClassId={selectedClassId}
            authHeaders={authHeaders}
            onClearSelectedClass={() => setSelectedClassId('')}
            onRefresh={fetchAll}
            pushToast={pushToast}
          />
        )}

        {tab === 'questions' && (
          <QuestionsTab
            apiUrl={apiUrl}
            isAdmin={isAdmin}
            adminLevels={adminLevels}
            adminClasses={adminClasses}
            authHeaders={authHeaders}
            onRefresh={fetchAll}
            pushToast={pushToast}
          />
        )}

        {tab === 'analytics' && (
          <>
            <div className="kpi-grid">
              <div className="card-box kpi-card">
                <span className="kpi-label">Rata-rata Skor Kelas</span>
                <strong className="kpi-value" style={{ color: 'var(--brand-primary)' }}>
                  {summary.avgScore}
                </strong>
                <span className="kpi-meta">Skala 0 hingga 100</span>
              </div>
              <div className="card-box kpi-card">
                <span className="kpi-label">Skor Tertinggi</span>
                <strong className="kpi-value" style={{ color: 'var(--state-success)' }}>
                  {summary.highestScore}
                </strong>
                <span className="kpi-meta">Dari {summary.totalStudents} siswa</span>
              </div>
              <div className="card-box kpi-card">
                <span className="kpi-label">Skor Terendah</span>
                <strong className="kpi-value" style={{ color: 'var(--state-coral)' }}>
                  {summary.lowestScore}
                </strong>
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
                  5 Pola Kesalahan Siswa ({summary.totalErrorsLogged} tercatat)
                </h3>
                {summary.totalErrorsLogged === 0 ? (
                  <p className="admin-subtitle">
                    Belum ada catatan kesalahan jawaban pada cakupan kelas ini.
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
                  <p className="admin-subtitle" style={{ fontSize: 12.5 }}>
                    Aturan nilai: 100 poin percobaan pertama, dikurangi 10 per percobaan ulang
                    (minimal 60 jika tuntas).
                  </p>
                </div>
                <button type="button" onClick={handleDownloadCsv} className="btn-soft btn-soft-blue">
                  {UIIcons.download}
                  <span>Ekspor CSV</span>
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
                          <td>
                            <strong>{s.username}</strong>
                          </td>
                          <td className="num-col">
                            {s.completedQuestions ?? 0}/{s.totalQuestions ?? 0}
                          </td>
                          <td className="num-col">{s.completionRate}%</td>
                          <td className="num-col">{s.totalAttempts}x</td>
                          <td className="num-col">
                            <strong>{s.score}</strong>
                          </td>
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
                    type="password"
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
                  {UIIcons.plus}
                  <span>Tambah User</span>
                </button>
              </form>
              {userNotice && (
                <div className={`feedback-box ${userNotice.type}`}>{userNotice.text}</div>
              )}
            </div>

            <div className="card-box">
              <h3 className="section-title">Daftar Akun Terdaftar ({adminUsers.length})</h3>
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
                        <td>
                          <strong>{u.username}</strong>
                        </td>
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
                            className="btn-danger-soft"
                            disabled={u.id === user?.id}
                            onClick={() => handleDeleteUser(u)}
                          >
                            {UIIcons.trash}
                            <span>Hapus</span>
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

      <ConfirmDialog dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />
      <ToastRegion toasts={toasts} />
    </div>
  );
}
