// Studio Neural Human Voice Greeting Engine for Bharat GST Free Billing
// Uses real studio-synthesized Indian-English & Hinglish human MP3 recordings
// (./audio/welcome-en.mp3 & ./audio/welcome-hinglish.mp3 — precached in PWA Service Worker for 100% offline use!)
// with automatic 0ms page-open playback + instant 1st-touch fallback on strict mobile/tablet browsers.
// NOTE: Keep free of ../store.js and ../components/* imports (server test isolation).

const APP_SOUND_KEY = 'bharatgst_app_sound_enabled';
const SOUND_ENABLED_KEY = 'bharatgst_welcome_sound';
const VOICE_STYLE_KEY = 'bharatgst_welcome_style';
const PREFERRED_VOICE_KEY = 'bharatgst_preferred_voice_uri';
const VOICE_RATE_KEY = 'bharatgst_voice_rate';
export const APP_SOUND_EVENT = 'fgsb:sound-changed';

export const VOICE_SPEED_OPTIONS = [
  { rate: 0.85, label: '0.85x (Calm & Clear)' },
  { rate: 1.0, label: '1.0x (Normal)' },
  { rate: 1.15, label: '1.15x (Fast Counter)' },
];

const STUDIO_AUDIO_PATHS = {
  en: './audio/welcome-en.mp3',
  hinglish: './audio/welcome-hinglish.mp3',
};

const audioElements = {};
let sharedAudioCtx = null;
let playedThisPageLoad = false;

// Preload studio human MP3s in browser environments for instant zero-lag playback
if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
  try {
    for (const [key, src] of Object.entries(STUDIO_AUDIO_PATHS)) {
      const el = new Audio(src);
      el.preload = 'auto';
      el.volume = 1.0;
      audioElements[key] = el;
    }
  } catch { /* ignore */ }
}

function dispatchSoundChanged() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(APP_SOUND_EVENT, {
        detail: {
          appSound: isAppSoundEnabled(),
          welcomeSound: isWelcomeSoundEnabled(),
          voiceStyle: getWelcomeVoiceStyle(),
          preferredVoiceURI: getPreferredVoiceURI(),
          voiceRate: getVoiceSpeechRate(),
        },
      }));
    } catch { /* ignore */ }
  }
}

export function isAppSoundEnabled() {
  try {
    const raw = globalThis.localStorage?.getItem(APP_SOUND_KEY);
    return raw === null ? true : raw === '1' || raw === 'true';
  } catch {
    return true;
  }
}

export function setAppSoundEnabled(enabled) {
  const on = Boolean(enabled);
  try {
    globalThis.localStorage?.setItem(APP_SOUND_KEY, on ? '1' : '0');
    globalThis.localStorage?.setItem(SOUND_ENABLED_KEY, on ? '1' : '0');
  } catch { /* ignore */ }
  if (!on) {
    stopAllAppAudio();
  }
  dispatchSoundChanged();
  return on;
}

export function isWelcomeSoundEnabled() {
  if (!isAppSoundEnabled()) return false;
  try {
    const raw = globalThis.localStorage?.getItem(SOUND_ENABLED_KEY);
    return raw === null ? true : raw === '1' || raw === 'true';
  } catch {
    return true;
  }
}

export function setWelcomeSoundEnabled(enabled) {
  const on = Boolean(enabled);
  try {
    globalThis.localStorage?.setItem(SOUND_ENABLED_KEY, on ? '1' : '0');
    if (on && !isAppSoundEnabled()) {
      globalThis.localStorage?.setItem(APP_SOUND_KEY, '1');
    }
  } catch { /* ignore */ }
  if (!on) {
    stopActiveStudioAudio();
  }
  dispatchSoundChanged();
  return on;
}

export function getWelcomeVoiceStyle() {
  try {
    const v = globalThis.localStorage?.getItem(VOICE_STYLE_KEY);
    return v === 'hinglish' ? 'hinglish' : 'en';
  } catch {
    return 'en';
  }
}

export function setWelcomeVoiceStyle(style = 'en') {
  const chosen = style === 'hinglish' ? 'hinglish' : 'en';
  try {
    globalThis.localStorage?.setItem(VOICE_STYLE_KEY, chosen);
  } catch { /* ignore */ }
  dispatchSoundChanged();
  return chosen;
}

