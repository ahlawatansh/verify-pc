import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface ReportQrProps {
  value: string;
  size?: number;
}

export function ReportQr({ value, size = 96 }: ReportQrProps) {
  const [pngUrl, setPngUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 320,
      color: {
        dark: '#0f2966',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setPngUrl(url);
      })
      .catch(() => {
        if (active) setPngUrl(null);
      });

    return () => {
      active = false;
    };
  }, [value]);

  if (!pngUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="shrink-0 rounded-xl bg-white/10 animate-pulse"
      />
    );
  }

  return (
    <div
      className="shrink-0 rounded-xl bg-white p-1.5 ring-2 ring-blue-500/35 shadow-[0_6px_22px_-8px_rgba(59,130,246,0.55)] select-none"
      title="Scan with your phone camera to open this read-only stored report"
    >
      <img
        src={pngUrl}
        width={size}
        height={size}
        alt="QR code for stored OneTabCheck report"
        className="block rounded-md pointer-events-none"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
}
