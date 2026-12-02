import { useState, useEffect } from 'react';

// Kunci penyimpanan preferensi suara di localStorage dan event sinkronisasi antar komponen
const SFX_KEY = 'monsakun_sfx';
const AUDIO_EVENT = 'monsakun-audio-change';

// Daftar file efek suara yang tersedia di public/audio/sfx
const SFX_URLS = {
  card_drop: '/audio/sfx/sfx_card_drop.ogg',
  click: '/audio/sfx/sfx_click.ogg',
  switch: '/audio/sfx/sfx_switch.ogg',
  correct: '/audio/sfx/sfx_correct.ogg',
  wrong: '/audio/sfx/sfx_wrong.ogg',
  locked: '/audio/sfx/sfx_locked.ogg',
  level_complete: '/audio/sfx/sfx_level_complete.ogg',
};

// Baca flag boolean dari localStorage dengan aman agar tidak error saat mode private browser
const readBool = (key, fallback = true) => {
  try {
    const val = localStorage.getItem(key);
    return val === null ? fallback : val === '1';
  } catch {
    return fallback;
  }
};

let sfxEnabled = readBool(SFX_KEY, true);

// Putar efek suara sekali pakai (dipanggil saat klik level, drop kartu, atau cek jawaban)
export function playSfx(name) {
  if (!sfxEnabled || typeof Audio === 'undefined') return;
  const url = SFX_URLS[name];
  if (!url) return;
  try {
    const a = new Audio(url);
    a.volume = 0.45;
    a.play().catch(() => {});
  } catch {
    // Abaikan kegagalan autoplay browser agar alur game tetap lancar
  }
}

// Ubah status aktif/nonaktif SFX lalu kabari komponen AudioControls yang terpasang
export function toggleSfx() {
  sfxEnabled = !sfxEnabled;
  try {
    localStorage.setItem(SFX_KEY, sfxEnabled ? '1' : '0');
  } catch {
    // Abaikan jika penyimpanan lokal diblokir
  }
  if (sfxEnabled) playSfx('click');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUDIO_EVENT));
  }
}

// Hook React untuk menjaga state tombol suara di sidebar dan topbar tetap sinkron
export function useAudioPrefs() {
  const [enabled, setEnabled] = useState(sfxEnabled);

  useEffect(() => {
    const onChange = () => setEnabled(sfxEnabled);
    window.addEventListener(AUDIO_EVENT, onChange);
    return () => window.removeEventListener(AUDIO_EVENT, onChange);
  }, []);

  return { sfxEnabled: enabled, toggleSfx };
}
