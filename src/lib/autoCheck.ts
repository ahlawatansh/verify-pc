import type { CheckId, CheckStatus } from '../types';
import { gatherDeviceStats, type DeviceStats } from './deviceStats';

export interface TrackpadState {
  movedPoints: Array<{ x: number; y: number }>;
  leftClick: boolean;
  rightClick: boolean;
  doubleClick: boolean;
  scrolled: boolean;
}

export type StagePhase =
  | { kind: 'idle' }
  | { kind: 'network'; samples: number[]; total: number }
  | {
      kind: 'screen';
      colorName: string;
      colorHex: string;
      step: number;
      total: number;
      refreshHz: number | null;
      fullscreenActive: boolean;
    }
  | {
      kind: 'audio';
      channel: 'left' | 'right' | 'stereo' | 'sweep';
      freq: string;
      micActive: boolean;
      micLevel: number;
      micPeak: number;
      micBands: number[];
      micDetectedTone: boolean;
      micNote: string;
      leftStatus: 'pending' | 'ok' | 'fail';
      rightStatus: 'pending' | 'ok' | 'fail';
    }
  | {
      kind: 'micOnly';
      micLevel: number;
      micPeak: number;
      micBands: number[];
      heard: boolean;
      secondsLeft: number;
      micLabel: string;
    }
  | {
      kind: 'camera';
      stream: MediaStream | null;
      resolution: string;
      brightness: number | null;
      blocked: boolean;
    }
  | {
      kind: 'keyboard';
      pressedCodes: string[];
      targetKey: string;
      totalKeys: number;
      onFinish: (skipped: boolean) => void;
    }
  | {
      kind: 'trackpad';
      state: TrackpadState;
      onUpdate: (patch: Partial<TrackpadState>, movePt?: { x: number; y: number }) => void;
      onFinish: (skipped: boolean) => void;
    }
  | {
      kind: 'storage';
      stage: 'write' | 'read' | 'done';
      writeMs: number | null;
      readMs: number | null;
      mbps: number | null;
    }
  | {
      kind: 'stress';
      progressPct: number;
      fps: number;
      avgFps: number;
      minFps: number;
      opsPerSec: number;
      batteryStart: number | null;
      batteryNow: number | null;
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

export const TARGET_KEY_SEQUENCE: Array<{ code: string; label: string }> = [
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

async function getBatteryLevelSafe(): Promise<number | null> {
  const nav = navigator as Navigator & {
    getBattery?: () => Promise<{ level: number }>;
  };
  if (!nav.getBattery) return null;
  try {
    const b = await nav.getBattery();
    return Math.round(b.level * 100);
  } catch {
    return null;
  }
}

async function runNetwork(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'network',
    'Testing Network & Latency',
    'Sending 5 round-trip probes to measure real ping speed and connection jitter.',
  );
  if (!navigator.onLine) {
    cb.onResult({ id: 'network', status: 'fail', note: 'Device is offline' });
    return;
  }

  const samples: number[] = [];
  const total = 5;
  cb.onPhase({ kind: 'network', samples: [], total });
  await sleep(260);

  try {
    for (let i = 0; i < total; i++) {
      const start = performance.now();
      await fetch(`https://www.cloudflare.com/cdn-cgi/trace?t=${Date.now()}-${i}`, {
        mode: 'no-cors',
        cache: 'no-store',
      });
      samples.push(Math.round(performance.now() - start));
      cb.onPhase({ kind: 'network', samples: [...samples], total });
      await sleep(340);
    }

    const valid = samples.length > 2 ? samples.slice(1) : samples;
    const avg = Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
    let jitSum = 0;
    for (let i = 1; i < valid.length; i++) {
      jitSum += Math.abs(valid[i] - valid[i - 1]);
    }
    const jitter = valid.length > 1 ? Math.round(jitSum / (valid.length - 1)) : 0;
    await sleep(280);
    cb.onResult({
      id: 'network',
      status: avg < 250 ? 'pass' : 'fail',
      note: `${avg} ms ping\u2003${jitter} ms jitter`,
    });
  } catch {
    cb.onResult({ id: 'network', status: 'fail', note: 'Probe unreachable' });
  }
}

async function measureRefreshRate(): Promise<number> {
  return new Promise((resolve) => {
    const timestamps: number[] = [];
    const step = (t: number) => {
      timestamps.push(t);
      if (timestamps.length < 36) {
        requestAnimationFrame(step);
        return;
      }
      const deltas: number[] = [];
      for (let i = 5; i < timestamps.length; i++) {
        deltas.push(timestamps[i] - timestamps[i - 1]);
      }
      deltas.sort((a, b) => a - b);
      const median = deltas[Math.floor(deltas.length / 2)] || 16.67;
      const rawHz = 1000 / median;
      // Snap cleanly to common panel refresh rates when close
      const common = [30, 60, 75, 90, 100, 120, 144, 165, 240];
      let snapped = Math.round(rawHz);
      for (const c of common) {
        if (Math.abs(rawHz - c) <= 4) {
          snapped = c;
          break;
        }
      }
      resolve(snapped);
    };
    requestAnimationFrame(step);
  });
}

async function runScreen(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'screen',
    'Display, Refresh Rate & Pixels',
    'Measuring real panel Hz while cycling black, red, green, blue, gray, and white.',
  );

  const swatches = [
    { name: 'Black Bleed Check', hex: '#020617' },
    { name: 'Red Sub-Pixels', hex: '#dc2626' },
    { name: 'Green Sub-Pixels', hex: '#16a34a' },
    { name: 'Blue Sub-Pixels', hex: '#2563eb' },
    { name: '50% Gray Banding', hex: '#64748b' },
    { name: 'White Uniformity', hex: '#f8fafc' },
  ];

  const hzPromise = measureRefreshRate();
  let refreshHz: number | null = null;

  for (let i = 0; i < swatches.length; i++) {
    if (i === 1 && refreshHz === null) {
      refreshHz = await hzPromise;
    }
    cb.onPhase({
      kind: 'screen',
      colorName: swatches[i].name,
      colorHex: swatches[i].hex,
      step: i + 1,
      total: swatches.length,
      refreshHz,
      fullscreenActive: Boolean(document.fullscreenElement),
    });
    await sleep(620);
  }

  if (refreshHz === null) refreshHz = await hzPromise;
  const w = window.screen.width;
  const h = window.screen.height;
  const dpr = window.devicePixelRatio || 1;
  const depth = window.screen.colorDepth;
  const hdr = window.matchMedia?.('(dynamic-range: high)').matches ? '\u2003HDR' : '';
  cb.onResult({
    id: 'screen',
    status: w > 0 && h > 0 && depth >= 24 ? 'pass' : 'fail',
    note: `${w} × ${h}\u2003${refreshHz} Hz\u2003${dpr.toFixed(1)}×\u2003${depth}-bit${hdr}`,
  });
}

