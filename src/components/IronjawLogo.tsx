import React from 'react';

interface IronjawLogoProps {
  compact?: boolean;
}

export const IronjawLogo: React.FC<IronjawLogoProps> = ({ compact = false }) => {
  return (
    <div className={`flex items-center select-none ${compact ? 'gap-2.5' : 'gap-3.5'}`}>
      <div
        className={`relative shrink-0 overflow-hidden rounded-xl border-2 border-[#f59e0b]/70 bg-[#14181a] shadow-[0_4px_16px_rgba(0,0,0,0.75)] ${
          compact ? 'w-10 h-10' : 'w-14 h-14 sm:w-16 sm:h-16'
        }`}
      >
        <img
          src="/icon.svg"
          alt="Tank Rush! emblem"
          className="w-full h-full object-cover"
        />
      </div>
      <div className="leading-none">
        <div
          className={`font-display font-black tracking-[0.05em] uppercase text-[#f7f3ea] drop-shadow-[0_3px_10px_rgba(0,0,0,0.88)] ${
            compact ? 'text-2xl' : 'text-4xl sm:text-6xl'
          }`}
        >
          TANK <span className="text-[#f59e0b]">RUSH!</span>
        </div>
        {!compact && (
          <>
            <div className="mt-1 text-[10px] sm:text-xs font-semibold tracking-[0.24em] uppercase text-[#e6dfd1]/88 drop-shadow-[0_2px_4px_rgba(0,0,0,0.92)]">
              3D Armored Arena Combat
            </div>
            <div className="mt-0.5 text-[10px] sm:text-[11px] font-bold tracking-[0.18em] uppercase text-[#fbbf24] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]">
              Created by K@ushal
            </div>
          </>
        )}
      </div>
    </div>
  );
};
