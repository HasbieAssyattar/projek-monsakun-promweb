import { TopBar } from '../components/TopBar';
import {
  CheckCircleIcon,
  LockIcon,
  LogOutIcon,
  AlertCircleIcon,
  RotateCcwIcon,
} from '../components/Icons';

export function LevelSelect({
  user,
  levels,
  isLoading,
  error,
  openingLevelId,
  onRetry,
  onSelectLevel,
  onLogout,
}) {
  const completedCount = levels.filter((lvl) => lvl.isCompleted).length;

  return (
    <>
      <TopBar>
        <span className="user-pill">Siswa: {user.username}</span>
        <button type="button" onClick={onLogout} className="btn btn-secondary">
          <LogOutIcon />
          <span>Keluar</span>
        </button>
      </TopBar>

      <div className="section-head">
        <div>
          <h1>Pilih Tantangan Soal Cerita</h1>
          <p className="section-subtitle">
            Selesaikan level secara berurutan untuk membuka tantangan berikutnya.
          </p>
        </div>
        {levels.length > 0 ? (
          <div className="progress-summary">
            Selesai: {completedCount} / {levels.length} Level
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="form-error" role="alert" aria-live="polite">
          <AlertCircleIcon />
          <span>{error}</span>
          <button type="button" onClick={onRetry} className="btn btn-secondary">
            <RotateCcwIcon />
            <span>Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="empty-state" role="status" aria-live="polite">
          Memuat daftar level…
        </div>
      ) : null}

      {!isLoading && !error && levels.length === 0 ? (
        <div className="empty-state">Belum ada level soal yang tersedia.</div>
      ) : null}

      {!isLoading && levels.length > 0 ? (
        <div className="level-grid">
          {levels.map((lvl) => {
            const isLocked = !lvl.isUnlocked;
            const isOpening = openingLevelId === lvl.id;

            return (
              <article
                key={lvl.id}
                className={`surface-card level-card ${isLocked ? 'is-locked' : ''}`}
              >
                <div className="level-card-body">
                  <div className="level-card-top">
                    <span className="badge">Level {lvl.level_number}</span>
                    {lvl.isCompleted ? (
                      <span className="badge success">
                        <CheckCircleIcon />
                        <span>Selesai</span>
                      </span>
                    ) : isLocked ? (
                      <span className="badge locked">
                        <LockIcon />
                        <span>Terkunci</span>
                      </span>
                    ) : null}
                  </div>

                  <h2>{lvl.title}</h2>
                  <p className="level-instruction">{lvl.instruction}</p>
                  <div className="equation-pill" aria-label={`Target operasi ${lvl.target_equation}`}>
                    {lvl.target_equation}
                  </div>
                </div>

                <button
                  type="button"
                  className={`btn ${lvl.isCompleted ? 'btn-secondary' : 'btn-primary'} btn-full`}
                  disabled={isLocked || isOpening}
                  onClick={() => onSelectLevel(lvl.id)}
                >
                  {isOpening
                    ? 'Membuka…'
                    : isLocked
                      ? 'Selesaikan Level Sebelumnya'
                      : lvl.isCompleted
                        ? 'Mainkan Lagi'
                        : 'Mulai Menyusun'}
                </button>
              </article>
            );
          })}
        </div>
      ) : null}
    </>
  );
}
