// Beranda Siswa: peta level utama, level kelas, gabung kode kelas, lencana, dan tab peringkat
import { useState } from 'react';
import LeaderboardView from './LeaderboardView';
import SpotlightTour from './SpotlightTour';
import { playSfx } from '../utils/audio';
import {
  SvgArt,
  MoniMascot,
  MonsakunLogo,
  UIIcons,
  BadgeMedal,
  TutorialModal,
  AudioControls,
  useToasts,
  ToastRegion,
} from './MonsakunAssets';

const HOME_TOUR_STEPS = [
  {
    target: '[data-tour="join-class"]',
    fallbackTarget: '.hero-quest-banner',
    title: 'Gabung Kelas Guru',
    body: 'Punya kode 6 digit dari guru? Ketik di sini untuk masuk kelas dan membuka soal khusus kelasmu.',
    mascot: 'moni_01_welcome',
  },
  {
    target: '[data-tour="nav-leaderboard"]',
    fallbackTarget: '[data-tour="nav-leaderboard-mobile"]',
    title: 'Cek Papan Peringkat',
    body: 'Setiap soal tuntas memberi 60–100 poin. Lihat posisimu dan teman sekelas di menu Peringkat!',
    mascot: 'moni_07_cheerful',
  },
  {
    target: '[data-tour="first-level"]',
    title: 'Mulai dari Level 1',
    body: 'Level terbuka berurutan dari Level 1. Yuk buka Level 1 sekarang untuk melihat cara menyusun kartu!',
    mascot: 'moni_02_guiding',
    nextLabel: 'Mulai Level 1 →',
  },
];