async function runSpeakersAndMic(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'speaker',
    'Speakers, Sweep & Live Microphone',
    'Playing Left, Right, Stereo, and a 60 Hz → 4 kHz sweep while verifying mic loopback.',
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

  let currentChannel: 'left' | 'right' | 'stereo' | 'sweep' = 'left';
  let currentFreq = '800 Hz\u2003Left';
  let targetHz = 800;
  let sampleWindowOpen = false;
  let peak = 0;
  let baselineMeasured = false;
  let leftFloor = 20;
  let rightFloor = 20;
  let midFloor = 20;
  let leftHits = 0;
  let rightHits = 0;
  let stereoHits = 0;
  let sweepHits = 0;
  let leftMaxEnergy = 0;
  let rightMaxEnergy = 0;
  let leftStatus: 'pending' | 'ok' | 'fail' = 'pending';
  let rightStatus: 'pending' | 'ok' | 'fail' = 'pending';
  let runningLoop = true;

  // Higher FFT resolution (2048 -> ~23 Hz/bin) keeps 800 Hz and 1800 Hz miles apart
  if (analyser) {
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.45;
  }

  const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
  const timeData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
  const sampleRate = micCtx?.sampleRate ?? 48000;
  const fftSize = analyser?.fftSize ?? 2048;
  const HALF_BANDS = 15;

  const getBandEnergy = (hz: number, radiusBins = 2): number => {
    if (!freqData) return 0;
    const center = Math.round((hz * fftSize) / sampleRate);
    const start = Math.max(0, center - radiusBins);
    const end = Math.min(freqData.length - 1, center + radiusBins);
    let maxVal = 0;
    for (let b = start; b <= end; b++) {
      if (freqData[b] > maxVal) maxVal = freqData[b];
    }
    return maxVal;
  };

  // Measure separate ambient room noise floors for 800 Hz, 1800 Hz, and mid band
  if (analyser && freqData) {
    const lSamples: number[] = [];
    const rSamples: number[] = [];
    const mSamples: number[] = [];
    const endFloor = performance.now() + 500;
    while (performance.now() < endFloor) {
      analyser.getByteFrequencyData(freqData);
      lSamples.push(getBandEnergy(800, 2));
      rSamples.push(getBandEnergy(1800, 2));
      mSamples.push(getBandEnergy(1200, 3));
      await sleep(50);
    }
    if (lSamples.length > 0) {
      leftFloor = lSamples.reduce((a, b) => a + b, 0) / lSamples.length;
      rightFloor = rSamples.reduce((a, b) => a + b, 0) / rSamples.length;
      midFloor = mSamples.reduce((a, b) => a + b, 0) / mSamples.length;
    }
    baselineMeasured = true;
  }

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

        // Visual spectrum focused on 100 Hz .. 2800 Hz
        const usableBins = Math.min(freqData.length, Math.round((2800 * fftSize) / sampleRate));
        for (let i = 0; i < HALF_BANDS; i++) {
          const start = Math.floor((i / HALF_BANDS) * usableBins);
          const end = Math.max(start + 1, Math.floor(((i + 1) / HALF_BANDS) * usableBins));
          let binMax = 0;
          for (let b = start; b < end; b++) {
            if (freqData[b] > binMax) binMax = freqData[b];
          }
          half.push(Math.max(10, Math.min(100, Math.round((binMax / 210) * 100))));
        }

        // Strict per-channel SNR check ONLY while that channel's tone window is open
        if (baselineMeasured && sampleWindowOpen) {
          if (currentChannel === 'left') {
            const e = getBandEnergy(800, 2);
            if (e > leftMaxEnergy) leftMaxEnergy = e;
            const threshold = Math.max(52, leftFloor * 1.55 + 22);
            detectedTone = e >= threshold;
            if (detectedTone) leftHits++;
          } else if (currentChannel === 'right') {
            const e = getBandEnergy(1800, 2);
            if (e > rightMaxEnergy) rightMaxEnergy = e;
            const threshold = Math.max(52, rightFloor * 1.55 + 22);
            detectedTone = e >= threshold;
            if (detectedTone) rightHits++;
          } else if (currentChannel === 'stereo') {
            const e = Math.max(getBandEnergy(900, 2), getBandEnergy(1350, 2));
            const threshold = Math.max(50, midFloor * 1.55 + 20);
            detectedTone = e >= threshold;
            if (detectedTone) stereoHits++;
          } else {
            const e = Math.max(getBandEnergy(600, 4), getBandEnergy(1400, 5), getBandEnergy(2400, 6));
            const threshold = Math.max(48, Math.max(leftFloor, rightFloor) * 1.5 + 20);
            detectedTone = e >= threshold;
            if (detectedTone) sweepHits++;
          }
        } else if (targetHz > 0) {
          detectedTone = false;
        }
      } else {
        for (let i = 0; i < HALF_BANDS; i++) half.push(10);
      }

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
        leftStatus,
        rightStatus,
      });
      await sleep(55);
    }
  };

  const micLoopPromise = pollMic();

  let audioCtx: AudioContext | null = null;
  let speakerOk = false;

  const playTone = async (
    pan: number,
    fStart: number,
    fEnd: number,
    durSec: number,
    exponential = false,
  ) => {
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
      if (exponential) {
        osc.frequency.exponentialRampToValueAtTime(fEnd, now + durSec - 0.08);
      } else {
        osc.frequency.linearRampToValueAtTime(fEnd, now + durSec - 0.08);
      }
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.32, now + 0.05);
    gain.gain.setValueAtTime(0.32, now + durSec - 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    osc.start(now);
    osc.stop(now + durSec + 0.02);

    await sleep(140);
    sampleWindowOpen = true;
    await sleep(Math.max(200, durSec * 1000 - 240));
    sampleWindowOpen = false;
    await sleep(420);
  };

  try {
    audioCtx = new AudioContext();
    await audioCtx.resume().catch(() => {});

    currentChannel = 'left';
    currentFreq = '800 Hz\u2003Left';
    targetHz = 800;
    await playTone(-1, 800, 800, 1.25);
    if (!micDenied) {
      leftStatus = leftHits >= 3 ? 'ok' : 'fail';
    }

    currentChannel = 'right';
    currentFreq = '1800 Hz\u2003Right';
    targetHz = 1800;
    await playTone(1, 1800, 1800, 1.25);
    if (!micDenied) {
      rightStatus = rightHits >= 3 ? 'ok' : 'fail';
    }

    // Relative dominance check: if one side is way weaker (< 42% of the other), mark it failed
    if (!micDenied) {
      const leftTooWeak = rightMaxEnergy >= 80 && leftMaxEnergy < rightMaxEnergy * 0.42;
      const rightTooWeak = leftMaxEnergy >= 80 && rightMaxEnergy < leftMaxEnergy * 0.42;
      if (leftTooWeak) leftStatus = 'fail';
      if (rightTooWeak) rightStatus = 'fail';
    }

    currentChannel = 'stereo';
    currentFreq = '900 → 1350 Hz\u2003Stereo';
    targetHz = 1200;
    await playTone(0, 900, 1350, 1.15);

    currentChannel = 'sweep';
    currentFreq = '60 Hz → 4 kHz Sweep';
    targetHz = 1400;
    await playTone(0, 60, 4000, 1.75, true);

    speakerOk = audioCtx.state === 'running';
  } catch {
    speakerOk = false;
  } finally {
    sampleWindowOpen = false;
    runningLoop = false;
    await micLoopPromise;
    await audioCtx?.close().catch(() => {});
    micStream?.getTracks().forEach((t) => t.stop());
    await micCtx?.close().catch(() => {});
  }

  // Final status reflects both hit count and relative dominance balance
  const leftHeard = leftStatus === 'ok';
  const rightHeard = rightStatus === 'ok';
  const stereoHeard = stereoHits >= 2;
  const sweepHeard = sweepHits >= 2;

  const totalHits = leftHits + rightHits + stereoHits + sweepHits;
  let verifiedMic = !micDenied && totalHits >= 3;
  let micVoiceConfirmed = false;

  // If mic heard NO speaker audio (e.g. speakers muted or headphones plugged in),
  // run a dedicated 3.5-second voice/clap check to isolate Speaker vs Microphone fault!
  if (!micDenied && !verifiedMic) {
    cb.onStart(
      'mic',
      'Checking Microphone Separately',
      'Speakers were silent to the mic. Say "Hello" or clap now to verify the microphone itself.',
    );

    let isoStream: MediaStream | null = null;
    let isoCtx: AudioContext | null = null;
    let isoPeak = 0;
    let isoVoiceHits = 0;

    try {
      isoStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: true,
        },
      });
      const track = isoStream.getAudioTracks()[0];
      const label = track?.label || micLabel;
      isoCtx = new AudioContext();
      await isoCtx.resume().catch(() => {});
      const src = isoCtx.createMediaStreamSource(isoStream);
      const isoAnalyser = isoCtx.createAnalyser();
      isoAnalyser.fftSize = 256;
      isoAnalyser.smoothingTimeConstant = 0.55;
      src.connect(isoAnalyser);

      const fData = new Uint8Array(isoAnalyser.frequencyBinCount);
      const tData = new Uint8Array(isoAnalyser.frequencyBinCount);
      const endIso = performance.now() + 3500;

      while (performance.now() < endIso) {
        isoAnalyser.getByteTimeDomainData(tData);
        isoAnalyser.getByteFrequencyData(fData);

        let sum = 0;
        for (let i = 0; i < tData.length; i++) {
          const v = (tData[i] - 128) / 128;
          sum += v * v;
        }
        const lvl = Math.min(100, Math.round(Math.sqrt(sum / tData.length) * 420));
        if (lvl > isoPeak) isoPeak = lvl;

        const half: number[] = [];
        const usable = Math.min(fData.length, 48);
        for (let i = 0; i < 15; i++) {
          const s = Math.floor((i / 15) * usable);
          const e = Math.max(s + 1, Math.floor(((i + 1) / 15) * usable));
          let m = 0;
          for (let b = s; b < e; b++) if (fData[b] > m) m = fData[b];
          half.push(Math.max(10, Math.min(100, Math.round((m / 200) * 100))));
        }

        const heardNow = lvl >= 10;
        if (heardNow) isoVoiceHits++;
        const secs = Math.max(0, (endIso - performance.now()) / 1000);

        cb.onPhase({
          kind: 'micOnly',
          micLevel: lvl,
          micPeak: isoPeak,
          micBands: [...half.slice().reverse(), ...half],
          heard: isoVoiceHits >= 2,
          secondsLeft: Math.ceil(secs),
          micLabel: label,
        });

        if (isoVoiceHits >= 4) {
          micVoiceConfirmed = true;
          peak = Math.max(peak, isoPeak);
          await sleep(280);
          break;
        }
        await sleep(60);
      }

      if (isoVoiceHits >= 3) {
        micVoiceConfirmed = true;
        peak = Math.max(peak, isoPeak);
      }
    } catch {
      // keep verifiedMic false
    } finally {
      isoStream?.getTracks().forEach((t) => t.stop());
      await isoCtx?.close().catch(() => {});
    }

    if (micVoiceConfirmed) {
      verifiedMic = true;
    }
  }

  // Re-label speaker result accurately if mic passed on voice while speakers stayed silent
  if (!speakerOk) {
    cb.onResult({
      id: 'speaker',
      status: 'fail',
      note: 'Audio playback blocked',
    });
  } else if (micDenied) {
    cb.onResult({
      id: 'speaker',
      status: 'pass',
      note: 'L/R & Sweep played (mic unavailable)',
    });
  } else if (leftHeard && rightHeard) {
    cb.onResult({
      id: 'speaker',
      status: 'pass',
      note: `Left & Right verified${sweepHeard ? '\u2003Sweep OK' : ''}`,
    });
  } else if (leftHeard && !rightHeard) {
    cb.onResult({
      id: 'speaker',
      status: 'fail',
      note: `Right speaker silent / damaged (L:${leftMaxEnergy} R:${rightMaxEnergy})`,
    });
  } else if (!leftHeard && rightHeard) {
    cb.onResult({
      id: 'speaker',
      status: 'fail',
      note: `Left speaker silent / damaged (L:${leftMaxEnergy} R:${rightMaxEnergy})`,
    });
  } else if (stereoHeard || sweepHeard) {
    cb.onResult({
      id: 'speaker',
      status: 'fail',
      note: 'L/R channels weak or unbalanced',
    });
  } else if (micVoiceConfirmed) {
    cb.onResult({
      id: 'speaker',
      status: 'fail',
      note: 'Speakers muted or faulty (mic works)',
    });
  } else {
    cb.onResult({
      id: 'speaker',
      status: 'fail',
      note: 'No speaker output detected',
    });
  }

  if (micDenied) {
    cb.onResult({ id: 'mic', status: 'fail', note: 'Permission denied or no mic' });
  } else if (!verifiedMic) {
    cb.onResult({
      id: 'mic',
      status: 'fail',
      note: 'No sound detected',
    });
  } else if (micVoiceConfirmed) {
    cb.onResult({
      id: 'mic',
      status: 'pass',
      note: `${micLabel}\u2003Voice verified\u2003Peak ${peak}%`,
    });
  } else {
    const chList = [
      leftHeard ? 'L' : '',
      rightHeard ? 'R' : '',
      stereoHeard ? 'Stereo' : '',
      sweepHeard ? 'Sweep' : '',
    ]
      .filter(Boolean)
      .join(' ');
    cb.onResult({
      id: 'mic',
      status: 'pass',
      note: `${micLabel}\u2003${chList ? `Heard ${chList}\u2003` : ''}Peak ${peak}%`,
    });
  }
}

