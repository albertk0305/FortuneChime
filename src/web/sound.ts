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

let rattleNoiseBuffer: { ctx: AudioContext; buffer: AudioBuffer } | undefined;
let activeRattle:
  | {
      ctx: AudioContext;
      gain: GainNode;
      nodes: AudioScheduledSourceNode[];
      timer: ReturnType<typeof setTimeout>;
    }
  | undefined;

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (rattleNoiseBuffer && rattleNoiseBuffer.ctx === ctx) {
    return rattleNoiseBuffer.buffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.12));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  rattleNoiseBuffer = { ctx, buffer };
  return buffer;
}

/** 재생 중인 운세통 달그락 효과음을 부드럽게 멈춘다. */
export function stopTubeRattleSound(): void {
  const current = activeRattle;
  if (!current) return;
  activeRattle = undefined;
  clearTimeout(current.timer);

  const now = current.ctx.currentTime;
  try {
    current.gain.gain.cancelScheduledValues(now);
    current.gain.gain.setValueAtTime(Math.max(0.0001, current.gain.gain.value), now);
    current.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    for (const node of current.nodes) {
      try {
        node.stop(now + 0.04);
      } catch {
        // 이미 끝난 노드는 무시한다.
      }
    }
  } catch {
    // 닫힌 오디오 컨텍스트는 무시한다.
  }
}

/** 나무 운세통 흔들기(달그락) 효과음 (Web Audio 합성) */
export function playTubeRattleSound(settings: SoundSettings): void {
  stopTubeRattleSound();
  if (settings.muted || settings.sfxVolume === 0) return;
  const context = getSfxContext();
  if (!context) return;
  // 안쪽 함수에서도 값이 있다고 알 수 있게 다시 담는다.
  const ctx: AudioContext = context;

  const now = ctx.currentTime;
  const level = (settings.sfxVolume / 100) * 0.55;
  const noiseBuffer = getNoiseBuffer(ctx);
  const reducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const master = ctx.createGain();
  master.gain.setValueAtTime(level, now);

  // 저역 뭉침과 고역 치찰음을 다듬어 마른 나무·대나무 질감을 살린다.
  const highpass = ctx.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.setValueAtTime(190, now);

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.setValueAtTime(4500, now);

  master.connect(highpass);
  highpass.connect(lowpass);
  lowpass.connect(ctx.destination);

  const nodes: AudioScheduledSourceNode[] = [];

  function scheduleWoodHit(
    offset: number,
    intensity: number,
    pitch: number,
    wallKnock: boolean,
  ): void {
    const start = now + Math.max(0, offset);

    // 1) 대나무 막대끼리 부딪히는 짧은 목질 어택(필터 노이즈)
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime((wallKnock ? 1650 : 2250) * pitch, start);
    filter.Q.setValueAtTime(wallKnock ? 4.2 : 6.0, start);

    const noiseGain = ctx.createGain();
    const clickDur = wallKnock ? 0.024 : 0.017;
    noiseGain.gain.setValueAtTime(0.0001, start);
    noiseGain.gain.linearRampToValueAtTime(intensity * 0.62, start + 0.002);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + clickDur);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(master);
    const bufferOffset = Math.random() * 0.07;
    noise.start(start, bufferOffset, clickDur + 0.01);
    nodes.push(noise);

    // 2) 속이 빈 나무통·대나무 공명음
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "triangle";
    const baseFreq = (wallKnock ? 520 : 1240) * pitch;
    const bodyDur = wallKnock ? 0.038 : 0.024;
    osc.frequency.setValueAtTime(baseFreq, start);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.84, start + bodyDur);

    oscGain.gain.setValueAtTime(0.0001, start);
    oscGain.gain.linearRampToValueAtTime(intensity * (wallKnock ? 0.34 : 0.19), start + 0.002);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, start + bodyDur);

    osc.connect(oscGain);
    oscGain.connect(master);
    osc.start(start);
    osc.stop(start + bodyDur + 0.006);
    nodes.push(osc);
  }

  const jitter = () => (Math.random() - 0.5) * 0.012;
  const pitchJitter = () => 0.92 + Math.random() * 0.16;

  // CSS .shaking(0.28s 주기)에 맞춰 흔들릴 때마다 대나무 막대가 달그락거리는 패턴
  const cycles = reducedMotion ? [0.01] : [0.01, 0.29, 0.57, 0.85];
  const strengths = [0.95, 1.0, 0.96, 0.84];

  for (let i = 0; i < cycles.length; i += 1) {
    const base = cycles[i] ?? 0;
    const strength = strengths[i] ?? 0.9;

    // 아래로 흔드는 타격: 통 벽면 울림 + 막대 2~3개 연쇄 충돌
    scheduleWoodHit(base + jitter(), strength * 0.95, pitchJitter(), true);
    scheduleWoodHit(base + 0.024 + jitter(), strength * 0.68, pitchJitter() * 1.08, false);
    scheduleWoodHit(base + 0.052 + jitter(), strength * 0.54, pitchJitter() * 0.96, false);
    if (!reducedMotion && i < 3) {
      scheduleWoodHit(base + 0.08 + jitter(), strength * 0.4, pitchJitter() * 1.15, false);
    }

    // 반동으로 되돌아오는 타격
    if (!reducedMotion) {
      const rebound = base + 0.14;
      scheduleWoodHit(rebound + jitter(), strength * 0.78, pitchJitter() * 1.04, true);
      scheduleWoodHit(rebound + 0.025 + jitter(), strength * 0.58, pitchJitter() * 1.12, false);
      scheduleWoodHit(rebound + 0.055 + jitter(), strength * 0.42, pitchJitter() * 0.94, false);
    }
  }

  // 마지막에 막대 하나가 구멍에 걸리며 멈추는 짧은 '탁' 소리
  const settleAt = reducedMotion ? 0.14 : 1.09;
  scheduleWoodHit(settleAt, 0.72, 1.06, false);
  scheduleWoodHit(settleAt + 0.018, 0.52, 0.92, true);

  const totalMs = Math.ceil((settleAt + 0.12) * 1000);
  const entry = {
    ctx,
    gain: master,
    nodes,
    timer: setTimeout(() => {
      if (activeRattle === entry) {
        activeRattle = undefined;
      }
    }, totalMs),
  };
  activeRattle = entry;
}

