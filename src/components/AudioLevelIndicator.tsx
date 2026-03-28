interface AudioLevelIndicatorProps {
  levels: number[];
}

const MIN_HEIGHT = 4;
const MAX_HEIGHT = 36;

export function AudioLevelIndicator({ levels }: AudioLevelIndicatorProps) {
  return (
    <div className="flex items-center justify-center gap-[3px] h-12" aria-hidden="true">
      {levels.map((level, i) => {
        const height = MIN_HEIGHT + (MAX_HEIGHT - MIN_HEIGHT) * level;
        return (
          <div
            key={i}
            className="w-[5px] rounded-full bg-red-500 transition-[height] duration-[60ms] ease-out"
            style={{ height: `${height}px` }}
          />
        );
      })}
    </div>
  );
}
