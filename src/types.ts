export type CheckId =
  | 'network'
  | 'screen'
  | 'speaker'
  | 'mic'
  | 'camera'
  | 'keyboard'
  | 'trackpad'
  | 'storage'
  | 'stress'
  | 'battery';

export type CheckStatus = 'pending' | 'pass' | 'fail';

export interface CheckMeta {
  id: CheckId;
  title: string;
  shortTitle: string;
  description: string;
}

export interface CheckState {
  status: CheckStatus;
  note?: string;
}

export type ResultsMap = Record<CheckId, CheckState>;

export const CHECK_LIST: CheckMeta[] = [
  {
    id: 'network',
    title: 'Network & Latency',
    shortTitle: 'Network',
    description: 'Real round-trip ping probes and jitter stability.',
  },
  {
    id: 'screen',
    title: 'Display, Refresh & Pixels',
    shortTitle: 'Display',
    description: 'True Hz refresh rate, color depth, HDR & pixel sweep.',
  },
  {
    id: 'speaker',
    title: 'Speakers & Sweep',
    shortTitle: 'Speakers',
    description: 'Left, right, stereo & 60 Hz → 4 kHz distortion sweep.',
  },
  {
    id: 'mic',
    title: 'Microphone',
    shortTitle: 'Mic',
    description: 'Live FFT acoustic loopback & peak signal check.',
  },
  {
    id: 'camera',
    title: 'Camera Sensor',
    shortTitle: 'Camera',
    description: 'Live frame verification, resolution & blocked-lens check.',
  },
  {
    id: 'keyboard',
    title: 'Keyboard',
    shortTitle: 'Keyboard',
    description: 'Real press verification across all 27 primary keys.',
  },
  {
    id: 'trackpad',
    title: 'Trackpad & Mouse',
    shortTitle: 'Trackpad',
    description: 'Live cursor trail, left/right click, double-click & scroll.',
  },
  {
    id: 'storage',
    title: 'Storage Speed',
    shortTitle: 'Storage',
    description: 'In-browser IndexedDB write & read latency benchmark.',
  },
  {
    id: 'stress',
    title: 'CPU / GPU Stress',
    shortTitle: 'Stress',
    description: '8-second WebGL/compute load test with FPS & drain check.',
  },
  {
    id: 'battery',
    title: 'Battery & Hardware',
    shortTitle: 'Battery',
    description: 'OS, browser, CPU threads, RAM, GPU & battery status.',
  },
];

export const DEFAULT_RESULTS: ResultsMap = {
  network: { status: 'pending' },
  screen: { status: 'pending' },
  speaker: { status: 'pending' },
  mic: { status: 'pending' },
  camera: { status: 'pending' },
  keyboard: { status: 'pending' },
  trackpad: { status: 'pending' },
  storage: { status: 'pending' },
  stress: { status: 'pending' },
  battery: { status: 'pending' },
};
