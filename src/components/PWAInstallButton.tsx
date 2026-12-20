import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
          Installed as a standalone app on this device.
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleClick}
          className="px-3 py-2 rounded-lg border border-zinc-300 bg-white text-zinc-900 text-xs font-semibold hover:bg-zinc-50 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-amber-700" />
          <span>Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full py-2.5 px-4 rounded-lg bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>{isInstallable ? 'Install POS App Now' : 'How to Install POS App'}</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4 no-print backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-zinc-900">
                  {isIOS
                    ? 'Install on iPhone / iPad'
                    : 'Install Roastery Counter POS'}
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Run it in its own window with offline access on your cashier device.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100"
                aria-label="Close install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-zinc-700 space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  Open this app in <strong>Safari</strong> (not inside a preview frame).
                </li>
                <li>
                  Tap the <strong>Share</strong> button in the Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </li>
              </ol>
            ) : (
              <div className="space-y-3 text-xs text-zinc-700 leading-relaxed">
                <div className="rounded-lg border border-zinc-200 bg-[#FAF8F5] p-3 space-y-1">
                  <div className="font-semibold text-zinc-900">
                    Windows / Mac (Chrome or Edge)
                  </div>
                  <div>
                    Open the app in its own browser tab, then click the{' '}
                    <strong>Install</strong> icon on the right side of the address bar (or open the browser menu and select <strong>Install Roastery Counter POS</strong>).
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-200 bg-[#FAF8F5] p-3 space-y-1">
                  <div className="font-semibold text-zinc-900">
                    Android Tablet / Phone
                  </div>
                  <div>
                    Open the browser menu and tap <strong>Install app</strong> or{' '}
                    <strong>Add to Home screen</strong>.
                  </div>
                </div>
                <div className="rounded-lg border border-zinc-200 bg-[#FAF8F5] p-3 space-y-1">
                  <div className="font-semibold text-zinc-900">
                    iPhone / iPad (Safari)
                  </div>
                  <div>
                    Tap <strong>Share</strong> in Safari, then select{' '}
                    <strong>Add to Home Screen</strong>.
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 px-4 rounded-lg bg-zinc-900 text-white text-xs font-semibold hover:bg-zinc-800 transition-colors"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
