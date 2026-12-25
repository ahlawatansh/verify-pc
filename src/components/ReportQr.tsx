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
      errorCorrectionLevel: 'L',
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
    <a
      href={value}
      target="_blank"
      rel="noreferrer"
      className="shrink-0 rounded-xl bg-white p-1.5 ring-2 ring-blue-500/35 shadow-[0_6px_22px_-8px_rgba(59,130,246,0.55)] hover:ring-blue-400 transition block"
      title="Scan with any phone camera (or click) to open this report"
    >
      <img
        src={pngUrl}
        width={size}
        height={size}
        alt="Scannable QR code for OneTabCheck report"
        className="block rounded-md"
        style={{ imageRendering: 'pixelated' }}
      />
    </a>
  );
}