export function getPreferredVoiceURI() {
  try {
    const raw = globalThis.localStorage?.getItem(PREFERRED_VOICE_KEY);
    return raw ? String(raw) : 'studio';
  } catch {
    return 'studio';
  }
}

export function setPreferredVoiceURI(voiceURI = 'studio') {
  const clean = String(voiceURI || 'studio').trim().slice(0, 256) || 'studio';
  try {
    globalThis.localStorage?.setItem(PREFERRED_VOICE_KEY, clean);
  } catch { /* ignore */ }
  dispatchSoundChanged();
  return clean;
}

export function getVoiceSpeechRate() {
  try {
    const num = Number(globalThis.localStorage?.getItem(VOICE_RATE_KEY));
    if (Number.isFinite(num) && num >= 0.7 && num <= 1.35) {
      return Number(num.toFixed(2));
    }
  } catch { /* ignore */ }
  return 1.0;
}

export function setVoiceSpeechRate(rate = 1.0) {
  const num = Number(rate);
  const clamped = Number.isFinite(num) ? Math.min(1.35, Math.max(0.7, Number(num.toFixed(2)))) : 1.0;
  try {
    globalThis.localStorage?.setItem(VOICE_RATE_KEY, String(clamped));
  } catch { /* ignore */ }
  dispatchSoundChanged();
  return clamped;
}

// Live Browser SpeechSynthesis Voice Catalog (inspired by OpenMAIC use-browser-voices)
const EMPTY_VOICES = Object.freeze([]);
let cachedVoiceSnapshot = EMPTY_VOICES;
let cachedSignature = '';

export function scoreIndianVoice(voice) {
  const lang = String(voice?.lang || '').toLowerCase();
  const name = String(voice?.name || '').toLowerCase();
  let score = 0;
  if (lang === 'hi-in') score += 100;
  else if (lang === 'en-in') score += 95;
  else if (lang.endsWith('-in')) score += 80;
  else if (lang.startsWith('hi')) score += 75;
  else if (lang.startsWith('en')) score += 40;
  if (/swara|madhur|prabhat|neerja|ravi|lekha|rishi|हिन्दी|hindi|india|indian/i.test(name)) score += 35;
  if (/natural|neural|google|microsoft/i.test(name)) score += 10;
  return score;
}

export function formatBrowserVoiceOption(voice) {
  const lang = String(voice?.lang || 'en');
  const isIndian = /(-in$|^hi)/i.test(lang) || /india|hindi|swara|madhur|prabhat|neerja|lekha|rishi/i.test(String(voice?.name || ''));
  return {
    voiceURI: String(voice?.voiceURI || voice?.name || ''),
    name: String(voice?.name || 'System Voice'),
    lang,
    localService: Boolean(voice?.localService),
    isIndian,
    badge: isIndian ? '🇮🇳 Indian / Hindi' : lang,
    score: scoreIndianVoice(voice),
  };
}

function refreshVoiceCatalogSnapshot() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof window.speechSynthesis?.getVoices !== 'function') {
    return EMPTY_VOICES;
  }
  try {
    const raw = window.speechSynthesis.getVoices() || [];
    const sig = raw.map((v) => `${v.voiceURI}|${v.lang}`).join(';;');
    if (sig === cachedSignature) return cachedVoiceSnapshot;
    cachedSignature = sig;
    const formatted = raw
      .filter((v) => v && (v.voiceURI || v.name))
      .map(formatBrowserVoiceOption)
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    cachedVoiceSnapshot = Object.freeze(formatted);
    return cachedVoiceSnapshot;
  } catch {
    return EMPTY_VOICES;
  }
}

export const browserVoiceCatalog = {
  subscribe(listener) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return () => {};
    }
    const synth = window.speechSynthesis;
    const handleVoicesChanged = () => {
      refreshVoiceCatalogSnapshot();
      listener();
    };
    refreshVoiceCatalogSnapshot();
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', handleVoicesChanged);
      return () => synth.removeEventListener('voiceschanged', handleVoicesChanged);
    }
    const prev = synth.onvoiceschanged;
    synth.onvoiceschanged = handleVoicesChanged;
    return () => {
      if (synth.onvoiceschanged === handleVoicesChanged) synth.onvoiceschanged = prev || null;
    };
  },
  getSnapshot() {
    return refreshVoiceCatalogSnapshot();
  },
  getServerSnapshot() {
    return EMPTY_VOICES;
  },
};

