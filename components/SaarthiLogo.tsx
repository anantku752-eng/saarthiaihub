import React, { useState } from 'react';

export interface SaarthiLogoProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  showWordmark?: boolean;
  theme?: 'light' | 'dark' | 'auto';
}

/**
 * Saarthi Official Brand Logo Component
 * Seamlessly displays the authentic brand logo image (/assets/aistudio/image_dcdf1efd.png)
 * featuring the road emblem, pin, and Saarthi brand typography.
 */
export const SaarthiLogo: React.FC<SaarthiLogoProps> = ({
  className = '',
  size = 'md',
  showTagline = false,
  showWordmark = false,
  theme = 'light'
}) => {
  const [imageError, setImageError] = useState(false);

  const sizeConfig = {
    xs: { dim: 28, text: 'text-sm', badge: 'text-[8px]' },
    sm: { dim: 36, text: 'text-base', badge: 'text-[9px]' },
    md: { dim: 46, text: 'text-lg', badge: 'text-[9px]' },
    lg: { dim: 60, text: 'text-2xl', badge: 'text-[10px]' },
    xl: { dim: 84, text: 'text-3xl', badge: 'text-xs' }
  };

  const current = sizeConfig[size] || sizeConfig.md;
  const isDark = theme === 'dark';

  return (
    <div className={`inline-flex items-center gap-2 select-none ${className}`}>
      {/* Aspect-Locked Vector Brand Emblem / Official Image */}
      <div 
        style={{ width: `${current.dim}px`, height: `${current.dim}px` }} 
        className="aspect-square flex-shrink-0 relative flex items-center justify-center bg-transparent transition-transform hover:scale-105"
      >
        {!imageError ? (
          <img 
            src="/assets/aistudio/image_dcdf1efd.png" 
            alt="Saarthi Logo" 
            onError={() => setImageError(true)}
            className="w-full h-full object-contain rounded-xl"
            loading="eager"
          />
        ) : (
          <svg
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full h-full object-contain"
          >
            <circle cx="50" cy="50" r="44" stroke={isDark ? '#334155' : '#E2E8F0'} strokeWidth="3.5" strokeDasharray="4 4" />
            <path d="M 50 6 A 44 44 0 0 1 94 50" stroke="#F97316" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M 50 94 A 44 44 0 0 1 6 50" stroke="#0B2447" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="50" cy="6" r="4.5" fill="#F97316" />
            <circle cx="94" cy="50" r="4" fill="#F97316" />
            <circle cx="6" cy="50" r="4" fill="#0B2447" />
            <path d="M 33 28 C 45 20, 68 32, 54 48 C 40 62, 58 74, 67 72" stroke="#0B2447" strokeWidth="14" strokeLinecap="round" />
            <path d="M 33 28 C 45 20, 68 32, 54 48 C 40 62, 58 74, 67 72" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="5 4" strokeLinecap="round" />
            <g transform="translate(62, 22) scale(0.9)">
              <circle cx="9" cy="9" r="8" fill="#F97316" />
              <path d="M 9 17 C 9 17, 4 11, 4 7.5 C 4 4.5, 6.2 2, 9 2 C 11.8 2, 14 4.5, 14 7.5 C 14 11, 9 17, 9 17 Z" fill="#F97316" />
              <circle cx="9" cy="7.5" r="3" fill="#FFFFFF" />
            </g>
          </svg>
        )}
      </div>

      {/* Brand Wordmark with Matching Color, Font & Hierarchy */}
      {showWordmark && (
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5 leading-none">
            <span className={`font-black tracking-tight ${isDark ? 'text-white' : 'text-[#0B2447]'} ${current.text}`}>
              Saar<span className="text-[#F97316]">thi</span>
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] inline-block animate-pulse" />
            <span className="text-[9px] font-black uppercase text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              0% Cut
            </span>
          </div>
          {showTagline && (
            <span className="text-[10px] text-slate-500 font-semibold tracking-normal mt-1">
              Connecting Verified Artisans Directly
            </span>
          )}
        </div>
      )}

      {!showWordmark && showTagline && (
        <span className="text-[9px] font-black tracking-wider uppercase text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 shadow-2xs">
          0% Commission Pro
        </span>
      )}
    </div>
  );
};

export default SaarthiLogo;
