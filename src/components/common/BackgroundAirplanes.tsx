import React from 'react';

const AirplaneSilhouette: React.FC<{ className?: string }> = ({ className = 'w-36 h-24' }) => (
  <svg
    viewBox="0 0 220 96"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    {/* Soft contrail streaks */}
    <path
      d="M4 54H84"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeOpacity="0.35"
      strokeDasharray="6 6"
    />
    <path
      d="M18 44H74"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeOpacity="0.22"
    />
    {/* Commercial jet silhouette facing right */}
    <path
      d="M206 49.5C206 52.8 197.5 56 184 56H145L114 86H98L113 56H79L63 70H53L61 53.5L54 49L61 44.5L53 28H63L79 42H113L98 12H114L145 42H184C197.5 42 206 46.2 206 49.5Z"
      fill="currentColor"
    />
    {/* Cabin accent stripe */}
    <path
      d="M150 47.5H192"
      stroke="#FFFFFF"
      strokeOpacity="0.45"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

export const BackgroundAirplanes: React.FC = () => {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Subtle sky glow */}
      <div className="absolute -top-32 right-[10%] h-96 w-96 rounded-full bg-[#0066FF]/[0.04] blur-3xl" />
      <div className="absolute bottom-[-8%] left-[5%] h-80 w-80 rounded-full bg-[#FF6B00]/[0.04] blur-3xl" />

      {/* Airplane 1 - Upper sky, medium size */}
      <div className="absolute top-[12%] left-0 animate-airplane-1 text-[#0066FF] opacity-[0.10]">
        <AirplaneSilhouette className="w-36 h-16 sm:w-44 sm:h-20" />
      </div>

      {/* Airplane 2 - Mid sky, medium-large */}
      <div className="absolute top-[42%] left-0 animate-airplane-2 text-[#0B234A] opacity-[0.08]">
        <AirplaneSilhouette className="w-40 h-18 sm:w-52 sm:h-24" />
      </div>

      {/* Airplane 3 - Mid-lower sky gliding right-to-left */}
      <div className="absolute top-[64%] left-0 animate-airplane-3 text-[#0066FF] opacity-[0.09]">
        <AirplaneSilhouette className="w-32 h-14 sm:w-44 sm:h-20" />
      </div>

      {/* Airplane 4 - Lower sky, warm subtle orange tint */}
      <div className="absolute top-[82%] left-0 animate-airplane-4 text-[#FF6B00] opacity-[0.08]">
        <AirplaneSilhouette className="w-36 h-16 sm:w-48 sm:h-20" />
      </div>
    </div>
  );
};
