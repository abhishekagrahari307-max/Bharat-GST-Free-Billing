// v1.10.86 - Settings -> Appearance: App colour, Text size and Compact lists
// (utils/appLook.js). They change only the app's screens on this computer;
// invoices, PDFs and prints keep Print & PDF's own colour, font scale and
// row density. Each choice applies and is remembered at once (no Save).
import { useState, useEffect } from 'react';
import { Check, RotateCcw, Moon, Volume2, VolumeX, Play } from 'lucide-react';
import { useBrowserVoices } from '../utils/useBrowserVoices';
import HelpButton from './HelpButton';
import {
  APP_COLOURS, DEFAULT_COLOUR, getAppColour, setAppColour,
  TEXT_SIZES, getTextSize, setTextSize, getCompact, setCompact,
} from '../utils/appLook';
import {
  APP_SOUND_EVENT,
  isAppSoundEnabled,
  setAppSoundEnabled,
  isWelcomeSoundEnabled,
  setWelcomeSoundEnabled,
  getWelcomeVoiceStyle,
  setWelcomeVoiceStyle,
  getPreferredVoiceURI,
  setPreferredVoiceURI,
  getVoiceSpeechRate,
  setVoiceSpeechRate,
  VOICE_SPEED_OPTIONS,
  speakAppText,
  playWelcomeVoice,
} from '../utils/welcomeSound';
import {
  readNotifPrefs,
  saveNotifPrefs,
  playSoftAlertChime,
  NOTIF_EVENT,
} from '../utils/notificationSystem';
import { toast } from './toastApi';
import { getMenuDots, setMenuDots } from '../store';

