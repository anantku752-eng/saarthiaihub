import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface SvgUpiQrCodeProps {
  upiUri: string;
  size?: number;
  className?: string;
}

const SvgUpiQrCode: React.FC<SvgUpiQrCodeProps> = ({
  upiUri,
  size = 180,
  className = ''
}) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toString(upiUri, {
      type: 'svg',
      errorCorrectionLevel: 'H',
      margin: 2,
      color: {
        dark: '#0F172A',
        light: '#FFFFFF'
      }
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup('');
      });

    return () => {
      active = false;
    };
  }, [upiUri]);

  return (
    <div
      className={`relative inline-flex items-center justify-center bg-white rounded-2xl overflow-hidden shadow-xs select-none border border-slate-200 ${className}`}
      style={{ width: size, height: size }}
      aria-label="Dynamic UPI Payment QR Code"
    >
      {svgMarkup ? (
        <div
          className="w-full h-full p-1.5 [&>svg]:w-full [&>svg]:h-full"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[11px] font-bold text-slate-400">
          Generating QR...
        </div>
      )}

      {/* Central UPI ₹ Emblem Badge */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div className="bg-white p-1 rounded-md shadow-md border border-slate-200 flex items-center justify-center">
          <div className="w-5 h-5 bg-gradient-to-tr from-emerald-600 to-teal-500 rounded flex items-center justify-center text-white text-[10px] font-black tracking-tighter">
            ₹
          </div>
        </div>
      </div>
    </div>
  );
};

export default SvgUpiQrCode;