async function runCamera(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'camera',
    'Inspecting Camera Sensor',
    'Checking live video frames, brightness, and visual detail to ensure lens is not blocked.',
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
    const fps = settings?.frameRate ? `\u2003${Math.round(settings.frameRate)} fps` : '';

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

    const endAt = performance.now() + 2600;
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
        note: `${res}${fps}\u2003${maxBrightness}% light`,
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

async function runKeyboard(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'keyboard',
    'Press All 27 Highlighted Keys',
    'Press selected key on your keyboard — pressed keys turn solid blue.',
  );

  await new Promise<void>((resolve) => {
    const pressed = new Set<string>();
    let settled = false;

    const cleanup = () => window.removeEventListener('keydown', onKeyDown);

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
          note: `${count}/${TARGET_KEY_SEQUENCE.length} keys verified live`,
        });
      }
      resolve();
    };

    const emit = () => {
      const nextTarget =
        TARGET_KEY_SEQUENCE.find((k) => !pressed.has(k.code))?.code ??
        TARGET_KEY_SEQUENCE[0].code;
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
      if (TARGET_KEY_SEQUENCE.every((k) => pressed.has(k.code))) {
        emit();
        setTimeout(() => finish(false), 320);
        return;
      }
      emit();
    };

    window.addEventListener('keydown', onKeyDown);
    emit();
  });
}