export function speakAppText(text, { force = false, langHint = '', voiceURI = '', rate } = {}) {
  const cleanText = String(text || '').trim();
  if (!cleanText) return false;
  if (!force && !isAppSoundEnabled()) return false;
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    return false;
  }
  try {
    stopActiveStudioAudio();
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(cleanText);
    const voices = window.speechSynthesis.getVoices?.() || [];
    const targetURI = voiceURI || getPreferredVoiceURI();
    let picked = null;
    if (targetURI && targetURI !== 'studio') {
      picked = voices.find((v) => v.voiceURI === targetURI || v.name === targetURI) || null;
    }
    if (!picked && voices.length > 0) {
      const wantHindi = langHint === 'hinglish' || langHint === 'hi-IN' || (!langHint && getWelcomeVoiceStyle() === 'hinglish');
      const ranked = [...voices].sort((a, b) => {
        const bonusA = wantHindi && /^hi/i.test(a.lang) ? 30 : (!wantHindi && /en-in/i.test(a.lang) ? 30 : 0);
        const bonusB = wantHindi && /^hi/i.test(b.lang) ? 30 : (!wantHindi && /en-in/i.test(b.lang) ? 30 : 0);
        return (scoreIndianVoice(b) + bonusB) - (scoreIndianVoice(a) + bonusA);
      });
      picked = ranked[0] || null;
    }
    if (picked) {
      utter.voice = picked;
      utter.lang = picked.lang || (langHint === 'hinglish' ? 'hi-IN' : 'en-IN');
    } else {
      utter.lang = langHint === 'hinglish' ? 'hi-IN' : 'en-IN';
    }
    utter.rate = typeof rate === 'number' ? rate : getVoiceSpeechRate();
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function stopAllAppAudio() {
  stopActiveStudioAudio();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch { /* ignore */ }
  }
}

export function buildWelcomeVoiceText(businessName = '', style = getWelcomeVoiceStyle()) {
  const cleanBiz = String(businessName || '').trim();
  if (style === 'hinglish') {
    return cleanBiz
      ? `Bharat GST Free Billing mein aapka swagat hai, ${cleanBiz} — created by Abhishek Agrahari.`
      : 'Bharat GST Free Billing mein aapka swagat hai — created by Abhishek Agrahari.';
  }
  return cleanBiz
    ? `Welcome to Bharat GST Free Billing, ${cleanBiz}. Created by Abhishek Agrahari.`
    : 'Welcome to Bharat GST Free Billing, created by Abhishek Agrahari.';
}

function getStudioAudio(style = 'en') {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  const key = style === 'hinglish' ? 'hinglish' : 'en';
  if (!audioElements[key]) {
    const el = new Audio(STUDIO_AUDIO_PATHS[key]);
    el.preload = 'auto';
    el.volume = 1.0;
    audioElements[key] = el;
  }
  return audioElements[key];
}

function stopActiveStudioAudio() {
  for (const el of Object.values(audioElements)) {
    try {
      el.pause();
      el.currentTime = 0;
    } catch { /* ignore */ }
  }
}

function playFallbackChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume().catch(() => {});
    const now = sharedAudioCtx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.08, now + i * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.42);
      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.45);
    });
  } catch { /* ignore */ }
}

/**
 * Plays the real studio human voice MP3 (./audio/welcome-en.mp3 or ./audio/welcome-hinglish.mp3).
 * Sounds 100% like a natural human across every Android, iPhone, iPad, Mac, Windows & Linux device.
 */
export function playSafeWelcome(businessName = '', options = {}) {
  const { force = false, style, voiceURI } = options || {};
  if (!force && !isWelcomeSoundEnabled()) return false;
  if (typeof window === 'undefined') return false;

  const chosenStyle = style || getWelcomeVoiceStyle();
  const chosenVoice = voiceURI || getPreferredVoiceURI();

  // If user selected a custom browser voice (e.g. Swara / Google Hindi / Prabhat), speak personalized business greeting!
  if (chosenVoice && chosenVoice !== 'studio') {
    const spoken = speakAppText(buildWelcomeVoiceText(businessName, chosenStyle), {
      force,
      langHint: chosenStyle,
      voiceURI: chosenVoice,
    });
    if (spoken) return true;
  }

  const audio = getStudioAudio(chosenStyle);
  if (!audio) return false;

  try {
    stopActiveStudioAudio();
    if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
    audio.playbackRate = getVoiceSpeechRate();
    audio.volume = 1.0;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        playFallbackChime();
      });
    }
    return true;
  } catch {
    playFallbackChime();
    return false;
  }
}

