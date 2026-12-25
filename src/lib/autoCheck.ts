import type { CheckId, CheckStatus } from '../types';
import { gatherDeviceStats, type DeviceStats } from './deviceStats';

export type StagePhase =
  | { kind: 'idle' }
  | { kind: 'network'; samples: number[]; total: number }
  | { kind: 'screen'; colorName: string; colorHex: string; step: number; total: number }
  | {
      kind: 'audio';
      channel: 'left' | 'right' | 'stereo';
      freq: string;
      micActive: boolean;
      micLevel: number;
      micPeak: number;
      micBands: number[];
      micDetectedTone: boolean;
      micNote: string;
    }
  | { kind: 'camera'; stream: MediaStream | null; resolution: string; brightness: number | null; blocked: boolean }
  | {
      kind: 'keyboard';
      pressedCodes: string[];
      targetKey: string;
      totalKeys: number;
      onFinish: (skipped: boolean) => void;
    }
  | { kind: 'battery'; stats: DeviceStats | null };

export interface AutoCheckUpdate {
  id: CheckId;
  status: CheckStatus;
  note: string;
}

export interface AutoCheckCallbacks {
  onStart: (id: CheckId, label: string, detail: string) => void;
  onPhase: (phase: StagePhase) => void;
  onResult: (update: AutoCheckUpdate) => void;
  onStats: (stats: DeviceStats) => void;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function runNetwork(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'network',
    'Testing Network & Latency',
    'Sending 5 round-trip probes to measure real ping speed and connection stability.',
  );
  if (!navigator.onLine) {
    cb.onResult({ id: 'network', status: 'fail', note: 'Device is offline' });
    return;
  }

  const samples: number[] = [];
  const total = 5;
  cb.onPhase({ kind: 'network', samples: [], total });
  await sleep(320);

  try {
    for (let i = 0; i < total; i++) {
      const start = performance.now();
      await fetch(`https://www.cloudflare.com/cdn-cgi/trace?t=${Date.now()}-${i}`, {
        mode: 'no-cors',
        cache: 'no-store',
      });
      const ms = Math.round(performance.now() - start);
      samples.push(ms);
      cb.onPhase({ kind: 'network', samples: [...samples], total });
      await sleep(420);
    }

    const valid = samples.length > 2 ? samples.slice(1) : samples;
    const avg = Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
    let jitSum = 0;
    for (let i = 1; i < valid.length; i++) {
      jitSum += Math.abs(valid[i] - valid[i - 1]);
    }
    const jitter = valid.length > 1 ? Math.round(jitSum / (valid.length - 1)) : 0;
    await sleep(350);
    cb.onResult({
      id: 'network',
      status: avg < 250 ? 'pass' : 'fail',
      note: `${avg} ms ping · ${jitter} ms jitter`,
    });
  } catch {
    cb.onResult({ id: 'network', status: 'fail', note: 'Probe unreachable' });
  }
}

async function runScreen(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'screen',
    'Checking Display & Sub-Pixels',
    'Slowly cycling black, red, green, blue, and white panels to inspect uniformity.',
  );
  const swatches = [
    { name: 'Black Uniformity', hex: '#020617' },
    { name: 'Red Sub-Pixels', hex: '#dc2626' },
    { name: 'Green Sub-Pixels', hex: '#16a34a' },
    { name: 'Blue Sub-Pixels', hex: '#2563eb' },
    { name: 'White Balance', hex: '#f8fafc' },
  ];

  for (let i = 0; i < swatches.length; i++) {
    cb.onPhase({
      kind: 'screen',
      colorName: swatches[i].name,
      colorHex: swatches[i].hex,
      step: i + 1,
      total: swatches.length,
    });
    await sleep(750);
  }

  const w = window.screen.width;
  const h = window.screen.height;
  const dpr = window.devicePixelRatio || 1;
  const depth = window.screen.colorDepth;
  const hdr = window.matchMedia?.('(dynamic-range: high)').matches ? ' · HDR' : '';
  cb.onResult({
    id: 'screen',
    status: w > 0 && h > 0 && depth >= 24 ? 'pass' : 'fail',
    note: `${w} × ${h} · ${dpr.toFixed(1)}× · ${depth}-bit${hdr}`,
  });
}