async function runTrackpad(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'trackpad',
    'Test Trackpad & Mouse',
    'Move across the pad, then try left click, right click, double click, and scroll.',
  );

  await new Promise<void>((resolve) => {
    let state: TrackpadState = {
      movedPoints: [],
      leftClick: false,
      rightClick: false,
      doubleClick: false,
      scrolled: false,
    };
    let settled = false;

    const finish = (skipped: boolean) => {
      if (settled) return;
      settled = true;
      const actions =
        (state.leftClick ? 1 : 0) +
        (state.rightClick ? 1 : 0) +
        (state.doubleClick ? 1 : 0) +
        (state.scrolled ? 1 : 0);

      if (skipped || actions === 0) {
        cb.onResult({
          id: 'trackpad',
          status: 'fail',
          note: actions === 0 ? 'No click/scroll verified' : `Partial (${actions}/4 actions)`,
        });
      } else {
        cb.onResult({
          id: 'trackpad',
          status: actions >= 3 ? 'pass' : 'fail',
          note: `${actions}/4 trackpad actions verified`,
        });
      }
      resolve();
    };

    const emit = () => {
      cb.onPhase({
        kind: 'trackpad',
        state: { ...state, movedPoints: [...state.movedPoints] },
        onUpdate: (patch, movePt) => {
          state = {
            ...state,
            ...patch,
            movedPoints: movePt
              ? [...state.movedPoints.slice(-38), movePt]
              : state.movedPoints,
          };
          emit();
          if (
            state.leftClick &&
            state.rightClick &&
            state.doubleClick &&
            state.scrolled
          ) {
            setTimeout(() => finish(false), 380);
          }
        },
        onFinish: finish,
      });
    };

    emit();
  });
}

