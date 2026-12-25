import React, { useEffect, useState } from 'react';
import { Lock, Delete } from 'lucide-react';

interface PinLockScreenProps {
  cafeName: string;
  correctPin: string;
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  cafeName,
  correctPin,
  onUnlock,
}) => {
  const [entered, setEntered] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const normalizedCorrect =
    /^\d{4}$/.test(correctPin) ? correctPin : '1234';

  const handleDigit = (digit: string) => {
    setErrorMsg(null);
    setEntered((prev) => {
      if (prev.length >= 4) return prev;
      const next = prev + digit;
      if (next.length === 4) {
        if (next === normalizedCorrect) {
          window.setTimeout(() => onUnlock(), 80);
        } else {
          window.setTimeout(() => {
            setErrorMsg('Incorrect PIN. Please try again.');
            setEntered('');
          }, 120);
        }
      }
      return next;
    });
  };

  const handleBackspace = () => {
    setErrorMsg(null);
    setEntered((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setErrorMsg(null);
    setEntered('');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAF8F5] px-4 py-10 text-zinc-900">
      <div className="w-full max-w-xs rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-amber-700 text-white flex items-center justify-center mx-auto">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-zinc-900">
            {cafeName || 'Cafe Counter POS'}
          </h1>
          <p className="text-xs text-zinc-500">
            Enter 4-digit PIN to unlock register
          </p>
        </div>

        {/* PIN Dots */}
        <div className="space-y-2">
          <div
            className="flex items-center justify-center gap-3.5 py-2"
            aria-label={`Entered ${entered.length} of 4 digits`}
          >
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < entered.length;
              return (
                <div
                  key={idx}
                  className={`w-3.5 h-3.5 rounded-full border-2 transition-all ${
                    errorMsg
                      ? 'border-red-500 bg-red-500'
                      : filled
                      ? 'border-amber-700 bg-amber-700 scale-110'
                      : 'border-zinc-300 bg-white'
                  }`}
                />
              );
            })}
          </div>
          {errorMsg ? (
            <p className="text-center text-xs font-semibold text-red-600">
              {errorMsg}
            </p>
          ) : normalizedCorrect === '1234' ? (
            <p className="text-center text-[11px] text-zinc-400">
              Default PIN: 1234 (change or turn off in Options)
            </p>
          ) : (
            <div className="h-4" />
          )}
        </div>

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {keys.map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-14 rounded-xl border border-zinc-200 bg-[#FAF8F5] hover:bg-amber-50 hover:border-amber-700 text-lg font-mono font-bold text-zinc-900 transition-colors active:scale-95"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="h-14 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 text-xs font-semibold text-zinc-600 transition-colors"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-14 rounded-xl border border-zinc-200 bg-[#FAF8F5] hover:bg-amber-50 hover:border-amber-700 text-lg font-mono font-bold text-zinc-900 transition-colors active:scale-95"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Delete last digit"
            className="h-14 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 flex items-center justify-center transition-colors"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );
};
