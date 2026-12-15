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
    <div className="space-y-3 border-t bg-secondary/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Headphones className="size-4 text-primary" />
          <span>Lecture audio — {title}</span>
        </div>
        <div className="flex items-center gap-1" role="group" aria-label="Vitesse de lecture audio">
          <Gauge className="mr-1 size-3.5 text-muted-foreground" aria-hidden="true" />
          {SPEEDS.map((rate) => {
            const active = speed === rate;
            return (
              <button
                key={rate}
                type="button"
                onClick={() => setSpeed(rate)}
                aria-pressed={active}
                className={`rounded-md border px-2 py-0.5 text-xs font-medium transition ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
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