export function SoundSettingsCard() {
  const [masterSound, setMasterSound] = useState(isAppSoundEnabled);
  const [welcomeSound, setWelcomeSound] = useState(isWelcomeSoundEnabled);
  const [voiceStyle, setVoiceStyle] = useState(getWelcomeVoiceStyle);
  const [preferredVoice, setPreferredVoice] = useState(getPreferredVoiceURI);
  const [voiceRate, setVoiceRate] = useState(getVoiceSpeechRate);
  const browserVoices = useBrowserVoices();
  const [alertChime, setAlertChime] = useState(() => !!readNotifPrefs()?.soundEnabled);

  useEffect(() => {
    const syncSound = () => {
      setMasterSound(isAppSoundEnabled());
      setWelcomeSound(isWelcomeSoundEnabled());
      setVoiceStyle(getWelcomeVoiceStyle());
      setPreferredVoice(getPreferredVoiceURI());
      setVoiceRate(getVoiceSpeechRate());
    };
    const syncNotif = () => {
      setAlertChime(!!readNotifPrefs()?.soundEnabled);
    };
    window.addEventListener(APP_SOUND_EVENT, syncSound);
    window.addEventListener(NOTIF_EVENT, syncNotif);
    return () => {
      window.removeEventListener(APP_SOUND_EVENT, syncSound);
      window.removeEventListener(NOTIF_EVENT, syncNotif);
    };
  }, []);

  const handleToggleMaster = (next) => {
    setAppSoundEnabled(next);
    setMasterSound(next);
    setWelcomeSound(next);
    if (!next && alertChime) {
      saveNotifPrefs({ soundEnabled: false });
      setAlertChime(false);
    }
    toast(next ? '🔊 App sound turned ON' : '🔇 All app sounds muted (OFF)', 'info');
    if (next) playSoftAlertChime({ ignoreMaster: true });
  };

  const handleToggleWelcome = (next) => {
    setWelcomeSoundEnabled(next);
    setWelcomeSound(next);
    if (next && !masterSound) setMasterSound(true);
    toast(next ? 'Startup voice greeting enabled' : 'Startup voice greeting muted', 'info');
  };

  const handleToggleChime = (next) => {
    if (next && !masterSound) {
      setAppSoundEnabled(true);
      setMasterSound(true);
    }
    saveNotifPrefs({ soundEnabled: next });
    setAlertChime(next);
    if (next) playSoftAlertChime({ ignoreMaster: true });
  };

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.9rem' }}>
        <div>
          <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            {masterSound ? <Volume2 size={19} style={{ color: 'var(--primary)' }} /> : <VolumeX size={19} style={{ color: '#dc2626' }} />}
            Sound &amp; Voice Audio
            <HelpButton title="Sound & voice audio" doc="settings#sound" size={16} style={{ marginLeft: 4 }} />
          </h3>
          <p className="page-subtitle" style={{ margin: 0, maxWidth: '70ch' }}>
            Turn all app sounds, startup voice greeting, and notification chimes ON or OFF on this device.
          </p>
        </div>
        <button
          type="button"
          className={`btn ${masterSound ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => handleToggleMaster(!masterSound)}
          aria-pressed={masterSound}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700 }}
        >
          {masterSound ? <Volume2 size={16} /> : <VolumeX size={16} />}
          {masterSound ? 'Sound: ON' : 'Sound: OFF (Muted)'}
        </button>
      </div>

      <div className="look-row">
        <label className="look-row-label" style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={masterSound}
            onChange={(e) => handleToggleMaster(e.target.checked)}
            style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }}
          />
          <span style={{ margin: 0 }}>
            <b style={{ color: 'var(--text)', fontSize: '0.92rem' }}>Master App Sound (ON / OFF)</b>
            <span>Switch off to completely silence startup greetings, voice playback, and reminder chimes across the app.</span>
          </span>
        </label>
      </div>

      <div className="look-row" style={{ opacity: masterSound ? 1 : 0.6 }}>
        <label className="look-row-label" style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={welcomeSound}
            onChange={(e) => handleToggleWelcome(e.target.checked)}
            style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }}
          />
          <span style={{ margin: 0 }}>
            <b style={{ color: 'var(--text)', fontSize: '0.92rem' }}>Startup Welcome Voice Greeting</b>
            <span>Plays natural studio Indian-English or Hinglish greeting when you open Bharat GST Free Billing.</span>
          </span>
        </label>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '0.45rem' }}>
          <button
            type="button"
            className={`btn btn-sm ${voiceStyle === 'en' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => { setWelcomeVoiceStyle('en'); setVoiceStyle('en'); }}
          >
            🇮🇳 English Voice
          </button>
          <button
            type="button"
            className={`btn btn-sm ${voiceStyle === 'hinglish' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => { setWelcomeVoiceStyle('hinglish'); setVoiceStyle('hinglish'); }}
          >
            🇮🇳 Hinglish Voice
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              if (!masterSound) handleToggleMaster(true);
              playWelcomeVoice('', { force: true, style: voiceStyle });
            }}
          >
            <Play size={13} /> Test Voice
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.55rem', marginTop: '0.7rem', maxWidth: 720 }}>
          <label className="form-group" style={{ margin: 0 }}>
            <span className="form-label">Browser voice (updates live)</span>
            <select
              className="form-input"
              value={preferredVoice}
              onChange={(e) => {
                const next = setPreferredVoiceURI(e.target.value);
                setPreferredVoice(next);
              }}
              aria-label="Preferred browser speech voice"
            >
              <option value="studio">Studio voice recording</option>
              {browserVoices.map((voice) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.isIndian ? '🇮🇳 Indian / Hindi · ' : ''}{voice.name} ({voice.lang}){voice.localService ? ' · on-device' : ''}
                </option>
              ))}
            </select>
            <span className="field-hint">Voice availability depends on the browser and device. Indian / Hindi voices are listed first when available.</span>
          </label>
          <label className="form-group" style={{ margin: 0 }}>
            <span className="form-label">Speech speed</span>
            <select
              className="form-input"
              value={voiceRate}
              onChange={(e) => setVoiceRate(setVoiceSpeechRate(Number(e.target.value)))}
              aria-label="Speech speed"
            >
              {VOICE_SPEED_OPTIONS.map((option) => (
                <option key={option.rate} value={option.rate}>{option.label}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={!browserVoices.length && preferredVoice !== 'studio'}
            onClick={() => {
              const text = voiceStyle === 'hinglish'
                ? 'Namaste! Bharat GST Free Billing mein aapka swagat hai. Aapki billing aur GST ki madad ke liye hum taiyaar hain.'
                : 'Welcome to Bharat GST Free Billing. Your billing and GST tools are ready.';
              if (preferredVoice === 'studio') playWelcomeVoice('', { force: true, style: voiceStyle });
              else speakAppText(text, { force: true, langHint: voiceStyle, voiceURI: preferredVoice, rate: voiceRate });
            }}
            style={{ alignSelf: 'end', justifySelf: 'start' }}
          >
            <Play size={13} /> Preview selected voice
          </button>
        </div>
      </div>

      <div className="look-row" style={{ opacity: masterSound ? 1 : 0.6 }}>
        <label className="look-row-label" style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={alertChime}
            onChange={(e) => handleToggleChime(e.target.checked)}
            style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }}
          />
          <span style={{ margin: 0 }}>
            <b style={{ color: 'var(--text)', fontSize: '0.92rem' }}>Notification &amp; Reminder Alert Chime</b>
            <span>Plays a gentle chime when overdue payment, low-stock, or GST return alerts appear.</span>
          </span>
        </label>
        <div style={{ marginTop: '0.4rem' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => playSoftAlertChime({ ignoreMaster: true })}
          >
            <Play size={13} /> Test Chime
          </button>
        </div>
      </div>
    </>
  );
}

export default function AppearanceSettings() {
  const [colour, setColour] = useState(getAppColour);
  const [size, setSize] = useState(getTextSize);
  const [compact, setCompactState] = useState(getCompact);
  const [dots, setDots] = useState(getMenuDots);
  const preset = APP_COLOURS.some((c) => c.hex === colour);
  const changed = colour !== DEFAULT_COLOUR || size !== 'md' || compact;

  const pickColour = (hex) => setColour(setAppColour(hex));
  const resetAll = () => {
    setColour(setAppColour(DEFAULT_COLOUR));
    setSize(setTextSize('md'));
    setCompactState(setCompact(false));
  };

  return (
    <>
      <h3 className="section-title" style={{ marginTop: 0 }}>Appearance <HelpButton title="Appearance" doc="settings#appearance" size={16} style={{ marginLeft: 6 }} /></h3>
      <p className="page-subtitle" style={{ margin: '0 0 1rem', maxWidth: '72ch' }}>
        How the app looks on this computer. Your invoices, PDFs and prints do not change: their colour and size are in Print &amp; PDF.
      </p>

      <div className="look-row">
        <div className="look-row-label">
          <b id="look-colour">App colour</b>
          <span>Buttons, the open menu item, links and progress bars.</span>
        </div>
        <div className="colour-swatches" role="radiogroup" aria-labelledby="look-colour">
          {APP_COLOURS.map((c) => (
            <button key={c.hex} type="button" role="radio" aria-checked={colour === c.hex} aria-label={c.name} title={c.name}
              className={`colour-swatch${colour === c.hex ? ' on' : ''}`} style={{ background: c.hex }} onClick={() => pickColour(c.hex)}>
              {colour === c.hex && <Check size={16} strokeWidth={3} aria-hidden="true" />}
            </button>
          ))}
          <label className={`colour-swatch colour-swatch-custom${preset ? '' : ' on'}`} title="Your own colour"
            style={preset ? undefined : { background: colour }}>
            {!preset && <Check size={16} strokeWidth={3} aria-hidden="true" />}
            <input type="color" value={colour} aria-label="Your own colour" onChange={(e) => pickColour(e.target.value)} />
          </label>
        </div>
      </div>

      <div className="look-row">
        <div className="look-row-label">
          <b id="look-size">Text size</b>
          <span>Makes everything on the screens bigger or smaller: menu, lists, forms and windows.</span>
        </div>
        <div className="seg" role="group" aria-labelledby="look-size">
          {TEXT_SIZES.map((t) => (
            <button key={t.id} type="button" className="btn btn-secondary" aria-pressed={size === t.id} onClick={() => setSize(setTextSize(t.id))}>
              {t.name}
            </button>
          ))}
        </div>
      </div>

      <div className="look-row">
        <label className="look-row-label" style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', cursor: 'pointer' }}>
          <input type="checkbox" checked={compact} onChange={(e) => setCompactState(setCompact(e.target.checked))}
            style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }} />
          <span style={{ margin: 0 }}>
            <b style={{ color: 'var(--text)', fontSize: '0.92rem' }}>Compact lists</b>
            <span>Shorter rows in the Invoices, Purchases, Expenses and Products lists and smaller client cards, so more fit on the screen.</span>
          </span>
        </label>
      </div>

      {/* v1.10.86 - the red dots in the menu (utils/attention.js); the bell stays. */}
      <div className="look-row">
        <label className="look-row-label" style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', cursor: 'pointer' }}>
          <input type="checkbox" checked={dots} onChange={(e) => { setMenuDots(e.target.checked); setDots(e.target.checked); }}
            style={{ marginTop: 3, width: 18, height: 18, flexShrink: 0 }} />
          <span style={{ margin: 0 }}>
            <b style={{ color: 'var(--text)', fontSize: '0.92rem' }}>Red dots in the menu</b>
            <span>A red dot on a menu item when something there needs you: overdue invoices, low stock, a GST return due, a recurring invoice, an update, or a screen with something new. Point at a dot to see why. The bell at the top keeps working when this is off.</span>
          </span>
        </label>
      </div>

      <div className="look-row">
        <div className="look-row-label">
          <b>Dark mode</b>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            The <Moon size={14} aria-label="moon" /> button at the top right of every screen switches it on and off.
          </span>
        </div>
      </div>

      {changed && (
        <div className="look-row">
          <button type="button" className="btn btn-secondary" onClick={resetAll}>
            <RotateCcw size={15} /> Back to the default look
          </button>
        </div>
      )}
    </>
  );
}
