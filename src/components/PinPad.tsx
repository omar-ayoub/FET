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

  useEffect(() => {
    if (error) {
      setPin('');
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

  const renderPinIndicator = () => {
    return (
      <div className="flex justify-center gap-3 mb-6">
        {Array.from({ length: maxLength }).map((_, index) => (
          <div
            key={index}
            className={`w-4 h-4 rounded-full ${
              index < pin.length ? 'bg-[#1e3a5f]' : 'bg-gray-300'
            }`}
            aria-label={index < pin.length ? 'Filled' : 'Empty'}
          />
        ))}
      </div>
    );
  };

  const getButtonLabel = (value: string): string => {
    if (value === 'clear') return t('auth.clear');
    if (value === 'submit') return t('auth.submit');
    return value;
  };

  return (
    <div className="flex flex-col items-center">
      {renderPinIndicator()}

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

          return (
            <button
              key={value}
              onClick={() => handlePress(value)}
              disabled={isDisabled}
              className={`
                min-w-[44px] min-h-[44px] px-4 py-3 text-lg font-medium rounded-lg
                transition-colors
                ${
                  isSubmit
                    ? pin.length === maxLength
                      ? 'bg-[#1e3a5f] text-white hover:bg-[#2d5a8f] active:bg-[#1e3a5f]/80'
                      : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    : isClear
                    ? 'bg-gray-200 text-gray-700 hover:bg-gray-300 active:bg-gray-400'
                    : 'bg-white text-gray-900 hover:bg-gray-50 active:bg-gray-100'
                }
                ${isDisabled ? 'opacity-50' : ''}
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
