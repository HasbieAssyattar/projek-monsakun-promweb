// Tab Manajemen Kelas di StaffDashboard (buat kelas, salin kode gabung, dan kelola anggota)
import { useState } from 'react';
import { UIIcons, ConfirmDialog } from './MonsakunAssets';

export default function ClassesTab({
  apiUrl,
  isAdmin,
  adminClasses,
  selectedClassId,
  authHeaders,
  onClearSelectedClass,
  onRefresh,
  pushToast,
}) {
  const [newClassName, setNewClassName] = useState('');
  const [classNotice, setClassNotice] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');
  const [expandedClassId, setExpandedClassId] = useState(null);
  // Simpan daftar anggota per classId agar tidak perlu fetch ulang jika tidak dibuka
  const [classMembersMap, setClassMembersMap] = useState({});
  const [confirmDialog, setConfirmDialog] = useState(null);

  // Tampilkan umpan balik di bawah form sekaligus munculkan toast notifikasi
  const notify = (text, tone = 'success') => {
    setClassNotice({ type: tone === 'coral' ? 'wrong' : 'correct', text });
    if (pushToast) pushToast(text, tone);
  };

  // Muat daftar siswa anggota kelas dari GET /api/classes/:id/members
  const fetchClassMembers = async (classId) => {
    try {
      const res = await fetch(`${apiUrl}/classes/${classId}/members`, {
        headers: authHeaders(),
      });
      if (!res.ok) return;
      const data = await res.json();
      setClassMembersMap((prev) => ({ ...prev, [classId]: data }));
    } catch {
      // Abaikan error jaringan sesaat saat membuka accordion anggota
    }
  };

  // Buka/tutup tabel anggota kelas dan muat datanya saat dibuka
  const handleToggleMembers = async (classId) => {
    if (expandedClassId === classId) {
      setExpandedClassId(null);
      return;
    }
    setExpandedClassId(classId);
    await fetchClassMembers(classId);
  };

  // Buat kelas baru via POST /api/classes dan dapatkan kode gabung 6 huruf otomatis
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
      notify(`Kelas "${data.name}" dibuat dengan kode ${data.join_code}.`);
      await onRefresh();
    } catch (err) {
      notify(err.message || 'Gagal membuat kelas.', 'coral');
    }
  };

  // Hapus kelas beserta soal kelasnya setelah konfirmasi modal
  const handleDeleteClass = (cls) => {
    setConfirmDialog({
      title: `Hapus Kelas "${cls.name}"?`,
      message: `Kelas berkode ${cls.join_code} beserta seluruh soal kelas di dalamnya akan ikut dihapus.`,
      confirmLabel: 'Hapus Kelas',
      onConfirm: async () => {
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
          notify(`Kelas "${cls.name}" berhasil dihapus.`);
          await onRefresh(cleared ? '' : undefined);
        } catch (err) {
          notify(err.message || 'Gagal menghapus kelas.', 'coral');
        }
      },
    });
  };

  // Keluarkan siswa dari daftar anggota kelas via DELETE /api/classes/:id/members/:studentId
  const handleRemoveMember = (classId, member) => {
    setConfirmDialog({
      title: `Keluarkan "${member.username}"?`,
      message: 'Siswa ini akan dikeluarkan dari daftar anggota kelas.',
      confirmLabel: 'Keluarkan Siswa',
      onConfirm: async () => {
        try {
          const res = await fetch(`${apiUrl}/classes/${classId}/members/${member.id}`, {
            method: 'DELETE',
            headers: authHeaders(),
          });
          if (!res.ok) throw new Error('Gagal mengeluarkan siswa.');
          notify(`Siswa "${member.username}" dikeluarkan dari kelas.`);
          await Promise.all([fetchClassMembers(classId), onRefresh()]);
        } catch (err) {
          notify(err.message || 'Gagal mengeluarkan siswa.', 'coral');
        }
      },
    });
  };

  // Reset seluruh progres soal kelas milik satu siswa via POST .../reset
  const handleResetMemberProgress = (classId, member) => {
    setConfirmDialog({
      title: `Reset Progres "${member.username}"?`,
      message: 'Seluruh progres pengerjaan siswa pada soal kelas ini akan dikembalikan ke nol.',
      confirmLabel: 'Ya, Reset Progres',
      tone: 'primary',
      onConfirm: async () => {
        try {
          const res = await fetch(`${apiUrl}/classes/${classId}/members/${member.id}/reset`, {
            method: 'POST',
            headers: authHeaders(),
          });
          if (!res.ok) throw new Error('Gagal mereset progres siswa.');
          notify(`Progres "${member.username}" di kelas ini telah direset.`);
          await Promise.all([fetchClassMembers(classId), onRefresh()]);
        } catch (err) {
          notify(err.message || 'Gagal mereset progres siswa.', 'coral');
        }
      },
    });
  };

  // Salin kode gabung kelas ke clipboard dan beri feedback singkat pada tombol
  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard?.writeText(code);
      setCopiedCode(code);
      if (pushToast) pushToast(`Kode kelas ${code} disalin ke papan klip`);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? '' : prev)), 1600);
    } catch {
      // Abaikan jika browser membatasi akses clipboard pada konteks non-HTTPS
    }
  };

  return (
    <>
      {/* Form pembuatan kelas baru */}
      <div className="card-box">
        <h3 className="section-title">Buat Kelas Baru</h3>
        <form className="inline-create-form" onSubmit={handleCreateClass}>
          <div className="form-field">
            <label htmlFor="new-class-name">Nama kelas</label>
            <input
              id="new-class-name"
              type="text"
              placeholder="Contoh: Kelas 5A Matematika"
              value={newClassName}
              onChange={(e) => setNewClassName(e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn-primary">
            {UIIcons.plus}
            <span>Buat Kelas &amp; Kode Otomatis</span>
          </button>
        </form>
        {classNotice && (
          <div className={`feedback-box ${classNotice.type}`}>{classNotice.text}</div>
        )}
      </div>

      {/* Daftar kartu kelas beserta aksi salin kode dan tabel anggota */}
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
                    <div className="class-card-heading">
                      <strong className="class-card-title">{cls.name}</strong>
                      <span className="class-code-pill num">{cls.join_code}</span>
                      <span className="level-stat-meta">
                        {cls.student_count} siswa
                        {isAdmin ? ` · Guru: ${cls.teacher_name}` : ''}
                      </span>
                    </div>
                    <div className="admin-header-actions">
                      <button
                        type="button"
                        className="btn-soft btn-soft-blue btn-compact"
                        onClick={() => handleCopyCode(cls.join_code)}
                      >
                        {UIIcons.copy}
                        <span>{copiedCode === cls.join_code ? 'Tersalin' : 'Salin Kode'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn-soft btn-compact"
                        onClick={() => handleToggleMembers(cls.id)}
                      >
                        {isExpanded ? 'Tutup Anggota' : 'Lihat Anggota'}
                      </button>
                      <button
                        type="button"
                        className="btn-danger-soft"
                        onClick={() => handleDeleteClass(cls)}
                      >
                        {UIIcons.trash}
                        <span>Hapus Kelas</span>
                      </button>
                    </div>
                  </div>

                  {/* Tabel anggota kelas yang dapat di-expand per kelas */}
                  {isExpanded && (
                    <div className="class-members-box">
                      {members.length === 0 ? (
                        <p className="admin-subtitle">Belum ada siswa di kelas ini.</p>
                      ) : (
                        <div className="table-wrap">
                          <table className="admin-table">
                            <thead>
                              <tr>
                                <th>Username Siswa</th>
                                <th className="num-col">Soal Selesai</th>
                                <th className="num-col">Total Percobaan</th>
                                <th className="num-col">Aksi</th>
                              </tr>
                            </thead>
                            <tbody>
                              {members.map((m) => (
                                <tr key={m.id}>
                                  <td>
                                    <strong>{m.username}</strong>
                                  </td>
                                  <td className="num-col">{m.completed_questions} soal</td>
                                  <td className="num-col">{m.total_attempts}x</td>
                                  <td className="num-col">
                                    <div className="admin-header-actions" style={{ justifyContent: 'flex-end' }}>
                                      <button
                                        type="button"
                                        className="btn-outline btn-compact"
                                        onClick={() => handleResetMemberProgress(cls.id, m)}
                                      >
                                        Reset Progres
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-danger-soft"
                                        onClick={() => handleRemoveMember(cls.id, m)}
                                      >
                                        Keluarkan
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />
    </>
  );
}