/** 신사 방울·풍경(Chime) 효과음 (뽑기 결과 막대 등장 시 재생) */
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

let paperTieBuffer: { ctx: AudioContext; buffer: AudioBuffer } | undefined;

/** 얇은 종이가 스르륵 미끄러지며 줄에 감기는 소리를 만든다. 한 번 만들면 다시 쓴다. */
function getPaperTieBuffer(ctx: AudioContext): AudioBuffer {
  if (paperTieBuffer?.ctx === ctx) return paperTieBuffer.buffer;

  // 시작(초), 길이(초), 세기. 서로 겹쳐서 끊기지 않고 한 번에 쓸리는 소리로 들린다.
  const slides: readonly [start: number, duration: number, strength: number][] = [
    [0, 0.5, 0.75], // 종이를 손끝으로 쓸어 접기
    [0.32, 0.58, 1], // 줄에 둘러 당기기
  ];
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * 0.95), rate);
  const data = buffer.getChannelData(0);

  for (const [start, duration, strength] of slides) {
    const first = Math.floor(start * rate);
    const length = Math.floor(duration * rate);
    // 종이 결에 걸리는 느낌. 세기를 천천히 흔들어 톡톡 튀는 소리 없이 '르륵'만 남긴다.
    let grain = 0.5;
    let target = 0.5;
    const step = Math.floor(rate * 0.018);
    const glide = 1 - Math.exp(-1 / (rate * 0.008));
    for (let i = 0; i < length; i += 1) {
      if (i % step === 0) target = Math.random();
      grain += (target - grain) * glide;
      // 부드럽게 커졌다가 더 길게 잦아든다.
      const shape = Math.sin(Math.PI * (i / length) ** 0.75) ** 2;
      const sample = (Math.random() * 2 - 1) * shape * strength * (0.6 + 0.4 * grain);
      data[first + i] = (data[first + i] ?? 0) + sample;
    }
  }

  paperTieBuffer = { ctx, buffer };
  return buffer;
}

/** 운세 종이를 스르륵 접어 묶는 효과음 (묶기를 고를 때 재생) */
export function playPaperTieSound(settings: SoundSettings): void {
  if (settings.muted || settings.sfxVolume === 0) return;
  const ctx = getSfxContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = getPaperTieBuffer(ctx);

  // 쓸리는 높이가 살짝 올라갔다 내려오고, 날카로운 고음은 덜어 낸다.
  const sweep = ctx.createBiquadFilter();
  sweep.type = "bandpass";
  sweep.Q.setValueAtTime(0.7, now);
  sweep.frequency.setValueAtTime(1500, now);
  sweep.frequency.linearRampToValueAtTime(2600, now + 0.5);
  sweep.frequency.linearRampToValueAtTime(1700, now + 0.9);
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.setValueAtTime(4200, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime((settings.sfxVolume / 100) * 0.3, now);

  source.connect(sweep);
  sweep.connect(lowpass);
  lowpass.connect(gain);
  gain.connect(ctx.destination);
  source.start(now);
}

/**
 * 브라우저가 사용자 조작 없이 효과음을 자동 재생할 수 있는지 짧게 확인한다.
 * 자동재생이 막혀 있으면 false를 돌려줘, 진입 화면에서 탭 후 종소리를 울리게 한다.
 */
export async function probeSfxAutoplay(): Promise<boolean> {
  const context = getSfxContext();
  if (!context) return false;
  const ctx: AudioContext = context;
  if (ctx.state === "running") return true;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => finish(ctx.state === "running"), 120);
    void ctx
      .resume()
      .then(() => finish(ctx.state === "running"))
      .catch(() => finish(false));
  });
}