async function runSpeakersAndMic(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'speaker',
    'Testing Speakers & Microphone',
    'Playing Left, Right, and Stereo tones — your mic must actually hear the sound to pass.',
  );

  let micStream: MediaStream | null = null;
  let micCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let micLabel = 'Default Microphone';
  let micDenied = false;

  if (navigator.mediaDevices?.getUserMedia) {
    try {
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const track = micStream.getAudioTracks()[0];
      micLabel = track?.label || 'Default Microphone';
      micCtx = new AudioContext();
      await micCtx.resume().catch(() => {});
      const source = micCtx.createMediaStreamSource(micStream);
      analyser = micCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.62;
      source.connect(analyser);
    } catch {
      micDenied = true;
    }
  } else {
    micDenied = true;
  }

  let currentChannel: 'left' | 'right' | 'stereo' = 'left';
  let currentFreq = '440 Hz';
  let peak = 0;
  let everHeardSignal = false;
  let runningLoop = true;

  const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
  const timeData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
  const HALF_BANDS = 15; // mirrored around center -> 30 bars total with peaks in the middle!

  const pollMic = async () => {
    while (runningLoop) {
      let level = 0;
      const half: number[] = [];
      let detectedTone = false;

      if (analyser && freqData && timeData) {
        analyser.getByteTimeDomainData(timeData);
        analyser.getByteFrequencyData(freqData);

        let sum = 0;
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          sum += v * v;
        }
        level = Math.min(100, Math.round(Math.sqrt(sum / timeData.length) * 440));
        if (level > peak) peak = level;

        // Bin 0..42 captures the 392-659 Hz speaker tones clearly.
        // Strongest bins sit closest to index 0, so mirroring places the peak in the MIDDLE.
        const usableBins = Math.min(freqData.length, 42);
        let maxBinVal = 0;
        for (let i = 0; i < HALF_BANDS; i++) {
          const start = Math.floor((i / HALF_BANDS) * usableBins);
          const end = Math.max(start + 1, Math.floor(((i + 1) / HALF_BANDS) * usableBins));
          let binMax = 0;
          for (let b = start; b < end; b++) {
            if (freqData[b] > binMax) binMax = freqData[b];
          }
          if (binMax > maxBinVal) maxBinVal = binMax;
          half.push(Math.max(10, Math.min(100, Math.round((binMax / 210) * 100))));
        }

        // Strict real-time detection threshold
        detectedTone = maxBinVal > 68 || level >= 10;
        if (detectedTone) everHeardSignal = true;
      } else {
        for (let i = 0; i < HALF_BANDS; i++) half.push(10);
      }

      // Mirror so strongest energy appears in the center of the visualizer
      const bands = [...half.slice().reverse(), ...half];

      cb.onPhase({
        kind: 'audio',
        channel: currentChannel,
        freq: currentFreq,
        micActive: Boolean(analyser),
        micLevel: level,
        micPeak: peak,
        micBands: bands,
        micDetectedTone: detectedTone,
        micNote: micDenied
          ? 'Microphone permission denied'
          : detectedTone
            ? `Signal detected on ${micLabel}`
            : `Listening on ${micLabel}`,
      });
      await sleep(55);
    }
  };

  const micLoopPromise = pollMic();

  let audioCtx: AudioContext | null = null;
  let speakerOk = false;

  const playTone = async (pan: number, fStart: number, fEnd: number, durSec: number) => {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const panner = audioCtx.createStereoPanner();
    osc.type = 'sine';
    osc.connect(gain);
    gain.connect(panner);
    panner.connect(audioCtx.destination);
    const now = audioCtx.currentTime;
    panner.pan.setValueAtTime(pan, now);
    osc.frequency.setValueAtTime(fStart, now);
    if (fEnd !== fStart) {
      osc.frequency.linearRampToValueAtTime(fEnd, now + durSec - 0.08);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.24, now + 0.08);
    gain.gain.setValueAtTime(0.24, now + durSec - 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    osc.start(now);
    osc.stop(now + durSec + 0.02);
    await sleep(durSec * 1000 + 260);
  };

  try {
    audioCtx = new AudioContext();
    await audioCtx.resume().catch(() => {});

    currentChannel = 'left';
    currentFreq = '440 Hz · Left';
    await playTone(-1, 440, 440, 1.15);

    currentChannel = 'right';
    currentFreq = '554 Hz · Right';
    await playTone(1, 554.37, 554.37, 1.15);

    currentChannel = 'stereo';
    currentFreq = '392 → 659 Hz · Stereo';
    await playTone(0, 392, 659.25, 1.35);

    speakerOk = audioCtx.state === 'running';
  } catch {
    speakerOk = false;
  } finally {
    runningLoop = false;
    await micLoopPromise;
    await audioCtx?.close().catch(() => {});
    micStream?.getTracks().forEach((t) => t.stop());
    await micCtx?.close().catch(() => {});
  }

  cb.onResult({
    id: 'speaker',
    status: speakerOk ? 'pass' : 'fail',
    note: speakerOk ? 'Left, Right & Stereo played' : 'Audio playback blocked',
  });

  if (micDenied) {
    cb.onResult({ id: 'mic', status: 'fail', note: 'Permission denied or no mic' });
  } else if (!everHeardSignal || peak < 6) {
    cb.onResult({
      id: 'mic',
      status: 'fail',
      note: `No signal detected (Peak ${peak}%)`,
    });
  } else {
    cb.onResult({
      id: 'mic',
      status: 'pass',
      note: `${micLabel} · Peak ${peak}%`,
    });
  }
}

