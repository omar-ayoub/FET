import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export interface PinPadProps {
  onSubmit: (pin: string) => void;
  disabled?: boolean;
  error?: string | null;
  maxLength?: number;
}

export function PinPad({ onSubmit, disabled = false, error, maxLength = 4 }: PinPadProps) {
  const { t } = useTranslation();
  const [pin, setPin] = useState<string>('');
  const [shaking, setShaking] = useState(false);

  // Clear pin and trigger shake animation on error
  useEffect(() => {
    if (error) {
      setPin('');
      setShaking(true);
      const timer = setTimeout(() => setShaking(false), 500);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const buttons = [
    '1', '2', '3',
    '4', '5', '6',
    '7', '8', '9',
    'clear', '0', 'submit',
  ];

  const handlePress = (value: string) => {
    if (value === 'clear') {
      setPin('');
    } else if (value === 'submit') {
      if (pin.length === maxLength) {
        onSubmit(pin);
      }
    } else if (pin.length < maxLength) {
      setPin(pin + value);
    }
  };

  const getButtonLabel = (value: string): string => {
    if (value === 'clear') return t('auth.clear');
    if (value === 'submit') return t('auth.submit');
    return value;
  };

  return (
    <div className="flex flex-col items-center">
      {/* PIN indicator dots */}
      <div
        className={`flex justify-center gap-3 mb-6 ${shaking ? 'animate-[shake_0.45s_ease-out]' : ''}`}
        aria-live="polite"
        aria-label={`${pin.length} of ${maxLength} digits entered`}
      >
        {Array.from({ length: maxLength }).map((_, index) => {
          const isFilled = index < pin.length;
          return (
            <div
              // Key change on fill/unfill remounts the element → restarts CSS animation
              key={`${index}-${isFilled}`}
              className={`w-4 h-4 rounded-full ${
                isFilled
                  ? 'bg-primary-600 dark:bg-primary-400 animate-[pip-fill_0.22s_ease-out]'
                  : 'bg-gray-300 dark:bg-gray-600'
              }`}
              aria-hidden="true"
            />
          );
        })}
      </div>

      {error && (
        <div className="text-red-500 text-sm mb-4" role="alert">
          {error}
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        {buttons.map((value) => {
          const isSubmit = value === 'submit';
          const isClear = value === 'clear';
          const isDisabled = disabled || (isSubmit && pin.length !== maxLength);
          const isReady = isSubmit && pin.length === maxLength;

          return (
            <button
              key={value}
              onClick={() => handlePress(value)}
              disabled={isDisabled}
              className={`
                min-w-16 min-h-16 ps-4 pe-4 py-3 text-lg font-medium rounded-xl
                transition-ui focus-ring active:scale-90
                ${
                  isReady
                    ? 'bg-primary-600 text-white hover:bg-primary-500 active:bg-primary-700'
                    : isSubmit
                    ? 'bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500 cursor-not-allowed'
                    : isClear
                    ? 'bg-gray-200 dark:bg-gray-700 text-content-primary hover:bg-gray-300 dark:hover:bg-gray-600 active:bg-gray-400'
                    : 'bg-surface-elevated text-content-primary hover:bg-gray-50 dark:hover:bg-gray-700 active:bg-gray-100 dark:active:bg-gray-600'
                }
                ${isDisabled && !isReady ? 'opacity-50' : ''}
                disabled:cursor-not-allowed
              `}
              aria-label={getButtonLabel(value)}
            >
              {getButtonLabel(value)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
