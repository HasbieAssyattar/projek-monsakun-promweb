const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || data.feedback || data.error || 'Terjadi kesalahan pada server.');
  }
  return data;
}

export const api = {
  login: (username, password) =>
    request('/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  getLevels: (userId) => request(`/levels?userId=${encodeURIComponent(userId)}`),

  getLevelDetail: (levelId) => request(`/levels/${encodeURIComponent(levelId)}`),

  checkDiagnosis: (levelId, userId, selectedCardIds) =>
    request('/diagnosis', {
      method: 'POST',
      body: JSON.stringify({ levelId, userId, selectedCardIds }),
    }),
};
