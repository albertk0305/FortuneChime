import { type CSSProperties, useEffect, useId, useRef, useState } from "react";
import { useMessages } from "./i18n/index.ts";
import {
  hasBgm,
  isSoundSilent,
  playChimeSound,
  playDrawerSound,
  type SoundSettings,
} from "./sound.ts";

interface Props {
  settings: SoundSettings;
  onChange: (next: SoundSettings) => void;
}

function SpeakerIcon({ silent }: { silent: boolean }) {
  return (
    <svg
      className="icon sound-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4.5 9.2h3.6L13 5v14l-4.9-4.2H4.5a1 1 0 0 1-1-1v-3.6a1 1 0 0 1 1-1Z" fill="currentColor" />
      {silent ? (
        <path className="sound-mute-x" d="m16.5 9.5 4 5m0-5-4 5" />
      ) : (
        <>
          <path className="sound-wave" d="M16.2 9.1a4.2 4.2 0 0 1 0 5.8" />
          <path className="sound-wave" d="M18.9 6.6a7.8 7.8 0 0 1 0 10.8" />
        </>
      )}
    </svg>
  );
}

function BellIcon() {
  return (
    <svg
      className="icon sound-bell-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="6.8" />
      <path d="M5.6 12h12.8" />
      <circle cx="12" cy="14.6" r="1.4" fill="currentColor" stroke="none" />
      <path d="M12 16v2.6" />
    </svg>
  );
}

export function SoundControl({ settings, onChange }: Props) {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const bgmId = useId();
  const sfxId = useId();
  const silent = isSoundSilent(settings);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function toggleOpen() {
    const nextOpen = !open;
    setOpen(nextOpen);
    playDrawerSound(settings);
  }

  function setBgmVolume(value: number) {
    const next: SoundSettings = {
      ...settings,
      bgmVolume: value,
      muted: value > 0 ? false : settings.muted,
    };
    onChange(next);
  }

  function setSfxVolume(value: number) {
    const next: SoundSettings = {
      ...settings,
      sfxVolume: value,
      muted: value > 0 ? false : settings.muted,
    };
    onChange(next);
  }

  function toggleMute() {
    const nextMuted = !settings.muted;
    const next: SoundSettings = {
      bgmVolume: !nextMuted && settings.bgmVolume === 0 && settings.sfxVolume === 0 ? 65 : settings.bgmVolume,
      sfxVolume: !nextMuted && settings.bgmVolume === 0 && settings.sfxVolume === 0 ? 80 : settings.sfxVolume,
      muted: nextMuted,
    };
    onChange(next);
    if (!nextMuted) {
      playChimeSound(next);
    }
  }

  const effectiveBgm = settings.muted ? 0 : settings.bgmVolume;
  const effectiveSfx = settings.muted ? 0 : settings.sfxVolume;

  return (
    <div ref={rootRef} className="sound-control">
      <button
        type="button"
        className={open ? "sound-toggle open" : silent ? "sound-toggle muted" : "sound-toggle"}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t.sound.title}
        onClick={toggleOpen}
      >
        <SpeakerIcon silent={silent} />
        <span className="sound-toggle-label">{t.sound.button}</span>
      </button>

      {open && (
        <div id={panelId} className="sound-popover" role="region" aria-label={t.sound.title}>
          <div className="sound-popover-header">
            <BellIcon />
            <strong>{t.sound.title}</strong>
          </div>

          {hasBgm && (
            <div className="sound-slider-row">
              <div className="sound-slider-head">
                <label htmlFor={bgmId}>{t.sound.bgm}</label>
                <span>{effectiveBgm}%</span>
              </div>
              <input
                id={bgmId}
                type="range"
                min={0}
                max={100}
                value={effectiveBgm}
                className="sound-range sound-range-bgm"
                style={{ "--pct": `${effectiveBgm}%` } as CSSProperties}
                onChange={(event) => setBgmVolume(Number(event.target.value))}
              />
            </div>
          )}

          <div className="sound-slider-row">
            <div className="sound-slider-head">
              <label htmlFor={sfxId}>{t.sound.sfx}</label>
              <span>{effectiveSfx}%</span>
            </div>
            <input
              id={sfxId}
              type="range"
              min={0}
              max={100}
              value={effectiveSfx}
              className="sound-range sound-range-sfx"
              style={{ "--pct": `${effectiveSfx}%` } as CSSProperties}
              onChange={(event) => setSfxVolume(Number(event.target.value))}
              onPointerUp={() => playChimeSound({ ...settings, sfxVolume: effectiveSfx, muted: false })}
            />
          </div>

          <button
            type="button"
            className={settings.muted ? "sound-mute-btn muted" : "sound-mute-btn"}
            aria-pressed={settings.muted}
            onClick={toggleMute}
          >
            {settings.muted ? t.sound.unmuteAll : t.sound.muteAll}
          </button>
        </div>
      )}
    </div>
  );
}