async function runStorage(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'storage',
    'Benchmarking Storage Speed',
    'Writing and reading a 2 MB binary block inside IndexedDB to detect sluggish storage.',
  );

  cb.onPhase({ kind: 'storage', stage: 'write', writeMs: null, readMs: null, mbps: null });
  await sleep(250);

  const SIZE_BYTES = 2 * 1024 * 1024;
  const payload = new Uint8Array(SIZE_BYTES);
  for (let i = 0; i < payload.length; i += 64) payload[i] = (i * 31) & 0xff;

  const dbName = 'onetabcheck_io_probe';
  let writeMs = 0;
  let readMs = 0;

  try {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(dbName, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('probe');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    const wStart = performance.now();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('probe', 'readwrite');
      tx.objectStore('probe').put(payload, 'block');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    writeMs = Math.max(1, Math.round(performance.now() - wStart));

    cb.onPhase({ kind: 'storage', stage: 'read', writeMs, readMs: null, mbps: null });
    await sleep(220);

    const rStart = performance.now();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('probe', 'readonly');
      const getReq = tx.objectStore('probe').get('block');
      getReq.onsuccess = () => resolve();
      getReq.onerror = () => reject(getReq.error);
    });
    readMs = Math.max(1, Math.round(performance.now() - rStart));

    db.close();
    indexedDB.deleteDatabase(dbName);

    const avgSec = (writeMs + readMs) / 2000;
    const mbps = Math.max(1, Math.round(2 / avgSec));

    cb.onPhase({ kind: 'storage', stage: 'done', writeMs, readMs, mbps });
    await sleep(650);

    cb.onResult({
      id: 'storage',
      status: writeMs < 1500 && readMs < 1200 ? 'pass' : 'fail',
      note: `${writeMs} ms write\u2003${readMs} ms read (~${mbps} MB/s)`,
    });
  } catch {
    cb.onResult({
      id: 'storage',
      status: 'fail',
      note: 'IndexedDB blocked or private mode',
    });
  }
}