// Cocokkan tema latar kartu dengan operasi cerita pada judul atau persamaan agar ikon ilustrasi selalu akurat.
function getLevelThemeIdx(lvl, idx) {
  const title = String(lvl?.title || '').toLowerCase();
  if (/(penjumlahan|menjumlah|tambah)/.test(title)) return 1;
  if (/(pengurangan|mengurang|kurang|selisih)/.test(title)) return 2;
  if (/(perkalian|mengali|\bkali\b)/.test(title)) return 3;
  if (/(pembagian|membagi|\bbagi\b)/.test(title)) return 4;

  const eqMatch = String(lvl?.target_equation || '').match(/\d+\s*([+\-−x×*÷/])\s*\d+/i);
  if (eqMatch) {
    const op = eqMatch[1].toLowerCase();
    if (op === '+') return 1;
    if (op === '-' || op === '−') return 2;
    if (op === 'x' || op === '×' || op === '*') return 3;
    if (op === '÷' || op === '/') return 4;
  }

  return (idx % 4) + 1;
}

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
  tourPhase = 'idle',
  onCompleteTour,
  onAdvanceTourToGame,
  onRestartTour,
}) {
  // Navigasi aktif antara 'home' (peta level) dan 'leaderboard' (papan peringkat)
  const [activeNav, setActiveNav] = useState('home');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const { toasts, pushToast } = useToasts();

  const isStaff = user?.role === 'admin' || user?.role === 'teacher';
  const roleLabel = user?.role === 'admin' ? 'Admin' : user?.role === 'teacher' ? 'Guru' : 'Siswa';

  // Kirim kode kelas ke POST /api/student/join-class lalu segarkan daftar level
  const handleJoinClass = async (e) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    try {
      const res = await fetch(`${apiUrl}/student/join-class`, {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ joinCode: joinCodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || 'Gagal bergabung ke kelas.');
      setJoinCodeInput('');
      pushToast(data.message || 'Berhasil bergabung ke kelas!');
      await onRefreshLevels();
    } catch (err) {
      pushToast(err.message || 'Gagal bergabung ke kelas.', 'coral');
    }
  };

  // Pisahkan Soal Utama (class_id null) dari Soal Kelas yang dikelompokkan per nama kelas
  const mainLevels = levels.filter((lvl) => !lvl.class_id);
  const classLevels = levels.filter((lvl) => Boolean(lvl.class_id));
  const classGroups = classLevels.reduce((acc, lvl) => {
    const key = lvl.class_name || `Kelas #${lvl.class_id}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(lvl);
    return acc;
  }, {});

  // Hitung statistik progres keseluruhan untuk 3 kartu statistik di beranda
  const totalQuestionsAll = levels.reduce((sum, l) => sum + (Number(l.totalQuestions) || 0), 0);
  const completedQuestionsAll = levels.reduce(
    (sum, l) => sum + (Number(l.completedQuestions) || 0),
    0
  );
  const completedLevelsAll = levels.filter((l) => Boolean(l.isCompleted)).length;
  const completedMainLevels = mainLevels.filter((l) => Boolean(l.isCompleted)).length;

  // Tentukan status buka/kunci lencana secara otomatis dari progres nyata siswa
  const badges = [
    { id: 'b1', name: 'Langkah Awal', icon: 'star', unlocked: completedQuestionsAll >= 1 },
    {
      id: 'b2',
      name: 'Ahli Level 1',
      icon: 'plusminus',
      unlocked: Boolean(mainLevels[0]?.isCompleted),
    },
    { id: 'b3', name: '10 Soal Tuntas', icon: 'crown', unlocked: completedQuestionsAll >= 10 },
    {
      id: 'b4',
      name: 'Ahli Level 2',
      icon: 'mul',
      unlocked: Boolean(mainLevels[1]?.isCompleted),
    },
    {
      id: 'b5',
      name: 'Aktif di Kelas',
      icon: 'div',
      unlocked: studentClasses.length >= 1 || classLevels.some((l) => l.completedQuestions > 0),
    },
    {
      id: 'b6',
      name: 'Juara Semua',
      icon: 'cup',
      unlocked: mainLevels.length > 0 && completedMainLevels >= mainLevels.length,
    },
  ];
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  // Pilih level aktif pertama yang belum tuntas dan tidak terkunci untuk banner quest atas
  const bannerLevel =
    mainLevels.find((l) => !l.isCompleted && !l.isLocked) ||
    classLevels.find((l) => !l.isCompleted && !l.isLocked) ||
    mainLevels[0] ||
    levels[0] ||
    null;

  // Tangani klik level: blokir dengan SFX terkunci jika masih terkunci, atau muat GameWorkspace
  const handleSelectLevel = async (lvl) => {
    if (lvl.isLocked) {
      playSfx('locked');
      pushToast(
        `Selesaikan Level ${Math.max(1, lvl.level_number - 1)} terlebih dahulu untuk membuka Level ${lvl.level_number}.`,
        'coral'
      );
      return;
    }
    playSfx('click');
    const result = await onStartLevel(lvl.id);
    if (result && !result.ok && !result.silent) {
      pushToast(result.message || 'Gagal memuat soal level.', 'coral');
    }
  };

  const bannerTotal = Number(bannerLevel?.totalQuestions) || 10;
  const bannerDone = Number(bannerLevel?.completedQuestions) || 0;
  const bannerRemain = Math.max(0, bannerTotal - bannerDone);

  const primaryClassLabel =
    studentClasses[0]?.name || (isStaff ? 'Mode Pratinjau' : 'Siswa MONIMATH');

  return (
    <div className="student-shell">
      {/* Sidebar kiri tetap (desktop) berisi profil MONI, menu navigasi, suara, dan keluar */}
      <aside className="student-sidebar">
        <div className="student-sidebar-cap">
          <MonsakunLogo variant="inverse" size="sm" />
        </div>
        <div className="student-profile-block">
          <div className="student-avatar-ring">
            <MoniMascot name="moni_07_cheerful" />
          </div>
          <div className="student-user-name">{user?.username}</div>
          <div className="student-user-meta">
            {primaryClassLabel} · {roleLabel}
          </div>
        </div>

        <nav className="student-nav-list" aria-label="Menu Siswa">
          <button
            type="button"
            className={`student-nav-btn ${activeNav === 'home' ? 'active' : ''}`}
            onClick={() => {
              playSfx('switch');
              setActiveNav('home');
            }}
          >
            {UIIcons.home}
            <span>Beranda</span>
          </button>
          <button
            type="button"
            data-tour="nav-leaderboard"
            className={`student-nav-btn ${activeNav === 'leaderboard' ? 'active' : ''}`}
            onClick={() => {
              playSfx('switch');
              setActiveNav('leaderboard');
            }}
          >
            {UIIcons.trophy}
            <span>Peringkat</span>
          </button>
          <button
            type="button"
            className="student-nav-btn"
            onClick={() => {
              playSfx('click');
              setTutorialOpen(true);
            }}
          >
            {UIIcons.help}
            <span>Cara Main</span>
          </button>
        </nav>

        {isStaff && (
          <div className="student-staff-shortcut">
            <button type="button" className="student-staff-btn" onClick={onOpenStaffPanel}>
              {UIIcons.monitor}
              <span>{user?.role === 'admin' ? 'Panel Admin' : 'Panel Guru'}</span>
            </button>
          </div>
        )}

        <div className="student-sidebar-foot">
          <AudioControls variant="sidebar" />
          <button type="button" className="logout-btn" onClick={onLogout}>
            {UIIcons.logout}
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Konten utama beranda atau papan peringkat */}
      <main className="student-main view-animate">
        {activeNav === 'leaderboard' ? (
          <LeaderboardView apiUrl={apiUrl} authHeaders={authHeaders} />
        ) : (
          <>
        <h1 className="page-greet-title">Halo, {user?.username}!</h1>
        <p className="page-greet-sub">Siap menyusun soal cerita hari ini?</p>

        {/* Banner quest aktif dengan progres per segmen dan maskot MONI */}
        {bannerLevel && (
          <section className="hero-quest-banner">
            <div className="quest-banner-content">
              <div className="quest-seg-row">
                {Array.from({ length: Math.min(12, Math.max(1, bannerTotal)) }).map((_, i) => (
                  <span key={i} className={`quest-seg-pill ${i < bannerDone ? 'done' : ''}`} />
                ))}
                <span className="quest-seg-label num">
                  {bannerDone} / {bannerTotal} soal Level {bannerLevel.level_number}
                </span>
              </div>
              <h2 className="quest-banner-title">
                {bannerRemain > 0
                  ? `Semangat! Tinggal ${bannerRemain} soal lagi untuk menuntaskan ${bannerLevel.title}.`
                  : `Luar biasa! Seluruh soal pada ${bannerLevel.title} telah kamu tuntaskan!`}
              </h2>
              <button
                type="button"
                className="btn-gold-3d btn-sm"
                onClick={() => handleSelectLevel(bannerLevel)}
              >
                {bannerDone > 0 && !bannerLevel.isCompleted
                  ? `Lanjutkan Level ${bannerLevel.level_number}`
                  : bannerLevel.isCompleted
                  ? 'Mainkan Lagi'
                  : `Mulai Level ${bannerLevel.level_number}`}
              </button>
            </div>
            <MoniMascot
              name={bannerRemain === 0 ? 'moni_08_overjoyed' : 'moni_01_welcome'}
              className="quest-banner-mascot"
            />
          </section>
        )}

        {/* Tiga kartu ringkasan progres belajar siswa */}
        <section className="bookr-stats-grid" aria-label="Ringkasan Belajar">
          <div className="bookr-stat-card coral">
            <span className="bookr-stat-label">Soal Tuntas</span>
            <span className="bookr-stat-value num">
              {completedQuestionsAll} / {totalQuestionsAll}
            </span>
            <SvgArt name="bookr_emblem_coin" className="bookr-stat-emblem" />
          </div>
          <div className="bookr-stat-card blue">
            <span className="bookr-stat-label">Level Selesai</span>
            <span className="bookr-stat-value num">
              {completedLevelsAll} dari {levels.length}
            </span>
            <SvgArt name="bookr_emblem_crown" className="bookr-stat-emblem" />
          </div>
          <div className="bookr-stat-card emerald">
            <span className="bookr-stat-label">Lencana Terbuka</span>
            <span className="bookr-stat-value num">
              {unlockedCount} / {badges.length}
            </span>
            <SvgArt name="bookr_emblem_trophy" className="bookr-stat-emblem" />
          </div>
        </section>

        {/* Bar gabung kelas lewat kode 6 digit khusus role student */}
        {user?.role === 'student' && (
          <section className="join-class-bar" data-tour="join-class" aria-label="Gabung Kelas">
            <form className="join-class-form-inline" onSubmit={handleJoinClass}>
              <span className="join-class-title">Gabung Kelas</span>
              <input
                type="text"
                className="join-code-input"
                placeholder="KODE 6 DIGIT"
                maxLength={12}
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                required
              />
              <button
                type="submit"
                className="btn-primary"
                style={{ minHeight: 42, padding: '0 20px', borderRadius: 12 }}
              >
                Gabung
              </button>
            </form>

            {studentClasses.length > 0 && (
              <>
                <div className="join-divider" />
                <div className="joined-chips-wrap">
                  <span className="joined-meta-label">Kelas diikuti:</span>
                  {studentClasses.map((cls, idx) => (
                    <span
                      key={cls.id}
                      className={`class-chip ${idx % 2 === 0 ? 'blue' : 'violet'}`}
                    >
                      {cls.name} · {cls.join_code} · Guru: {cls.teacher_name}
                    </span>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {/* Daftar kartu Soal Utama (terkunci berurutan per level) */}
        {mainLevels.length > 0 && (
          <>
            <div className="sec-head">
              <h2 className="sec-title">Soal Utama</h2>
              <span className="sec-meta">
                Selesaikan level sebelumnya untuk membuka level berikutnya
              </span>
            </div>
            <section className="levels-adventure-grid">
              {mainLevels.map((lvl, idx) => {
                const themeIdx = getLevelThemeIdx(lvl, idx);
                const done = Number(lvl.completedQuestions) || 0;
                const total = Number(lvl.totalQuestions) || 0;
                const isDone = Boolean(lvl.isCompleted);
                const isLocked = Boolean(lvl.isLocked);
                const isStarted = !isLocked && done > 0 && !isDone;

                return (
                  <article
                    key={lvl.id}
                    data-tour={idx === 0 ? 'first-level' : undefined}
                    className={`adventure-card lvl-${themeIdx} ${isLocked ? 'is-locked' : ''}`}
                    role="button"
                    tabIndex={0}
                    aria-disabled={isLocked}
                    onClick={() => handleSelectLevel(lvl)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectLevel(lvl);
                      }
                    }}
                  >
                    <div className="adventure-card-top">
                      <div className="adv-status-pill num">
                        {isLocked ? (
                          <>
                            {UIIcons.lock}
                            <span>Terkunci</span>
                          </>
                        ) : isDone ? (
                          <>
                            {UIIcons.check}
                            <span>Tuntas</span>
                          </>
                        ) : isStarted ? (
                          <span>
                            Sedang Dikerjakan {done}/{total}
                          </span>
                        ) : (
                          <span>Belum Mulai</span>
                        )}
                      </div>
                      <div className="adv-meta-kicker num">
                        LEVEL {lvl.level_number} · {isDone ? `${total}/${total}` : total} SOAL
                      </div>
                      <h3 className="adv-card-title">{lvl.title}</h3>
                    </div>

                    <div className="adventure-card-cta">
                      {isLocked ? (
                        <span className="btn-locked-pill">
                          {UIIcons.lock}
                          <span>Selesaikan Level {Math.max(1, lvl.level_number - 1)}</span>
                        </span>
                      ) : isStarted ? (
                        <span className="btn-gold-3d btn-sm">Lanjutkan Level</span>
                      ) : (
                        <span className="btn-white-pill">
                          {isDone ? 'Mainkan Lagi' : 'Mulai Level'}
                        </span>
                      )}
                    </div>

                    <SvgArt name={`scene_level_${themeIdx}`} className="adventure-scene-art" />
                  </article>
                );
              })}
            </section>
          </>
        )}

        {/* Daftar Soal Kelas yang dikelompokkan berdasarkan kelas yang diikuti */}
        {Object.entries(classGroups).map(([className, groupLevels]) => (
          <div key={className}>
            <div className="sec-head">
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
                <h2 className="sec-title">Soal Kelas</h2>
                <span className="sec-meta">{className}</span>
              </div>
            </div>
            <section className="class-levels-grid">
              {groupLevels.map((lvl, idx) => {
                const done = Number(lvl.completedQuestions) || 0;
                const total = Number(lvl.totalQuestions) || 0;
                const isDone = Boolean(lvl.isCompleted);
                const isLocked = Boolean(lvl.isLocked);
                const isStarted = !isLocked && done > 0 && !isDone;

                return (
                  <article
                    key={lvl.id}
                    className={`class-level-card ${isLocked ? 'is-locked' : ''}`}
                  >
                    <div className="class-level-left">
                      <div className={`class-level-icon ${idx % 2 === 0 ? 'blue' : 'violet'}`}>
                        {isLocked ? UIIcons.lock : idx % 2 === 0 ? UIIcons.book : UIIcons.bolt}
                      </div>
                      <div>
                        <h3 className="class-level-name">
                          Level {lvl.level_number} · {lvl.title}
                        </h3>
                        <p className="class-level-sub num">
                          {isLocked
                            ? `Terkunci · Selesaikan Level ${Math.max(1, lvl.level_number - 1)} dulu`
                            : isDone
                            ? `Tuntas ${total}/${total} soal`
                            : isStarted
                            ? `Sedang Dikerjakan ${done}/${total} soal`
                            : `Belum Mulai · ${total} soal cerita`}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className={
                        isLocked
                          ? 'btn-soft'
                          : isStarted || isDone
                          ? 'btn-primary'
                          : 'btn-soft btn-soft-blue'
                      }
                      style={{ minHeight: 40, padding: '0 18px', borderRadius: 999 }}
                      onClick={() => handleSelectLevel(lvl)}
                    >
                      {isLocked ? (
                        <>
                          {UIIcons.lock}
                          <span>Terkunci</span>
                        </>
                      ) : isDone ? (
                        'Mainkan Lagi'
                      ) : isStarted ? (
                        'Lanjutkan'
                      ) : (
                        'Mulai'
                      )}
                    </button>
                  </article>
                );
              })}
            </section>
          </div>
        ))}

        {levels.length === 0 && (
          <div className="card-box" style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
            Belum ada paket soal cerita yang tersedia saat ini.
          </div>
        )}

        {/* Rak lencana pencapaian siswa */}
        <div className="sec-head">
          <h2 className="sec-title">Koleksi Lencana</h2>
          <span className="sec-meta num">
            {unlockedCount} dari {badges.length} lencana terbuka
          </span>
        </div>
        <section className="badges-shelf-tray">
          {badges.map((b) => (
            <div key={b.id} className={`badge-item ${b.unlocked ? 'unlocked' : 'locked'}`}>
              <div className="badge-medal">
                <BadgeMedal type={b.icon} unlocked={b.unlocked} />
              </div>
              <span className="badge-name">{b.name}</span>
            </div>
          ))}
        </section>
          </>
        )}
      </main>

      {/* Navigasi bawah khusus tampilan mobile (menggantikan sidebar) */}
      <nav className="mobile-bottom-nav" aria-label="Navigasi Bawah">
        <button
          type="button"
          className={`mob-nav-item ${activeNav === 'home' ? 'active' : ''}`}
          onClick={() => setActiveNav('home')}
        >
          {UIIcons.home}
          <span>Beranda</span>
        </button>
        <button
          type="button"
          data-tour="nav-leaderboard-mobile"
          className={`mob-nav-item ${activeNav === 'leaderboard' ? 'active' : ''}`}
          onClick={() => setActiveNav('leaderboard')}
        >
          {UIIcons.trophy}
          <span>Peringkat</span>
        </button>
        <button type="button" className="mob-nav-item" onClick={() => setTutorialOpen(true)}>
          {UIIcons.help}
          <span>Cara Main</span>
        </button>
        {isStaff && (
          <button type="button" className="mob-nav-item" onClick={onOpenStaffPanel}>
            {UIIcons.monitor}
            <span>Panel</span>
          </button>
        )}
        <button type="button" className="mob-nav-item" onClick={onLogout}>
          {UIIcons.logout}
          <span>Keluar</span>
        </button>
      </nav>

      <SpotlightTour
        key="home-tour"
        open={tourPhase === 'home' && activeNav === 'home' && levels.length > 0}
        steps={HOME_TOUR_STEPS}
        stepOffset={0}
        totalSteps={7}
        onSkip={onCompleteTour}
        onComplete={async () => {
          const firstLvl = mainLevels[0] || levels[0];
          const res = onAdvanceTourToGame ? await onAdvanceTourToGame(firstLvl?.id) : null;
          if (res && !res.ok && !res.silent && res.message) {
            pushToast(res.message, 'coral');
          }
        }}
      />
      <TutorialModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        onStartTour={
          onRestartTour
            ? () => {
                setActiveNav('home');
                onRestartTour();
              }
            : null
        }
      />
      <ToastRegion toasts={toasts} />
    </div>
  );
}
