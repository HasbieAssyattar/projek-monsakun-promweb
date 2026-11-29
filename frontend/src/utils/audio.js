import { useState, useEffect } from 'react';

const SFX_KEY = 'monsakun_sfx';
const AUDIO_EVENT = 'monsakun-audio-change';

const SFX_URLS = {
  card_drop: '/audio/sfx/sfx_card_drop.ogg',
  click: '/audio/sfx/sfx_click.ogg',
  switch: '/audio/sfx/sfx_switch.ogg',
  correct: '/audio/sfx/sfx_correct.ogg',
  wrong: '/audio/sfx/sfx_wrong.ogg',
  locked: '/audio/sfx/sfx_locked.ogg',
  level_complete: '/audio/sfx/sfx_level_complete.ogg',
  badge_unlock: '/audio/sfx/sfx_badge_unlock.ogg',
};

const readBool = (key, fallback = true) => {
  try {
    const val = localStorage.getItem(key);
    return val === null ? fallback : val === '1';
  } catch {
    return fallback;
  }
};

let sfxEnabled = readBool(SFX_KEY, true);

export function playSfx(name) {
  if (!sfxEnabled || typeof Audio === 'undefined') return;
  const url = SFX_URLS[name];
  if (!url) return;
  try {
    const a = new Audio(url);
    a.volume = 0.45;
    a.play().catch(() => {});
  } catch {
    // Ignore audio errors
  }
}

export function toggleSfx() {
  sfxEnabled = !sfxEnabled;
  try {
    localStorage.setItem(SFX_KEY, sfxEnabled ? '1' : '0');
  } catch {
    // Ignore storage error
  }
  if (sfxEnabled) playSfx('click');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUDIO_EVENT));
  }
}

export function useAudioPrefs() {
  const [enabled, setEnabled] = useState(sfxEnabled);

  useEffect(() => {
    const onChange = () => setEnabled(sfxEnabled);
    window.addEventListener(AUDIO_EVENT, onChange);
    return () => window.removeEventListener(AUDIO_EVENT, onChange);
  }, []);

  return { sfxEnabled: enabled, toggleSfx };
}
