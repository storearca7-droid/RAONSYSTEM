import React, { useState, useEffect } from 'react';
import { User } from 'lucide-react';

interface TravelerAvatarProps {
  photoUrl?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TravelerAvatarProps['size']>, { box: string; icon: string }> = {
  xs: { box: 'h-7 w-7', icon: 'h-3.5 w-3.5' },
  sm: { box: 'h-9 w-9', icon: 'h-4 w-4' },
  md: { box: 'h-10 w-10', icon: 'h-5 w-5' },
  lg: { box: 'h-14 w-14', icon: 'h-7 w-7' },
  xl: { box: 'h-20 w-20', icon: 'h-10 w-10' },
};

export const TravelerAvatar: React.FC<TravelerAvatarProps> = ({
  photoUrl,
  name,
  size = 'sm',
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [photoUrl]);

  const { box, icon } = SIZE_CLASSES[size];

  if (photoUrl && !hasError) {
    return (
      <img
        src={photoUrl}
        alt={name ? `Foto de ${name}` : 'Foto do viajante'}
        onError={() => setHasError(true)}
        className={`${box} rounded-full object-cover border border-slate-200 bg-slate-100 shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      title={name ? `${name} (sem foto)` : 'Viajante sem foto'}
      aria-label={name ? `${name} sem foto` : 'Viajante sem foto'}
      className={`${box} rounded-full bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center shrink-0 ${className}`}
    >
      <User className={icon} strokeWidth={2} />
    </div>
  );
};
