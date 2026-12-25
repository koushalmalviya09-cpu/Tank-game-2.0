import React from 'react';

interface IronjawLogoProps {
  compact?: boolean;
}

export const IronjawLogo: React.FC<IronjawLogoProps> = ({ compact = false }) => {
  return (
    <div className={`flex items-center gap-3 select-none ${compact ? '' : 'gap-4'}`}>
      <svg
        width={compact ? 38 : 54}
        height={compact ? 38 : 54}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_3px_8px_rgba(0,0,0,0.65)]"
        aria-hidden="true"
      >
        <path
          d="M12 6H52L58 14V50L52 58H12L6 50V14L12 6Z"
          fill="#181c1f"
          stroke="#f59e0b"
          strokeWidth="3"
        />
        <rect x="13" y="34" width="38" height="11" rx="3.5" fill="#d9d1c2" />
        <rect x="16" y="36.5" width="32" height="6" rx="2" fill="#272c30" />
        <circle cx="20.5" cy="39.5" r="2.2" fill="#d9d1c2" />
        <circle cx="28" cy="39.5" r="2.2" fill="#d9d1c2" />
        <circle cx="35.5" cy="39.5" r="2.2" fill="#d9d1c2" />
        <circle cx="43" cy="39.5" r="2.2" fill="#d9d1c2" />
        <path d="M16 33L21 25H37L42 33H16Z" fill="#e6dfd1" />
        <rect x="37" y="25.5" width="17" height="4.2" rx="1" fill="#f59e0b" />
        <rect x="51" y="24.2" width="4" height="6.8" rx="0.8" fill="#181c1f" stroke="#f59e0b" strokeWidth="1.2" />
        <path d="M23 25L25 21H34L35 25H23Z" fill="#c7bfae" />
        <rect x="11" y="12" width="10" height="3" fill="#f59e0b" />
      </svg>
      <div className="leading-none">
        <div
          className={`font-display font-black tracking-[0.06em] uppercase text-[#f7f3ea] drop-shadow-[0_3px_10px_rgba(0,0,0,0.85)] ${
            compact ? 'text-2xl' : 'text-5xl sm:text-6xl'
          }`}
        >
          IRON<span className="text-[#f59e0b]">JAW</span>
        </div>
        {!compact && (
          <div className="mt-1 text-[11px] sm:text-xs font-semibold tracking-[0.26em] uppercase text-[#e6dfd1]/85 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
            Desert Armor Combat
          </div>
        )}
      </div>
    </div>
  );
};