/**
 * 첫 진입 연출용 유리 풍경(후린) 종 효과음.
 * 처마 아래 여러 종이 바람에 차례로 울리는 맑은 유리 배음을 합성한다.
 */
export function playIntroChimeSound(
  settings: SoundSettings,
  fromUserGesture = false,
): {
  cancel: () => void;
  hasStarted: () => boolean;
} {
  const noop = { cancel: () => {}, hasStarted: () => false };
  if (settings.muted || settings.sfxVolume === 0) return noop;
  const context = getSfxContext();
  if (!context) return noop;
  const ctx: AudioContext = context;

  let cancelled = false;
  let started = false;
  let master: GainNode | undefined;
  const nodes: AudioScheduledSourceNode[] = [];

  function schedule(audioCtx: AudioContext): void {
    if (cancelled || started) return;
    started = true;

    const now = audioCtx.currentTime;
    const level = (settings.sfxVolume / 100) * 0.24;
    const noiseBuffer = getNoiseBuffer(audioCtx);

    const bus = audioCtx.createGain();
    bus.gain.setValueAtTime(1, now);
    bus.connect(audioCtx.destination);
    master = bus;

    // 처마 아래 유리 풍경들이 바람결을 따라 차례로 울리는 맑은 화음 (G6 · B6 · E7 · F#7 · E6/E7)
    const strikes: readonly [offset: number, freq: number, strength: number, decay: number][] = [
      [0.03, 1567.98, 0.78, 1.35], // G6 (첫 바람결)
      [0.22, 1975.53, 0.88, 1.45], // B6 (오른쪽 풍경)
      [0.44, 2637.02, 1.0, 1.65], // E7 (가운데 대표 풍경)
      [0.72, 2959.96, 0.78, 1.35], // F#7 (왼쪽 풍경)
      [1.04, 1318.51, 0.62, 1.45], // E6 (따뜻한 잔향 화음)
      [1.1, 2637.02, 0.52, 1.35], // E7 (맑은 여운)
    ];

    for (const [offset, freq, strength, decay] of strikes) {
      const start = now + offset;

      // 1) 유리 추(설)가 유리 갓에 닿는 찰나의 맑은 '팅' 어택
      const tink = audioCtx.createBufferSource();
      tink.buffer = noiseBuffer;
      const tinkFilter = audioCtx.createBiquadFilter();
      tinkFilter.type = "bandpass";
      tinkFilter.frequency.setValueAtTime(Math.min(7200, freq * 2.4), start);
      tinkFilter.Q.setValueAtTime(9.5, start);

      const tinkGain = audioCtx.createGain();
      tinkGain.gain.setValueAtTime(0.0001, start);
      tinkGain.gain.linearRampToValueAtTime(level * strength * 0.48, start + 0.0015);
      tinkGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.015);

      tink.connect(tinkFilter);
      tinkFilter.connect(tinkGain);
      tinkGain.connect(bus);
      tink.start(start, Math.random() * 0.05, 0.022);
      nodes.push(tink);

      // 2) 유리 풍경 특유의 미세한 맥놀이(shimmer)와 고차 비정수 배음
      const partials: readonly [ratio: number, weight: number, dur: number][] = [
        [1, 0.88, decay],
        [1.0019, 0.44, decay * 0.92],
        [2.01, 0.26, decay * 0.54],
        [2.76, 0.14, decay * 0.34],
      ];

      for (const [ratio, weight, dur] of partials) {
        const partialFreq = freq * ratio;
        if (partialFreq > audioCtx.sampleRate * 0.45) continue;

        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(partialFreq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(level * strength * weight, start + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        osc.connect(gain);
        gain.connect(bus);
        osc.start(start);
        osc.stop(start + dur + 0.03);
        nodes.push(osc);
      }
    }
  }

  if (fromUserGesture || ctx.state === "running") {
    schedule(ctx);
  } else {
    void ctx
      .resume()
      .then(() => {
        if (!cancelled && ctx.state === "running") {
          schedule(ctx);
        }
      })
      .catch(() => {});
  }

  return {
    hasStarted: () => started,
    cancel: () => {
      cancelled = true;
      if (!master) return;
      const now = ctx.currentTime;
      try {
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
        for (const node of nodes) {
          try {
            node.stop(now + 0.24);
          } catch {
            // 이미 끝난 노드는 무시한다.
          }
        }
      } catch {
        // 닫힌 오디오 컨텍스트는 무시한다.
      }
    },
  };
}