async function runCamera(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'camera',
    'Inspecting Camera Sensor',
    'Checking live video frames, brightness, and visual detail to ensure camera is not blocked.',
  );
  cb.onPhase({
    kind: 'camera',
    stream: null,
    resolution: 'Waiting for permission…',
    brightness: null,
    blocked: false,
  });

  if (!navigator.mediaDevices?.getUserMedia) {
    cb.onResult({ id: 'camera', status: 'fail', note: 'Camera API unavailable' });
    return;
  }

  let stream: MediaStream | null = null;
  let probeVideo: HTMLVideoElement | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    const track = stream.getVideoTracks()[0];
    const settings = track?.getSettings();
    const res =
      settings?.width && settings?.height
        ? `${settings.width} × ${settings.height}`
        : 'Video Active';
    const fps = settings?.frameRate ? ` · ${Math.round(settings.frameRate)} fps` : '';

    // Hidden probe video to measure real pixel brightness & detail variance
    probeVideo = document.createElement('video');
    probeVideo.srcObject = stream;
    probeVideo.muted = true;
    probeVideo.playsInline = true;
    await probeVideo.play().catch(() => {});

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 36;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    let maxBrightness = 0;
    let maxVariance = 0;
    let gotAnyFrame = false;

    const endAt = performance.now() + 2800;
    while (performance.now() < endAt) {
      let avgBright = 0;
      let variance = 0;
      if (ctx && probeVideo.readyState >= 2) {
        gotAnyFrame = true;
        ctx.drawImage(probeVideo, 0, 0, canvas.width, canvas.height);
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = data.length / 4;
        let lumSum = 0;
        const lums: number[] = [];
        for (let i = 0; i < data.length; i += 4) {
          const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          lums.push(l);
          lumSum += l;
        }
        const mean = lumSum / pixels;
        let sq = 0;
        for (let i = 0; i < lums.length; i++) {
          const d = lums[i] - mean;
          sq += d * d;
        }
        avgBright = Math.round((mean / 255) * 100);
        variance = Math.sqrt(sq / pixels);
        if (avgBright > maxBrightness) maxBrightness = avgBright;
        if (variance > maxVariance) maxVariance = variance;
      }

      const isBlocked = gotAnyFrame && maxBrightness < 7 && maxVariance < 6;
      cb.onPhase({
        kind: 'camera',
        stream,
        resolution: `${res}${fps}`,
        brightness: gotAnyFrame ? avgBright : null,
        blocked: isBlocked,
      });
      await sleep(160);
    }

    const failedBlack = !gotAnyFrame || (maxBrightness < 7 && maxVariance < 6);
    if (failedBlack) {
      cb.onResult({
        id: 'camera',
        status: 'fail',
        note: !gotAnyFrame
          ? 'No video frames received'
          : `Camera blocked or dark (${maxBrightness}% light)`,
      });
    } else {
      cb.onResult({
        id: 'camera',
        status: 'pass',
        note: `${res}${fps} · ${maxBrightness}% light`,
      });
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    cb.onResult({
      id: 'camera',
      status: 'fail',
      note:
        msg.includes('denied') || msg.includes('permission')
          ? 'Permission denied'
          : 'No camera found',
    });
  } finally {
    if (probeVideo) probeVideo.srcObject = null;
    stream?.getTracks().forEach((t) => t.stop());
    cb.onPhase({
      kind: 'camera',
      stream: null,
      resolution: 'Complete',
      brightness: null,
      blocked: false,
    });
  }
}

