import React, { useState } from 'react';

interface LogoProps {
  size?: number | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
  theme?: 'light' | 'dark';
}

/**
 * Official Saarthi Brand Logo
 * Displays the authentic brand logo (/assets/aistudio/image_dcdf1efd.png)
 * featuring the person, curved road emblem, location pin, and vibrant Saarthi typography.
 */
const Logo: React.FC<LogoProps> = ({ 
  size = 64, 
  showText = false, 
  className = "",
  theme = 'light'
}) => {
  const [imageError, setImageError] = useState(false);

  let dim = 64;
  if (typeof size === 'number') {
    dim = size;
  } else {
    const sizeMap = { xs: 26, sm: 34, md: 46, lg: 64, xl: 88 };
    dim = sizeMap[size] || 64;
  }

  const isDark = theme === 'dark';

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      {/* 1:1 Aspect-Ratio Protected Container */}
      <div 
        style={{ width: `${dim}px`, height: `${dim}px` }} 
        className="aspect-square flex-shrink-0 relative flex items-center justify-center bg-transparent transition-transform hover:scale-105"
      >
        {!imageError ? (
          <img 
            src="/assets/aistudio/image_dcdf1efd.png" 
            alt="Saarthi Official Logo" 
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
            {/* Outer Orbit Track */}
            <circle cx="50" cy="50" r="44" stroke={isDark ? '#334155' : '#E2E8F0'} strokeWidth="3.5" strokeDasharray="4 4" />
            <path d="M 50 6 A 44 44 0 0 1 94 50" stroke="#F97316" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M 50 94 A 44 44 0 0 1 6 50" stroke="#0B2447" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="50" cy="6" r="4.5" fill="#F97316" />
            <circle cx="94" cy="50" r="4" fill="#F97316" />
            <circle cx="6" cy="50" r="4" fill="#0B2447" />
            <path d="M 33 28 C 45 20, 68 32, 54 48 C 40 62, 58 74, 67 72" stroke="#0B2447" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M 33 28 C 45 20, 68 32, 54 48 C 40 62, 58 74, 67 72" stroke="#FFFFFF" strokeWidth="2.5" strokeDasharray="5 4" strokeLinecap="round" />
            <g transform="translate(62, 22) scale(0.9)">
              <circle cx="9" cy="9" r="8" fill="#F97316" />
              <path d="M 9 17 C 9 17, 4 11, 4 7.5 C 4 4.5, 6.2 2, 9 2 C 11.8 2, 14 4.5, 14 7.5 C 14 11, 9 17, 9 17 Z" fill="#F97316" />
              <circle cx="9" cy="7.5" r="3" fill="#FFFFFF" />
            </g>
          </svg>
        )}
      </div>

      {showText && (
        <div className="mt-2 text-center">
          <div className="flex items-center justify-center gap-1.5 leading-none">
            <h1 className={`text-2xl font-black tracking-tight ${isDark ? 'text-white' : 'text-[#0B2447]'}`}>
              Saar<span className="text-[#F97316]">thi</span>
            </h1>
            <span className="w-2 h-2 rounded-full bg-[#F97316] inline-block animate-pulse" />
            <span className="text-[10px] font-black uppercase text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-300">
              0% Cut
            </span>
          </div>
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mt-1">
            Connecting Verified Artisans Directly to People
          </p>
        </div>
      )}
    </div>
  );
};

export default Logo;
