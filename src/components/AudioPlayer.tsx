import { useEffect, useRef, useState } from "react";
import { Gauge, Headphones } from "lucide-react";

const SPEEDS = [1, 1.25, 1.5, 2] as const;

export function AudioPlayer({ url, title }: { url: string; title: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed, url]);

  return (
    <div className="space-y-3 border-t bg-secondary/30 p-3.5 dark:bg-zinc-900 sm:p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground dark:text-white">
          <Headphones className="size-4 shrink-0 text-primary" />
          <span className="break-words">Lecture audio — {title}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Vitesse de lecture audio">
          <Gauge className="mr-0.5 size-3.5 text-muted-foreground dark:text-zinc-300" aria-hidden="true" />
          {SPEEDS.map((rate) => {
            const active = speed === rate;
            return (
              <button
                key={rate}
                type="button"
                onClick={() => setSpeed(rate)}
                aria-pressed={active}
                className={`min-h-8 rounded-md border px-2.5 py-1 text-xs font-medium transition sm:min-h-0 sm:px-2 sm:py-0.5 ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-secondary dark:bg-zinc-950 dark:text-zinc-100"
                }`}
              >
                ×{rate}
              </button>
            );
          })}
        </div>
      </div>
      <audio
        ref={audioRef}
        controls
        preload="metadata"
        src={url}
        aria-label={`Audio : ${title}`}
        onLoadedMetadata={(e) => {
          e.currentTarget.playbackRate = speed;
        }}
        onPlay={(e) => {
          e.currentTarget.playbackRate = speed;
        }}
        className="w-full"
      />
    </div>
  );
}
