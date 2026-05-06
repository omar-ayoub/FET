import { useTranslation } from 'react-i18next';

interface AudioPlaybackProps {
  isPlaying: boolean;
  elapsed: number;
  onToggle: () => void;
}

export function AudioPlayback({
  isPlaying,
  elapsed,
  onToggle,
}: AudioPlaybackProps) {
  const { t } = useTranslation();

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return t('recorder.duration_format', {
      minutes: mins.toString().padStart(2, '0'),
      seconds: secs.toString().padStart(2, '0'),
      interpolation: { escapeValue: false },
    });
  };

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={onToggle}
        className="w-12 h-12 flex items-center justify-center rounded-full bg-primary-600 text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors"
        aria-label={isPlaying ? t('recorder.pause') : t('recorder.play')}
      >
        {isPlaying ? (
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
            <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
          </svg>
        ) : (
          <svg className="w-6 h-6 ps-1" fill="currentColor" viewBox="0 0 24 24">
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>
      <span className="text-lg font-medium text-content-primary">
        {formatTime(elapsed)}
      </span>
    </div>
  );
}
