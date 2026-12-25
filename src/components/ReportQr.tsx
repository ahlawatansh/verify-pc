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
      margin: 1,
      width: 320,
      color: {
        dark: '#ffffff',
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
        className="shrink-0 rounded-xl bg-white/5 animate-pulse"
      />
    );
  }

  return (
    <div
      className="shrink-0 select-none"
      title="Scan with your phone camera to open this read-only stored report"
    >
      <img
        src={pngUrl}
        width={size}
        height={size}
        alt="QR code for stored VerifyPC report"
        className="block pointer-events-none"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
}
