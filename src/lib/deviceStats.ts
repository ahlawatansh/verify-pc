export interface DeviceStats {
  os: string;
  browser: string;
  cpuThreads: string;
  ram: string;
  gpu: string;
  screen: string;
  hdr: string;
  timezone: string;
  language: string;
  networkType: string;
  batteryText: string;
  batteryLevel: number | null;
  charging: boolean | null;
}

function detectOS(): string {
  const ua = navigator.userAgent;
  if (/Windows NT 10/i.test(ua)) return 'Windows 10 / 11';
  if (/Mac OS X/i.test(ua)) return 'macOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS / iPadOS';
  if (/CrOS/i.test(ua)) return 'ChromeOS';
  if (/Linux/i.test(ua)) return 'Linux';
  return navigator.platform || 'Unknown OS';
}

function detectBrowser(): string {
  const ua = navigator.userAgent;
  const edge = ua.match(/Edg\/([\d.]+)/);
  if (edge) return `Edge ${edge[1].split('.')[0]}`;
  const chrome = ua.match(/Chrome\/([\d.]+)/);
  if (chrome && !/OPR/i.test(ua)) return `Chrome ${chrome[1].split('.')[0]}`;
  const opera = ua.match(/OPR\/([\d.]+)/);
  if (opera) return `Opera ${opera[1].split('.')[0]}`;
  const firefox = ua.match(/Firefox\/([\d.]+)/);
  if (firefox) return `Firefox ${firefox[1].split('.')[0]}`;
  const safari = ua.match(/Version\/([\d.]+).*Safari/);
  if (safari) return `Safari ${safari[1].split('.')[0]}`;
  return 'Web Browser';
}

function detectGPU(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return 'WebGL unavailable';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      // Clean noisy ANGLE wrapper strings for a crisp readable label
      const cleaned = renderer
        .replace(/^ANGLE\s*\([^,]+,\s*/i, '')
        .replace(/\s*\(0x[0-9a-f]+\).*/i, '')
        .replace(/,\s*OpenGL.*/i, '')
        .replace(/Direct3D.*$/i, '')
        .replace(/\)$/i, '')
        .trim();
      return cleaned || renderer || 'Integrated Graphics';
    }
    return String(gl.getParameter(gl.RENDERER) || 'Graphics Ready');
  } catch {
    return 'Graphics Ready';
  }
}

export async function gatherDeviceStats(): Promise<DeviceStats> {
  const navAny = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { effectiveType?: string; downlink?: number };
    getBattery?: () => Promise<{ level: number; charging: boolean }>;
  };

  let batteryText = 'Not exposed by browser';
  let batteryLevel: number | null = null;
  let charging: boolean | null = null;

  if (navAny.getBattery) {
    try {
      const m = await navAny.getBattery();
      batteryLevel = Math.round(m.level * 100);
      charging = m.charging;
      batteryText = `${batteryLevel}%${charging ? '\u2003Charging' : '\u2003On Battery'}`;
    } catch {
      batteryText = 'AC / Unavailable';
    }
  }

  const hdr = window.matchMedia?.('(dynamic-range: high)').matches
    ? 'HDR Supported'
    : 'Standard Dynamic Range';

  const net = navAny.connection?.effectiveType
    ? `${navAny.connection.effectiveType.toUpperCase()}${
        navAny.connection.downlink ? ` (~${navAny.connection.downlink} Mbps)` : ''
      }`
    : navigator.onLine
      ? 'Online'
      : 'Offline';

  return {
    os: detectOS(),
    browser: detectBrowser(),
    cpuThreads: navigator.hardwareConcurrency
      ? `${navigator.hardwareConcurrency} Threads`
      : 'Standard CPU',
    ram: navAny.deviceMemory ? `${navAny.deviceMemory} GB+` : 'System Managed',
    gpu: detectGPU(),
    screen: `${window.screen.width} × ${window.screen.height} (${(
      window.devicePixelRatio || 1
    ).toFixed(1)}×)`,
    hdr,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local',
    language: navigator.language || 'en',
    networkType: net,
    batteryText,
    batteryLevel,
    charging,
  };
}
