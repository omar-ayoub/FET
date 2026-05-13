interface AudioLevelIndicatorProps {
  levels: number[];
}

const MIN_HEIGHT = 6;
const MAX_HEIGHT = 96;

/**
 * Brutalist vertical-bar waveform monitor (Cairo Dusk §"Voice Ops Specifics").
 * Solid ember bars, no smooth curves, no rounded caps.
 */
export function AudioLevelIndicator({ levels }: AudioLevelIndicatorProps) {
  return (
    <div className="flex items-end justify-center gap-1 h-24 px-4" aria-hidden="true">
      {levels.map((level, i) => {
        const height = MIN_HEIGHT + (MAX_HEIGHT - MIN_HEIGHT) * level;
        return (
          <span
            key={i}
            className="w-1.5 rounded-sm bg-ember transition-[height] ease-out"
            style={{ height: `${height}px`, transitionDuration: 'var(--motion-duration-fast)' }}
          />
        );
      })}
    </div>
  );
}
