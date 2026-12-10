import React, { useState } from 'react';

interface RaonLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  onDark?: boolean;
  className?: string;
}

const HEIGHT_CLASS: Record<NonNullable<RaonLogoProps['size']>, string> = {
  xs: 'h-7',
  sm: 'h-8 sm:h-9',
  md: 'h-10 sm:h-11',
  lg: 'h-14 sm:h-16',
};

export const RaonLogo: React.FC<RaonLogoProps> = ({
  size = 'sm',
  onDark = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return (
      <span
        className={`inline-flex items-baseline font-black tracking-tight select-none ${
          size === 'lg' ? 'text-3xl' : size === 'md' ? 'text-2xl' : 'text-xl'
        } ${className}`}
      >
        <span className="text-[#FF6B00]">Ra</span>
        <span className={onDark ? 'text-[#38BDF8]' : 'text-[#0066FF]'}>on</span>
      </span>
    );
  }

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 ${
        onDark
          ? 'rounded-2xl bg-white px-3 py-1.5 shadow-sm ring-1 ring-white/20'
          : ''
      } ${className}`}
    >
      <img
        src="/assets/aistudio/image_056ad7c2.png"
        alt="Raon System"
        onError={() => setImgFailed(true)}
        className={`${HEIGHT_CLASS[size]} w-auto object-contain select-none`}
      />
    </div>
  );
};
