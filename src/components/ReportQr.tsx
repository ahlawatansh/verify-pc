import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface ReportQrProps {
  value: string;
  size?: number;
}

export function ReportQr({ value, size = 94 }: ReportQrProps) {
  const [pngUrl, setPngUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      errorCorrectionLevel: 'M',
      margin: 0,
      width: 360,
      color: {
        dark: '#60a5fa',
        light: '#00000000',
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
        className="shrink-0 rounded-lg bg-blue-500/10 animate-pulse"
      />
    );
  }

  return (
    <div
      className="shrink-0 select-none bg-transparent"
      title="Scan with your phone camera to open this read-only stored report"
    >
      <img
        src={pngUrl}
        width={size}
        height={size}
        alt="QR code for stored VerifyPC report"
        className="block pointer-events-none drop-shadow-[0_0_8px_rgba(96,165,250,0.6)]"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
}