const TARGET_KEY_SEQUENCE: Array<{ code: string; label: string }> = [
  { code: 'KeyQ', label: 'Q' },
  { code: 'KeyW', label: 'W' },
  { code: 'KeyE', label: 'E' },
  { code: 'KeyR', label: 'R' },
  { code: 'KeyT', label: 'T' },
  { code: 'KeyY', label: 'Y' },
  { code: 'KeyU', label: 'U' },
  { code: 'KeyI', label: 'I' },
  { code: 'KeyO', label: 'O' },
  { code: 'KeyP', label: 'P' },
  { code: 'KeyA', label: 'A' },
  { code: 'KeyS', label: 'S' },
  { code: 'KeyD', label: 'D' },
  { code: 'KeyF', label: 'F' },
  { code: 'KeyG', label: 'G' },
  { code: 'KeyH', label: 'H' },
  { code: 'KeyJ', label: 'J' },
  { code: 'KeyK', label: 'K' },
  { code: 'KeyL', label: 'L' },
  { code: 'KeyZ', label: 'Z' },
  { code: 'KeyX', label: 'X' },
  { code: 'KeyC', label: 'C' },
  { code: 'KeyV', label: 'V' },
  { code: 'KeyB', label: 'B' },
  { code: 'KeyN', label: 'N' },
  { code: 'KeyM', label: 'M' },
  { code: 'Space', label: 'Space' },
];

async function runKeyboard(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'keyboard',
    'Press the Highlighted Keys',
    'Tap the softly lit key on your keyboard — every pressed key lights up solid blue.',
  );

  await new Promise<void>((resolve) => {
    const pressed = new Set<string>();
    let targetIdx = 0;
    let settled = false;

    const cleanup = () => {
      window.removeEventListener('keydown', onKeyDown);
    };

    const finish = (skipped: boolean) => {
      if (settled) return;
      settled = true;
      cleanup();

      const count = pressed.size;
      if (skipped || count === 0) {
        cb.onResult({
          id: 'keyboard',
          status: 'fail',
          note:
            count === 0
              ? 'No keys pressed'
              : `Incomplete (${count}/${TARGET_KEY_SEQUENCE.length} keys)`,
        });
      } else {
        cb.onResult({
          id: 'keyboard',
          status: 'pass',
          note: `${count} key${count > 1 ? 's' : ''} verified live`,
        });
      }
      resolve();
    };

    const emit = () => {
      const nextTarget =
        TARGET_KEY_SEQUENCE.find((k) => !pressed.has(k.code))?.code ??
        TARGET_KEY_SEQUENCE[targetIdx % TARGET_KEY_SEQUENCE.length].code;
      cb.onPhase({
        kind: 'keyboard',
        pressedCodes: Array.from(pressed),
        targetKey: nextTarget,
        totalKeys: TARGET_KEY_SEQUENCE.length,
        onFinish: finish,
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      pressed.add(e.code);
      if (pressed.size >= TARGET_KEY_SEQUENCE.length) {
        emit();
        setTimeout(() => finish(false), 320);
        return;
      }
      targetIdx++;
      emit();
    };

    window.addEventListener('keydown', onKeyDown);
    emit();
  });
}

async function runBattery(cb: AutoCheckCallbacks): Promise<DeviceStats> {
  cb.onStart(
    'battery',
    'Reading Hardware & Battery Stats',
    'Detecting CPU threads, memory, WebGL graphics, display gamut, OS, and battery.',
  );
  cb.onPhase({ kind: 'battery', stats: null });
  await sleep(450);
  const stats = await gatherDeviceStats();
  cb.onStats(stats);
  cb.onPhase({ kind: 'battery', stats });
  await sleep(1250);

  const lowBatteryNote =
    stats.batteryLevel !== null && stats.batteryLevel <= 15 && !stats.charging
      ? ' · Low charge'
      : '';

  cb.onResult({
    id: 'battery',
    status: 'pass',
    note:
      stats.batteryLevel !== null
        ? `${stats.batteryLevel}%${stats.charging ? ' · Charging' : lowBatteryNote} · ${stats.cpuThreads}`
        : `${stats.cpuThreads} · ${stats.ram}`,
  });
  return stats;
}

export async function runFullAutoCheck(
  callbacks: AutoCheckCallbacks,
): Promise<DeviceStats> {
  await runNetwork(callbacks);
  await runScreen(callbacks);
  await runSpeakersAndMic(callbacks);
  await runCamera(callbacks);
  await runKeyboard(callbacks);
  const stats = await runBattery(callbacks);
  callbacks.onPhase({ kind: 'idle' });
  return stats;
}