async function runStress(cb: AutoCheckCallbacks): Promise<void> {
  cb.onStart(
    'stress',
    'CPU / GPU Stress & Drain Check',
    'Running an 8-second real-time compute & frame-rate benchmark while watching battery.',
  );

  const batteryStart = await getBatteryLevelSafe();
  const DURATION_MS = 6000;
  const start = performance.now();
  const fpsSamples: number[] = [];
  let lastT = start;
  let totalOps = 0;

  await new Promise<void>((resolve) => {
    const tick = async (now: number) => {
      const dt = now - lastT;
      lastT = now;
      if (dt > 0 && dt < 500) {
        fpsSamples.push(1000 / dt);
      }

      // Moderate real CPU math burst (stays responsive, catches severe throttling)
      let x = 0.12345;
      for (let i = 0; i < 45000; i++) {
        x = Math.sin(x + i * 0.0001) * Math.cos(x - 0.001) + 0.5;
      }
      totalOps += 45000 + (x > 999 ? 1 : 0);

      const elapsed = now - start;
      const progressPct = Math.min(100, Math.round((elapsed / DURATION_MS) * 100));
      const curFps = dt > 0 ? Math.min(240, Math.round(1000 / dt)) : 60;
      const avgFps = fpsSamples.length
        ? Math.round(fpsSamples.reduce((a, b) => a + b, 0) / fpsSamples.length)
        : curFps;
      const minFps = fpsSamples.length ? Math.round(Math.min(...fpsSamples)) : curFps;
      const opsPerSec = Math.round(totalOps / Math.max(0.1, elapsed / 1000));

      cb.onPhase({
        kind: 'stress',
        progressPct,
        fps: curFps,
        avgFps,
        minFps,
        opsPerSec,
        batteryStart,
        batteryNow: batteryStart,
      });

      if (elapsed < DURATION_MS) {
        requestAnimationFrame((t) => {
          void tick(t);
        });
      } else {
        resolve();
      }
    };

    requestAnimationFrame((t) => {
      void tick(t);
    });
  });

  const batteryEnd = await getBatteryLevelSafe();
  const avgFps = fpsSamples.length
    ? Math.round(fpsSamples.reduce((a, b) => a + b, 0) / fpsSamples.length)
    : 0;
  const minFps = fpsSamples.length ? Math.round(Math.min(...fpsSamples)) : 0;
  const drain =
    batteryStart !== null && batteryEnd !== null ? batteryStart - batteryEnd : null;
  const drainText = drain !== null && drain > 0 ? `\u2003-${drain}% drain` : '';

  cb.onPhase({
    kind: 'stress',
    progressPct: 100,
    fps: avgFps,
    avgFps,
    minFps,
    opsPerSec: Math.round(totalOps / (DURATION_MS / 1000)),
    batteryStart,
    batteryNow: batteryEnd,
  });
  await sleep(450);

  cb.onResult({
    id: 'stress',
    status: avgFps >= 25 ? 'pass' : 'fail',
    note: `${avgFps} avg FPS (min ${minFps})${drainText}`,
  });
}

