import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface ReportQrProps {
  value: string;
  size?: number;
}

export function ReportQr({ value, size = 76 }: ReportQrProps) {
  const [svgDataUrl, setSvgDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    QRCode.toString(value, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 1,
      color: {
        dark: '#60a5fa',
        light: '#060a16',
      },
    })
      .then((svg) => {
        if (!active) return;
        const styled = svg
          .replace(
            '<path stroke="#60a5fa"',
            '<path stroke="url(#otc-qr-grad)"',
          )
          .replace(
            '</svg>',
            '<defs><linearGradient id="otc-qr-grad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#93c5fd"/><stop offset="55%" stop-color="#3b82f6"/><stop offset="100%" stop-color="#2563eb"/></linearGradient></defs></svg>',
          );
        const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(styled)}`;
        setSvgDataUrl(encoded);
      })
      .catch(() => {
        if (active) setSvgDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [value]);

  if (!svgDataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="shrink-0 rounded-xl bg-[#060a16] animate-pulse"
      />
    );
  }

  return (
    <div
      className="shrink-0 rounded-xl bg-[#060a16] p-1.5 ring-1 ring-blue-400/30 shadow-[0_0_24px_-8px_rgba(59,130,246,0.55)]"
      title="Scan to open & verify this report link"
    >
      <img
        src={svgDataUrl}
        width={size}
        height={size}
        alt="QR code for OneTabCheck report"
        className="block rounded-lg"
      />
    </div>
  );
}