export function playWelcomeVoice(businessName = '', options = {}) {
  return playSafeWelcome(businessName, options);
}

/**
 * 2-Stage Automatic Studio Human Greeting (Desktop, Mobile, Tablet & PWA):
 * Stage 1: Attempts immediate 0ms HTML5 <audio>.play() on website open.
 *          If Promise resolves -> real human voice is already playing automatically!
 * Stage 2: If Promise rejects (NotAllowedError due to mobile/tablet OS autoplay policy),
 *          arms capture-phase 'click' / 'touchend' / 'keydown' so the VERY FIRST touch anywhere
 *          plays the studio human MP3 instantaneously.
 */
export function armSessionWelcomeGreeting(getBusinessName = () => '', onAwaitingGesture) {
  if (typeof getBusinessName === 'function') getBusinessName();
  if (typeof window === 'undefined' || !isWelcomeSoundEnabled() || playedThisPageLoad) {
    onAwaitingGesture?.(false);
    return () => {};
  }

  let cleanedUp = false;

  const removeGestureListeners = () => {
    window.removeEventListener('click', handleFirstGesture, true);
    window.removeEventListener('touchend', handleFirstGesture, true);
    window.removeEventListener('keydown', handleFirstGesture, true);
  };

  function handleFirstGesture() {
    if (cleanedUp || playedThisPageLoad || !isWelcomeSoundEnabled()) {
      removeGestureListeners();
      onAwaitingGesture?.(false);
      return;
    }
    if (getPreferredVoiceURI() !== 'studio') {
      if (playSafeWelcome(getBusinessName(), { force: true, style: getWelcomeVoiceStyle() })) {
        playedThisPageLoad = true;
        removeGestureListeners();
        onAwaitingGesture?.(false);
      }
      return;
    }

    const audio = getStudioAudio(getWelcomeVoiceStyle());
    if (!audio) return;

    audio.currentTime = 0;
    audio.volume = 1.0;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        playedThisPageLoad = true;
        removeGestureListeners();
        onAwaitingGesture?.(false);
      }).catch(() => {
        // Keep listener if gesture wasn't audio-eligible yet
      });
    } else {
      playedThisPageLoad = true;
      removeGestureListeners();
      onAwaitingGesture?.(false);
    }
  }

  const attemptAutoOpenPlay = () => {
    if (cleanedUp || playedThisPageLoad || !isWelcomeSoundEnabled()) return;
    if (getPreferredVoiceURI() !== 'studio') {
      if (playSafeWelcome(getBusinessName(), { force: true, style: getWelcomeVoiceStyle() })) {
        playedThisPageLoad = true;
        removeGestureListeners();
        onAwaitingGesture?.(false);
      } else {
        onAwaitingGesture?.(true);
        window.addEventListener('click', handleFirstGesture, true);
        window.addEventListener('touchend', handleFirstGesture, true);
        window.addEventListener('keydown', handleFirstGesture, true);
      }
      return;
    }
    const audio = getStudioAudio(getWelcomeVoiceStyle());
    if (!audio) return;

    try {
      audio.currentTime = 0;
      audio.volume = 1.0;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          // Zero-click automatic studio human voice succeeded on open!
          playedThisPageLoad = true;
          removeGestureListeners();
          onAwaitingGesture?.(false);
        }).catch(() => {
          // Mobile/Tablet OS requires 1 touch -> arm instant capture listener
          if (!cleanedUp && !playedThisPageLoad) {
            onAwaitingGesture?.(true);
            window.addEventListener('click', handleFirstGesture, true);
            window.addEventListener('touchend', handleFirstGesture, true);
            window.addEventListener('keydown', handleFirstGesture, true);
          }
        });
      }
    } catch {
      onAwaitingGesture?.(true);
      window.addEventListener('click', handleFirstGesture, true);
      window.addEventListener('touchend', handleFirstGesture, true);
      window.addEventListener('keydown', handleFirstGesture, true);
    }
  };

  const openTimer = setTimeout(attemptAutoOpenPlay, 180);

  return () => {
    cleanedUp = true;
    clearTimeout(openTimer);
    removeGestureListeners();
  };
}