async function runBattery(cb: AutoCheckCallbacks): Promise<DeviceStats> {
  cb.onStart(
    'battery',
    'Reading Hardware & Battery Stats',
    'Detecting OS, browser, CPU threads, memory, WebGL GPU, display gamut, and battery.',
  );
  cb.onPhase({ kind: 'battery', stats: null });
  await sleep(320);
  const stats = await gatherDeviceStats();
  cb.onStats(stats);
  cb.onPhase({ kind: 'battery', stats });
  await sleep(950);

  const lowBatteryNote =
    stats.batteryLevel !== null && stats.batteryLevel <= 15 && !stats.charging
      ? '\u2003Low charge'
      : '';

  cb.onResult({
    id: 'battery',
    status: 'pass',
    note:
      stats.batteryLevel !== null
        ? `${stats.batteryLevel}%${stats.charging ? '\u2003Charging' : lowBatteryNote}\u2003${stats.cpuThreads}`
        : `${stats.cpuThreads}\u2003${stats.ram}`,
  });
  return stats;
}

async function requestPermissionsUpfront(): Promise<void> {
  if (!navigator.mediaDevices?.getUserMedia) return;
  try {
    // Request both camera and microphone together once right on Run Check click
    // so the user isn't interrupted by separate popups mid-diagnostic.
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: true,
    });
    stream.getTracks().forEach((t) => t.stop());
  } catch {
    // If either is denied or unavailable, individual tests handle it honestly.
  }
}

export async function runFullAutoCheck(
  callbacks: AutoCheckCallbacks,
): Promise<DeviceStats> {
  await requestPermissionsUpfront();
  await runNetwork(callbacks);
  await runScreen(callbacks);
  await runSpeakersAndMic(callbacks);
  await runCamera(callbacks);
  await runKeyboard(callbacks);
  await runTrackpad(callbacks);
  await runStorage(callbacks);
  await runStress(callbacks);
  const stats = await runBattery(callbacks);
  callbacks.onPhase({ kind: 'idle' });
  return stats;
}
