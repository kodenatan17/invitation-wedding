'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface LocationQrCodeProps {
  url: string;
  size?: number;
  label?: string;
}

export function LocationQrCode({
  url,
  size = 112,
  label = 'QR Code Lokasi Google Maps',
}: LocationQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#2b1b14',
        light: '#ffffff',
      },
    })
      .then((res) => {
        if (!cancelled) setDataUrl(res);
      })
      .catch(() => {
        if (!cancelled) setDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [url, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="animate-pulse rounded-xl bg-white/80"
        aria-label={label}
      />
    );
  }

  return (
    <div
      className="inline-flex rounded-xl border bg-white p-1.5 shadow-md"
      style={{ borderColor: 'var(--border-ornament)' }}
    >
      <img
        src={dataUrl}
        alt={label}
        width={size}
        height={size}
        className="block rounded-md"
        style={{ width: size, height: size }}
      />
    </div>
  );
}
