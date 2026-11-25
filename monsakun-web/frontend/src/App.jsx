import { useState, useEffect, useCallback } from 'react';
import { api } from './services/api';
import { Home } from './pages/Home';
import { LevelSelect } from './pages/LevelSelect';
import { Workspace } from './pages/Workspace';
import './App.css';

const USER_STORAGE_KEY = 'monsakun_user:v1';

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStoredUser(user) {
  try {
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function syncUrl(view, levelId = null, replace = false) {
  const params = new URLSearchParams();
  if (view === 'levels') params.set('view', 'levels');
  if (view === 'workspace' && levelId) {
    params.set('view', 'workspace');
    params.set('level', String(levelId));
  }
  const query = params.toString();
  const nextUrl = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  if (replace) {
    window.history.replaceState(null, '', nextUrl);
  } else {
    window.history.pushState(null, '', nextUrl);
  }
}

export default function App() {
  const [user, setUser] = useState(readStoredUser);
  const [view, setView] = useState(() => (readStoredUser() ? 'levels' : 'login'));
  const [levels, setLevels] = useState([]);
  const [isLoadingLevels, setIsLoadingLevels] = useState(() => Boolean(readStoredUser()));
  const [levelsError, setLevelsError] = useState('');
  const [openingLevelId, setOpeningLevelId] = useState(null);
  const [activeSession, setActiveSession] = useState(null);

  const refreshLevels = useCallback(async (userId) => {
    setIsLoadingLevels(true);
    setLevelsError('');
    try {
      const data = await api.getLevels(userId);
      setLevels(data);
    } catch (err) {
      setLevelsError(err.message);
    } finally {
      setIsLoadingLevels(false);
    }
  }, []);

  const openLevel = useCallback(async (levelId, replaceHistory = false) => {
    setOpeningLevelId(levelId);
    setLevelsError('');
    try {
      const detail = await api.getLevelDetail(levelId);
      setActiveSession(detail);
      setView('workspace');
      syncUrl('workspace', levelId, replaceHistory);
    } catch (err) {
      setLevelsError(err.message);
    } finally {
      setOpeningLevelId(null);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const params = new URLSearchParams(window.location.search);
    const urlLevel = params.get('view') === 'workspace' ? Number(params.get('level')) : null;

    Promise.all([
      api.getLevels(user.id),
      urlLevel ? api.getLevelDetail(urlLevel) : Promise.resolve(null),
    ])
      .then(([levelsData, levelDetail]) => {
        if (cancelled) return;
        setLevels(levelsData);
        setLevelsError('');
        if (levelDetail) {
          setActiveSession(levelDetail);
          setView('workspace');
          syncUrl('workspace', urlLevel, true);
        } else {
          syncUrl('levels', null, true);
        }
      })
      .catch((err) => {
        if (!cancelled) setLevelsError(err.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingLevels(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    const handlePopState = () => {
      if (!user) {
        setView('login');
        return;
      }
      const params = new URLSearchParams(window.location.search);
      const urlLevel = params.get('level');
      if (params.get('view') === 'workspace' && urlLevel) {
        openLevel(Number(urlLevel), true);
      } else {
        setActiveSession(null);
        setView('levels');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [user, openLevel]);

  const handleLogin = async (username, password) => {
    const data = await api.login(username, password);
    writeStoredUser(data.user);
    setIsLoadingLevels(true);
    setUser(data.user);
    setView('levels');
    syncUrl('levels');
  };

  const handleLogout = () => {
    writeStoredUser(null);
    setUser(null);
    setLevels([]);
    setActiveSession(null);
    setView('login');
    syncUrl('login');
  };

  const handleBackToLevels = () => {
    setActiveSession(null);
    setView('levels');
    syncUrl('levels');
  };

  const handleLevelSolved = useCallback(() => {
    if (user) {
      refreshLevels(user.id);
    }
  }, [user, refreshLevels]);

  const nextLevel = activeSession
    ? levels.find(
        (lvl) => lvl.level_number === activeSession.level.level_number + 1
      ) || null
    : null;

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Langsung ke konten utama
      </a>
      <main id="main-content">
        {view === 'login' || !user ? (
          <Home onLogin={handleLogin} />
        ) : view === 'workspace' && activeSession ? (
          <Workspace
            user={user}
            level={activeSession.level}
            cards={activeSession.cards}
            nextLevel={nextLevel}
            onBack={handleBackToLevels}
            onLevelSolved={handleLevelSolved}
            onOpenNextLevel={(id) => openLevel(id)}
          />
        ) : (
          <LevelSelect
            user={user}
            levels={levels}
            isLoading={isLoadingLevels}
            error={levelsError}
            openingLevelId={openingLevelId}
            onRetry={() => refreshLevels(user.id)}
            onSelectLevel={(id) => openLevel(id)}
            onLogout={handleLogout}
          />
        )}
      </main>
    </div>
  );
}
