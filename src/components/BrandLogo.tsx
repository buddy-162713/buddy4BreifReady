import React from 'react';

export interface BrandLogoProps {
  variant?: 'full' | 'icon' | 'transparent' | 'monochrome';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const OFFICIAL_LOGO_URL =
  '/assets/aistudio/WhatsApp_Image_2026-12-13_at_9.44.01_PM_037b058f.jpeg';

export function BrandLogo({
  variant = 'full',
  size = 'md',
  className = '',
}: BrandLogoProps) {
  const isMono = variant === 'monochrome';
  const showWordmark = variant === 'full' || variant === 'transparent' || variant === 'monochrome';

  const iconSizes = {
    sm: 'w-9 h-9',
    md: 'w-12 h-12',
    lg: 'w-20 h-20',
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
  };

  return (
    <span className={`inline-flex items-center gap-3 select-none ${className}`}>
      <span
        className={`${iconSizes[size]} relative shrink-0 rounded-full overflow-hidden bg-white ring-1 ${
          isMono
            ? 'ring-white/40 grayscale contrast-125'
            : 'ring-[#D5A94D]/70 shadow-[0_0_16px_rgba(213,169,77,0.28)]'
        }`}
      >
        <img
          src={OFFICIAL_LOGO_URL}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-cover object-[50%_50%] scale-[1.25]"
        />
      </span>

      {showWordmark && (
        <span
          className={`font-display font-semibold tracking-tight whitespace-nowrap ${textSizes[size]} text-[#F5F5FF]`}
        >
          buddy4<span className={isMono ? 'text-[#A5A9B8]' : 'text-[#D5A94D]'}>Brief</span>Ready
        </span>
      )}
    </span>
  );
}
