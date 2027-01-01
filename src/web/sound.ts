// audio 폴더는 비공개 레포에서 가져온다. 파일이 없으면 배경음악 없이 효과음만 나온다.
const bgmUrl = Object.values(
  import.meta.glob<string>("./audio/bgm-shrine.mp3", { eager: true, query: "?url", import: "default" }),
)[0];

export const hasBgm = bgmUrl !== undefined;

export interface SoundSettings {
  /** 0 ~ 100 */
  bgmVolume: number;
  /** 0 ~ 100 */
  sfxVolume: number;
  muted: boolean;
}

const STORAGE_KEY = "fortune-chime-sound";

export const DEFAULT_SOUND: SoundSettings = {
  bgmVolume: 65,
  sfxVolume: 80,
  muted: false,
};

function clampPercent(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function loadSoundSettings(): SoundSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SOUND;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return DEFAULT_SOUND;
    const rec = parsed as Record<string, unknown>;
    return {
      bgmVolume: clampPercent(rec.bgmVolume, DEFAULT_SOUND.bgmVolume),
      sfxVolume: clampPercent(rec.sfxVolume, DEFAULT_SOUND.sfxVolume),
      muted: typeof rec.muted === "boolean" ? rec.muted : DEFAULT_SOUND.muted,
    };
  } catch {
    return DEFAULT_SOUND;
  }
}

export function saveSoundSettings(settings: SoundSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // 저장소가 막힌 브라우저에서는 현재 탭에서만 유지한다.
  }
}

export function isSoundSilent(settings: SoundSettings): boolean {
  return settings.muted || (settings.bgmVolume === 0 && settings.sfxVolume === 0);
}

let bgmAudio: HTMLAudioElement | undefined;
let bgmUnlocked = false;
let sfxContext: AudioContext | undefined;

function getBgmAudio(): HTMLAudioElement | undefined {
  if (!bgmUrl || typeof Audio === "undefined") return undefined;
  if (!bgmAudio) {
    bgmAudio = new Audio(bgmUrl);
    bgmAudio.loop = true;
    bgmAudio.preload = "none";
  }
  return bgmAudio;
}

function getSfxContext(): AudioContext | undefined {
  if (typeof window === "undefined") return undefined;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return undefined;
  if (!sfxContext) {
    sfxContext = new Ctor();
  }
  if (sfxContext.state === "suspended") {
    void sfxContext.resume().catch(() => {});
  }
  return sfxContext;
}

/** 현재 설정에 맞춰 BGM 볼륨과 재생 상태를 동기화한다. */
export function syncBgm(settings: SoundSettings, fromUserGesture = false): void {
  const audio = getBgmAudio();
  if (!audio) return;

  // 다른 탭이나 앱으로 넘어가거나 화면을 끄면 멈춘다.
  const shouldPlay = !settings.muted && settings.bgmVolume > 0 && !document.hidden;
  audio.volume = Math.max(0, Math.min(1, settings.bgmVolume / 100));

  if (!shouldPlay) {
    if (!audio.paused) audio.pause();
    return;
  }

  if (fromUserGesture) {
    bgmUnlocked = true;
  }

  if (bgmUnlocked && audio.paused) {
    void audio.play().catch(() => {
      // 브라우저 자동재생 정책으로 막힌 경우 다음 클릭에서 다시 시도한다.
      bgmUnlocked = false;
    });
  }
}

/** 사용자가 화면을 누를 때 BGM 재생을 시도한다. 이미 나오고 있으면 아무것도 하지 않는다. */
export function tryUnlockBgm(settings: SoundSettings): void {
  if (bgmAudio && !bgmAudio.paused) return;
  syncBgm(settings, true);
}

/** 나무 서랍·목패 클릭 효과음 (Web Audio 합성) */
export function playDrawerSound(settings: SoundSettings): void {
  if (settings.muted || settings.sfxVolume === 0) return;
  const ctx = getSfxContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const level = (settings.sfxVolume / 100) * 0.24;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(260, now);
  osc.frequency.exponentialRampToValueAtTime(118, now + 0.065);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(level, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}

/** 신사 방울·풍경(Chime) 효과음 (뽑기 시 재생) */
export function playChimeSound(settings: SoundSettings): void {
  if (settings.muted || settings.sfxVolume === 0) return;
  const ctx = getSfxContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const level = (settings.sfxVolume / 100) * 0.16;
  const partials: readonly [freq: number, weight: number, duration: number][] = [
    [1174.66, 1.0, 0.85], // D6
    [1760.0, 0.55, 0.68], // A6
    [2349.32, 0.3, 0.52], // D7
  ];

  for (const [freq, weight, duration] of partials) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(level * weight, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
}
