import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

interface QrCodeBoxProps {
  value: string;
  size?: number;
  downloadFileName?: string;
  caption?: string;
}

export function QrCodeBox({
  value,
  size = 180,
  downloadFileName,
  caption,
}: QrCodeBoxProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (!value) {
      setDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500"
      >
        QR indisponível
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-2.5">
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-slate-700">
        <img
          src={dataUrl}
          alt={caption || 'QR Code'}
          width={size}
          height={size}
          className="block rounded-lg"
        />
      </div>
      {caption && <p className="text-center text-xs text-slate-500 dark:text-slate-400">{caption}</p>}
      {downloadFileName && (
        <a
          href={dataUrl}
          download={downloadFileName}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600"
        >
          <Download className="h-3.5 w-3.5" />
          Baixar QR Code (PNG)
        </a>
      )}
    </div>
  );
}
