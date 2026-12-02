// Komponen papan peringkat siswa (dipakai di tab Peringkat Siswa dan StaffDashboard)
import { useState, useEffect } from 'react';
import { ClassSelect } from './MonsakunAssets';

// Format angka poin memakai pemisah ribuan lokal Indonesia
const formatPoints = (val) => Number(val || 0).toLocaleString('id-ID');

// Ambil inisial 1-2 huruf dari username untuk avatar bulat di podium Top 3
const getInitials = (name) => {
  const clean = String(name || '?').trim();
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
};

// Metadata gaya dan label untuk tiga peringkat teratas
const PODIUM_META = {
  1: { tier: 'gold', label: 'JUARA 1 · EMAS' },
  2: { tier: 'silver', label: 'JUARA 2 · PERAK' },
  3: { tier: 'bronze', label: 'JUARA 3 · PERUNGGU' },
};

export default function LeaderboardView({
  apiUrl,
  authHeaders,
  onUnauthorized,
  embedded = false,
  initialClassId = '',
}) {
  // Scope 'all' untuk semua siswa atau 'class' untuk peringkat per kelas tertentu
  const [scope, setScope] = useState(initialClassId ? 'class' : 'all');
  const [classId, setClassId] = useState(initialClassId ? String(initialClassId) : '');
  const [classes, setClasses] = useState([]);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Ambil ulang data peringkat dari GET /api/leaderboard setiap cakupan atau kelas berubah
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ scope });
    if (scope === 'class' && classId) {
      params.set('classId', classId);
    }
    fetch(`${apiUrl}/leaderboard?${params.toString()}`, { headers: authHeaders() })
      .then(async (res) => {
        if (res.status === 401) {
          if (!cancelled && onUnauthorized) onUnauthorized();
          return null;
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || data.message || 'Gagal memuat peringkat.');
        return data;
      })
      .then((data) => {
        if (cancelled || !data) return;
        setError('');
        setClasses(Array.isArray(data.classes) ? data.classes : []);
        setEntries(Array.isArray(data.entries) ? data.entries : []);
        if (scope === 'class' && data.activeClassId && !classId) {
          setClassId(String(data.activeClassId));
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Gagal memuat papan peringkat.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [apiUrl, authHeaders, onUnauthorized, scope, classId]);

  const activeClassObj = classes.find((c) => String(c.id) === String(classId)) || classes[0] || null;
  const top3 = entries.slice(0, 3);
  // Susun [Juara 2, Juara 1, Juara 3] agar Juara 1 berdiri di tengah pada grid desktop
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  return (
    <div className="lb-wrap view-animate">
      {/* Header judul dan kontrol filter Semua Siswa / Per Kelas */}
      <div className={`lb-head-row ${embedded ? 'is-embedded' : ''}`}>
        {!embedded && (
          <div>
            <h1 className="page-greet-title" style={{ marginBottom: 4 }}>
              Papan Peringkat
            </h1>
            <p className="page-greet-sub" style={{ marginBottom: 0 }}>
              Skor dihitung dari ketuntasan soal (60–100 poin/soal) dan efisiensi percobaan.
            </p>
          </div>
        )}

        <div className="lb-controls">
          <div className="lb-scope-toggle" role="tablist" aria-label="Cakupan peringkat">
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'all'}
              className={`lb-scope-btn ${scope === 'all' ? 'active' : ''}`}
              onClick={() => setScope('all')}
            >
              Semua Siswa
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scope === 'class'}
              className={`lb-scope-btn ${scope === 'class' ? 'active' : ''}`}
              disabled={classes.length === 0}
              onClick={() => {
                setScope('class');
                if (!classId && classes[0]) setClassId(String(classes[0].id));
              }}
            >
              {classes.length === 1 && activeClassObj
                ? `Per Kelas (${activeClassObj.name})`
                : 'Per Kelas'}
            </button>
          </div>

          {scope === 'class' && classes.length > 1 && (
            <ClassSelect
              ariaLabel="Pilih kelas peringkat"
              value={classId}
              onChange={(val) => setClassId(val)}
              options={classes.map((c) => ({
                value: String(c.id),
                label: c.name,
                meta: c.join_code,
              }))}
            />
          )}
        </div>
      </div>

      {error && <div className="feedback-box wrong">{error}</div>}

      {loading ? (
        <div className="card-box" style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
          Memuat papan peringkat...
        </div>
      ) : entries.length === 0 ? (
        <div className="card-box" style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
          Belum ada data peringkat siswa pada cakupan ini.
        </div>
      ) : (
        <>
          {/* Podium Top 3 dengan mahkota khusus peringkat 1 */}
          <section className="lb-podium-grid" aria-label="Tiga Besar Peringkat">
            {podiumOrder.map((entry) => {
              const meta = PODIUM_META[entry.rank] || PODIUM_META[3];
              return (
                <article
                  key={entry.userId}
                  className={`lb-podium-card tier-${meta.tier} ${
                    entry.isCurrentUser ? 'is-me' : ''
                  }`}
                >
                  {entry.rank === 1 && (
                    <div className="lb-crown-icon" aria-hidden="true">
                      <svg width="26" height="22" viewBox="0 0 28 22" fill="none">
                        <path
                          d="M3 19L1 6L9 11L14 2L19 11L27 6L25 19H3Z"
                          fill="#F59E0B"
                          stroke="#D97706"
                          strokeWidth="1.6"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  )}
                  <div className={`lb-podium-avatar tier-${meta.tier}`}>
                    {getInitials(entry.username)}
                  </div>
                  <span className={`lb-podium-label tier-${meta.tier}`}>{meta.label}</span>
                  <h3 className="lb-podium-name">
                    {entry.username}
                    {entry.isCurrentUser && <span className="lb-me-pill">Kamu</span>}
                  </h3>
                  <div className="lb-podium-points num">{formatPoints(entry.totalPoints)} poin</div>
                  <div className="lb-podium-meta num">
                    {entry.completedQuestions}/{entry.totalQuestions} soal · {entry.completedLevels}{' '}
                    level tuntas
                  </div>
                </article>
              );
            })}
          </section>

          {/* Tabel peringkat lengkap beserta penanda baris pengguna aktif */}
          <section className="card-box">
            <div className="table-header-row">
              <h3 className="section-title">Daftar Peringkat Lengkap</h3>
              <span className="sec-meta num">{entries.length} siswa</span>
            </div>
            <div className="table-wrap">
              <table className="admin-table lb-table">
                <thead>
                  <tr>
                    <th className="num-col" style={{ width: 96 }}>
                      Peringkat
                    </th>
                    <th>Siswa</th>
                    <th>Kelas</th>
                    <th className="num-col">Ketuntasan</th>
                    <th className="num-col">Rata-rata Skor</th>
                    <th className="num-col">Total Skor</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => (
                    <tr key={entry.userId} className={entry.isCurrentUser ? 'lb-row-me' : ''}>
                      <td className="num-col">
                        <span className={`lb-rank-pill rank-${entry.rank <= 3 ? entry.rank : 'other'}`}>
                          #{entry.rank}
                        </span>
                      </td>
                      <td>
                        <div className="lb-student-cell">
                          <strong>{entry.username}</strong>
                          {entry.isCurrentUser && <span className="lb-me-pill">Kamu</span>}
                        </div>
                      </td>
                      <td>{entry.className}</td>
                      <td className="num-col">
                        {entry.completedQuestions}/{entry.totalQuestions} soal
                      </td>
                      <td className="num-col">{entry.avgScorePerQuestion}</td>
                      <td className="num-col">
                        <strong className="lb-total-score">{formatPoints(entry.totalPoints)}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
