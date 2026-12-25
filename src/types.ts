export type CheckId =
  | 'mic'
  | 'camera'
  | 'speaker'
  | 'screen'
  | 'keyboard'
  | 'network'
  | 'battery';

export type CheckStatus = 'pending' | 'pass' | 'fail';

export type CheckMode = 'interview' | 'laptop';

export interface CheckMeta {
  id: CheckId;
  title: string;
  shortTitle: string;
  description: string;
  modes: CheckMode[];
}

export interface CheckState {
  status: CheckStatus;
  note?: string;
}

export type ResultsMap = Record<CheckId, CheckState>;

export interface ManualInspectionItem {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
}

export const CHECK_LIST: CheckMeta[] = [
  {
    id: 'mic',
    title: 'Microphone',
    shortTitle: 'Mic',
    description: 'Live level meter, peak warning & 3-second playback check.',
    modes: ['interview', 'laptop'],
  },
  {
    id: 'camera',
    title: 'Camera',
    shortTitle: 'Camera',
    description: 'Live preview, resolution, FPS, mirror & lighting check.',
    modes: ['interview', 'laptop'],
  },
  {
    id: 'speaker',
    title: 'Speakers / Headphones',
    shortTitle: 'Audio',
    description: 'Left, right, stereo & bass sweep tones via Web Audio.',
    modes: ['interview', 'laptop'],
  },
  {
    id: 'network',
    title: 'Network & Latency',
    shortTitle: 'Network',
    description: 'Connection type, ping, jitter & quick stability probe.',
    modes: ['interview', 'laptop'],
  },
  {
    id: 'screen',
    title: 'Screen & Dead Pixels',
    shortTitle: 'Screen',
    description: 'Fullscreen solid color & uniformity cycler to spot defects.',
    modes: ['laptop'],
  },
  {
    id: 'keyboard',
    title: 'Keyboard Keys',
    shortTitle: 'Keyboard',
    description: 'Visual key matrix that lights up every key to find dead switches.',
    modes: ['laptop'],
  },
  {
    id: 'battery',
    title: 'Battery & Device Info',
    shortTitle: 'Battery',
    description: 'Auto-detected battery, CPU, memory, GPU, display & OS specs.',
    modes: ['laptop'],
  },
];

export const DEFAULT_RESULTS: ResultsMap = {
  mic: { status: 'pending' },
  camera: { status: 'pending' },
  speaker: { status: 'pending' },
  network: { status: 'pending' },
  screen: { status: 'pending' },
  keyboard: { status: 'pending' },
  battery: { status: 'pending' },
};

export const INITIAL_MANUAL_CHECKS: ManualInspectionItem[] = [
  {
    id: 'hinge',
    label: 'Hinge & Lid Alignment',
    hint: 'Opens smoothly with one hand/no creaking, holds angle without wobbling.',
    checked: false,
  },
  {
    id: 'ports',
    label: 'USB, HDMI, Charging & Audio Ports',
    hint: 'Test every port with a cable or flash drive; check for loose wobble.',
    checked: false,
  },
  {
    id: 'chassis',
    label: 'Body, Trackpad & Screws',
    hint: 'No dents near corners, stripped screws, or bulging near the battery.',
    checked: false,
  },
  {
    id: 'thermals',
    label: 'Fan Noise & Heat',
    hint: 'No grinding/clicking fans after 2–3 minutes of normal use.',
    checked: false,
  },
  {
    id: 'locks',
    label: 'BIOS / iCloud / MDM Lock Free',
    hint: 'Confirm no corporate MDM profile, Activation Lock, or BIOS password.',
    checked: false,
  },
];
