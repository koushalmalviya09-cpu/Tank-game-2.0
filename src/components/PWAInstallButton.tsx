import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#1c2023] border border-[#f59e0b]/45 text-xs font-bold uppercase tracking-wider text-[#f3f0e8] hover:bg-[#272d31] transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-[#f59e0b]" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#1c2023] border border-[#e7e2d5]/20 text-xs font-semibold uppercase tracking-wider text-[#f3f0e8] hover:bg-[#272d31] transition-colors cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#f59e0b]" />
          Add App
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0e10]/85 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#e7e2d5]/15 bg-[#14181a] p-5 text-[#f3f0e8] shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-extrabold uppercase tracking-wide">Install Tank Rush!</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-2.5 text-sm text-[#c9c3b6] leading-relaxed">
                1. Tap the <strong>Share</strong> button in Safari.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full py-2.5 rounded-lg bg-[#f59e0b] text-sm font-extrabold uppercase tracking-wider text-[#14181a] hover:bg-[#fbbf24] transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
