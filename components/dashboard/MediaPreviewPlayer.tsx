"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Maximize, Minimize, Music2, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "./MediaPreviewPlayer.module.css";

const SPEEDS = [1, 1.25, 1.5, 2, 0.75] as const;
const BUTTON = "grid size-9 shrink-0 place-items-center rounded-md text-fg transition-colors hover:bg-card hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40";

function clock(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = String(total % 60).padStart(2, "0");
  return minutes < 60 ? minutes + ":" + rest : Math.floor(minutes / 60) + ":" + String(minutes % 60).padStart(2, "0") + ":" + rest;
}

function progress(value: number, max: number): CSSProperties {
  return { "--range-progress": (max > 0 ? Math.min(100, value / max * 100) : 0) + "%" } as CSSProperties;
}

type MediaState = {
  playing: boolean;
  time: number;
  duration: number;
  muted: boolean;
  volume: number;
  speed: number;
};

export function MediaPreviewPlayer({ kind, url, name, onError }: {
  kind: "audio" | "video";
  url: string;
  name: string;
  onError: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLMediaElement>(null);
  const [state, setState] = useState<MediaState>({
    playing: false, time: 0, duration: 0, muted: false, volume: 1, speed: 1,
  });
  const [fullscreen, setFullscreen] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (kind !== "video") return;
    function syncFullscreen() { setFullscreen(document.fullscreenElement === container.current); }
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, [kind]);

  function syncMedia(event: React.SyntheticEvent<HTMLMediaElement>) {
    const element = event.currentTarget;
    setState({
      playing: !element.paused && !element.ended,
      time: element.currentTime,
      duration: Number.isFinite(element.duration) ? element.duration : 0,
      muted: element.muted,
      volume: element.volume,
      speed: element.playbackRate,
    });
  }

  function togglePlayback() {
    const element = media.current;
    if (!element) return;
    if (!element.paused && !element.ended) {
      element.pause();
      return;
    }
    setStatus("");
    if (element.ended) element.currentTime = 0;
    void element.play().catch(() => setStatus("Playback couldn’t start. Try again or download the original."));
  }

  function seek(value: number) {
    const element = media.current;
    if (!element || !Number.isFinite(element.duration) || element.duration <= 0) return;
    element.currentTime = Math.max(0, Math.min(value, element.duration));
  }

  async function toggleFullscreen() {
    const shell = container.current;
    if (!shell) return;
    setStatus("");
    try {
      if (document.fullscreenElement === shell) {
        await document.exitFullscreen();
      } else if (shell.requestFullscreen && document.fullscreenEnabled) {
        await shell.requestFullscreen();
      } else {
        const video = media.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
        if (!video?.webkitEnterFullscreen) throw new Error("Fullscreen unsupported");
        video.webkitEnterFullscreen();
      }
    } catch {
      setStatus("Fullscreen isn’t available in this browser.");
    }
  }

  const events = {
    onLoadedMetadata: syncMedia,
    onDurationChange: syncMedia,
    onTimeUpdate: syncMedia,
    onSeeked: syncMedia,
    onPlay: syncMedia,
    onPause: syncMedia,
    onEnded: syncMedia,
    onVolumeChange: syncMedia,
    onRateChange: syncMedia,
    onError,
  };

  const { playing, time, duration, muted, volume, speed } = state;
  const playLabel = playing ? "Pause" : "Play";
  const volumeLabel = muted || volume === 0 ? "Unmute" : "Mute";
  const nextSpeed = SPEEDS[(SPEEDS.findIndex((rate) => rate === speed) + 1) % SPEEDS.length];
  return (
    <div ref={container} role="group" aria-label={kind === "audio" ? "Audio player" : "Video player"}
      className={cn("mx-auto flex w-full shrink-0 flex-col overflow-hidden rounded-xl border border-line-strong bg-surface shadow-sm",
        kind === "audio" ? "max-w-2xl" : "max-w-5xl [&:fullscreen]:max-w-none [&:fullscreen]:rounded-none [&:fullscreen]:border-0")}>
      {kind === "video" ? (
        <div className="relative grid min-h-32 flex-1 place-items-center overflow-hidden bg-black">
          <video ref={(element) => { media.current = element; }} src={url} playsInline preload="metadata" aria-label={name} {...events}
            className={cn("block w-full object-contain", fullscreen ? "absolute inset-0 h-full" : "aspect-video max-h-[min(65dvh,max(7rem,calc(100cqh-4.75rem)))]")} />
          {!playing && (
            <button type="button" aria-label="Play video" onClick={togglePlayback}
              className="absolute grid size-14 place-items-center rounded-full border border-white/25 bg-black/60 text-white shadow-lg backdrop-blur-sm hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              <Play size={21} fill="currentColor" className="ml-0.5" aria-hidden="true" />
            </button>
          )}
        </div>
      ) : (
        <div className="flex min-w-0 items-center gap-3 px-3 pb-0 pt-4 sm:gap-4 sm:px-5 sm:pt-5">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl border border-accent-border bg-accent-subtle text-accent">
            <Music2 size={22} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate font-heading text-base font-semibold text-heading" title={name}>{name}</p>
            {duration > 0 && <p className="mt-0.5 font-mono text-xs text-fg/70">{clock(duration)}</p>}
          </div>
          <audio ref={(element) => { media.current = element; }} src={url} preload="metadata" aria-label={name} {...events} />
        </div>
      )}
      <div className="shrink-0 px-3 pb-2 pt-3 sm:px-4">
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true" className="shrink-0 font-mono text-[11px] tabular-nums text-fg">{clock(time)}</span>
          <input type="range" aria-label="Playback position" aria-valuetext={clock(time) + " of " + clock(duration)}
            min={0} max={duration || 1} step={0.1} value={Math.min(time, duration)} disabled={!duration}
            onChange={(event) => seek(event.currentTarget.valueAsNumber)}
            style={progress(time, duration)} className={cn(styles.range, "min-w-0 flex-1")} />
          <span aria-hidden="true" className="shrink-0 font-mono text-[11px] tabular-nums text-fg/75">{duration > 0 ? clock(duration) : "–:––"}</span>
        </div>
        <div className="mt-1 flex min-w-0 items-center gap-0.5 sm:gap-1">
          <button type="button" aria-label={playLabel} title={playLabel} onClick={togglePlayback}
            className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-on hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            {playing ? <Pause size={17} fill="currentColor" aria-hidden="true" /> : <Play size={17} fill="currentColor" className="ml-0.5" aria-hidden="true" />}
          </button>
          <button type="button" aria-label="Back 15 seconds" title="Back 15 seconds" className={cn(BUTTON, "relative")} disabled={!duration} onClick={() => seek((media.current?.currentTime ?? 0) - 15)}>
            <RotateCcw size={21} aria-hidden="true" />
            <span aria-hidden="true" className="absolute top-[15px] text-[8px] font-bold leading-none">15</span>
          </button>
          <button type="button" aria-label="Forward 15 seconds" title="Forward 15 seconds" className={cn(BUTTON, "relative")} disabled={!duration} onClick={() => seek((media.current?.currentTime ?? 0) + 15)}>
            <RotateCw size={21} aria-hidden="true" />
            <span aria-hidden="true" className="absolute top-[15px] text-[8px] font-bold leading-none">15</span>
          </button>
          <div className="ml-auto flex min-w-0 items-center gap-0.5 sm:gap-1">
            <button type="button" aria-label={volumeLabel} title={volumeLabel} className={BUTTON} onClick={() => {
              const element = media.current;
              if (!element) return;
              if (element.volume === 0) element.volume = 0.5;
              element.muted = volumeLabel === "Mute";
            }}>
              {volumeLabel === "Mute" ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
            </button>
            <input type="range" aria-label="Volume" min={0} max={1} step={0.05} value={muted ? 0 : volume}
              style={progress(muted ? 0 : volume, 1)} className={cn(styles.range, "hidden w-16 shrink-0 sm:block")}
              onChange={(event) => {
                const element = media.current;
                if (!element) return;
                element.volume = event.currentTarget.valueAsNumber;
                element.muted = element.volume === 0;
              }} />
            <button type="button" aria-label={"Playback speed " + speed + "×. Change to " + nextSpeed + "×."} title={"Change playback speed to " + nextSpeed + "×"}
              onClick={() => { if (media.current) media.current.playbackRate = nextSpeed; }}
              className={cn(BUTTON, "min-w-10 px-1 font-mono text-[11px] font-semibold tabular-nums")}>
              {speed}×
            </button>
            {kind === "video" && (
              <button type="button" aria-label={fullscreen ? "Exit video fullscreen" : "Video fullscreen"} title={fullscreen ? "Exit fullscreen" : "Fullscreen"}
                className={BUTTON} onClick={toggleFullscreen}>
                {fullscreen ? <Minimize size={17} aria-hidden="true" /> : <Maximize size={17} aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>
        {status && <p role="status" className="mt-2 text-xs text-fg">{status}</p>}
      </div>
    </div>
  );
}
