import { useEffect, useRef } from 'react';
import { Eye, EyeOff, Pause, Play, RotateCcw, SkipBack } from 'lucide-react';
import {
  createMediaCache,
  getCanvasDimensions,
  preloadImage,
  renderReelFrame,
} from '../lib/canvasRenderer';
import { AspectRatio, ReelProject } from '../types/studio';

interface ReelPreviewStageProps {
  project: ReelProject;
  currentTime: number;
  totalDuration: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onChangeAspectRatio: (ratio: AspectRatio) => void;
  onToggleSafeZones: () => void;
}

function formatTimecode(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export function ReelPreviewStage({
  project,
  currentTime,
  totalDuration,
  isPlaying,
  onTogglePlay,
  onSeek,
  onChangeAspectRatio,
  onToggleSafeZones,
}: ReelPreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cacheRef = useRef(createMediaCache());

  // Preload images whenever project clips change
  useEffect(() => {
    for (const clip of project.clips) {
      if (clip.kind === 'photo' && clip.src) {
        void preloadImage(cacheRef.current, clip.src).catch(() => null);
      }
      if (clip.overlayCutoutSrc) {
        void preloadImage(cacheRef.current, clip.overlayCutoutSrc).catch(() => null);
      }
    }
  }, [project.clips]);

  // Render active frame on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height } = getCanvasDimensions(project.aspectRatio, 0.75);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderReelFrame(ctx, project, currentTime, width, height, cacheRef.current, true);
  }, [project, currentTime]);

  const aspectClass =
    project.aspectRatio === '9:16'
      ? 'aspect-[9/16] h-[390px] sm:h-[430px]'
      : project.aspectRatio === '1:1'
        ? 'aspect-square h-[360px] sm:h-[400px]'
        : 'aspect-video w-full max-w-[600px]';

  return (
    <div className="flex-1 flex flex-col items-center justify-between bg-[#0B0D11] px-4 py-3 min-h-0 overflow-hidden">
      {/* Top Stage Bar: Title & Format Switcher */}
      <div className="w-full max-w-[780px] flex flex-wrap items-center justify-between gap-3 pb-2">
        <div className="flex items-center gap-2 text-xs text-[#9BA1AE] min-w-0">
          <span className="font-medium text-[#F4F5F7] truncate max-w-[220px]">
            {project.title}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular whitespace-nowrap">
            {totalDuration.toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-0.5 p-0.5 bg-[#13161D] border border-white/[0.08] rounded-md">
            {(['9:16', '1:1', '16:9'] as AspectRatio[]).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => onChangeAspectRatio(ratio)}
                className={`px-2.5 py-1 text-[11px] font-mono-tabular rounded transition-colors cursor-pointer whitespace-nowrap ${
                  project.aspectRatio === ratio
                    ? 'bg-[#222733] text-[#F4F5F7]'
                    : 'text-[#9BA1AE] hover:text-[#F4F5F7]'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleSafeZones}
            title="Toggle Reels / Shorts Safe Zone"
            className={`px-2.5 py-1.5 rounded-md border text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              project.showSafeZones
                ? 'bg-[#F97316]/15 border-[#F97316] text-[#FDBA74]'
                : 'bg-[#13161D] border-white/[0.08] text-[#9BA1AE] hover:text-[#F4F5F7]'
            }`}
          >
            {project.showSafeZones ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>Safe Zone</span>
          </button>
        </div>
      </div>

      {/* Central Canvas Monitor */}
      <div className="flex-1 w-full flex items-center justify-center min-h-0 py-1">
        <div
          className={`${aspectClass} relative rounded-lg overflow-hidden border border-white/[0.12] bg-[#050608] shadow-2xl flex items-center justify-center`}
        >
          <canvas ref={canvasRef} className="w-full h-full object-contain" />
        </div>
      </div>

      {/* Transport Controls */}
      <div className="w-full max-w-[540px] pt-2 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSeek(0)}
            title="Jump to Start"
            className="p-2 rounded-md bg-[#13161D] hover:bg-[#1E232E] border border-white/[0.08] text-[#E2E6EE] cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className="px-4 py-2 rounded-md bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSeek(0)}
            title="Restart Preview"
            className="p-2 rounded-md bg-[#13161D] hover:bg-[#1E232E] border border-white/[0.08] text-[#9BA1AE] hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="font-mono-tabular text-xs text-[#E2E6EE]">
          <span>{formatTimecode(currentTime)}</span>
          <span className="text-[#5E6575] mx-1.5">/</span>
          <span className="text-[#9BA1AE]">{formatTimecode(totalDuration)}</span>
        </div>
      </div>
    </div>
  );
}
