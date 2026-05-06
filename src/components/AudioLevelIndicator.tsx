interface AudioLevelIndicatorProps {
  levels: number[];
}

const MIN_HEIGHT = 4;
const MAX_HEIGHT = 36;

export function AudioLevelIndicator({ levels }: AudioLevelIndicatorProps) {
  return (
    <div className="flex items-center justify-center gap-1 h-12" aria-hidden="true">
      {levels.map((level, i) => {
        const height = MIN_HEIGHT + (MAX_HEIGHT - MIN_HEIGHT) * level;
        return (
          <div
            key={i}
            className="w-1 rounded-full bg-red-500 dark:bg-red-400 transition-[height] ease-out"
            style={{ height: `${height}px`, transitionDuration: 'var(--motion-duration-fast)' }}
          />
        );
      })}
    </div>
  );
}
