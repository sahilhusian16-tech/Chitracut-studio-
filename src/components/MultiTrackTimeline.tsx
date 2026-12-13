import { useRef } from 'react';
import { Captions, Disc3, Film, Mic, Music2, Scissors, Trash2 } from 'lucide-react';
import { ReelProject } from '../types/studio';

interface MultiTrackTimelineProps {
  project: ReelProject;
  currentTime: number;
  totalDuration: number;
  selectedClipId: string | null;
  onSelectClip: (id: string) => void;
  onSeek: (time: number) => void;
  onSplitClipAtPlayhead: () => void;
  onDeleteClip: (id: string) => void;
  onJumpToTab: (tab: 'media' | 'voice-subs' | 'music-dj') => void;
}

export function MultiTrackTimeline({
  project,
  currentTime,
  totalDuration,
  selectedClipId,
  onSelectClip,
  onSeek,
  onSplitClipAtPlayhead,
  onDeleteClip,
  onJumpToTab,
}: MultiTrackTimelineProps) {
  const trackAreaRef = useRef<HTMLDivElement>(null);
  const safeDur = Math.max(1, totalDuration);

  const handleScrub = (clientX: number) => {
    const el = trackAreaRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSeek(Number((ratio * safeDur).toFixed(2)));
  };

  // Compute clip offsets
  const clipRanges: Array<{ id: string; start: number; dur: number }> = [];
  let acc = 0;
  for (const c of project.clips) {
    const d = Math.max(0.5, c.duration / (c.speed || 1));
    clipRanges.push({ id: c.id, start: acc, dur: d });
    acc += d;
  }

  const playheadPct = Math.min(100, Math.max(0, (currentTime / safeDur) * 100));

  return (
    <section className="h-[220px] shrink-0 border-t border-white/[0.08] bg-[#10131A] flex flex-col select-none">
      {/* Timeline Toolbar */}
      <div className="h-9 px-4 border-b border-white/[0.06] flex items-center justify-between text-xs">
        <div className="flex items-center gap-3">
          <span className="font-medium text-[#E2E6EE]">Timeline</span>
          <span className="text-[#5E6575]" aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onSplitClipAtPlayhead}
            className="flex items-center gap-1 text-[#9BA1AE] hover:text-[#F4F5F7] transition-colors cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Split at Playhead</span>
          </button>
          {selectedClipId && (
            <button
              type="button"
              onClick={() => onDeleteClip(selectedClipId)}
              className="flex items-center gap-1 text-[#9BA1AE] hover:text-red-400 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Selected</span>
            </button>
          )}
        </div>

        <div className="font-mono-tabular text-[11px] text-[#9BA1AE]">
          {project.clips.length} Clips · {project.subtitles.length} Captions ·{' '}
          {project.djMarkers.length} DJ FX
        </div>
      </div>

      {/* Tracks Grid */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Track Labels */}
        <div className="w-32 shrink-0 border-r border-white/[0.06] bg-[#0D1016] flex flex-col justify-around py-2 px-3 text-[11px] text-[#9BA1AE]">
          <button
            type="button"
            onClick={() => onJumpToTab('media')}
            className="flex items-center gap-1.5 hover:text-white text-left cursor-pointer"
          >
            <Film className="w-3.5 h-3.5 text-[#F97316]" />
            <span className="truncate">Video / Photos</span>
          </button>
          <button
            type="button"
            onClick={() => onJumpToTab('voice-subs')}
            className="flex items-center gap-1.5 hover:text-white text-left cursor-pointer"
          >
            <Captions className="w-3.5 h-3.5 text-amber-400" />
            <span className="truncate">Subtitles</span>
          </button>
          <button
            type="button"
            onClick={() => onJumpToTab('voice-subs')}
            className="flex items-center gap-1.5 hover:text-white text-left cursor-pointer"
          >
            <Mic className="w-3.5 h-3.5 text-sky-400" />
            <span className="truncate">Hindi Voice</span>
          </button>
          <button
            type="button"
            onClick={() => onJumpToTab('music-dj')}
            className="flex items-center gap-1.5 hover:text-white text-left cursor-pointer"
          >
            <Music2 className="w-3.5 h-3.5 text-emerald-400" />
            <span className="truncate">Music &amp; DJ FX</span>
          </button>
        </div>

        {/* Scrubbable Track Lanes */}
        <div
          ref={trackAreaRef}
          onPointerDown={(e) => handleScrub(e.clientX)}
          className="relative flex-1 flex flex-col justify-around py-2 px-2 cursor-pointer overflow-hidden"
        >
          {/* Track 1: Visual Clips */}
          <div className="relative h-9 rounded bg-[#151922] border border-white/[0.05] overflow-hidden flex">
            {project.clips.map((clip, i) => {
              const range = clipRanges[i];
              const widthPct = (range.dur / safeDur) * 100;
              const isSelected = clip.id === selectedClipId;
              return (
                <button
                  key={clip.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectClip(clip.id);
                    onSeek(range.start + 0.05);
                  }}
                  style={{ width: `${widthPct}%` }}
                  className={`h-full px-2 border-r border-[#0B0D11] flex items-center justify-between text-[11px] truncate transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#F97316]/30 text-white ring-1 ring-inset ring-[#F97316]'
                      : 'bg-[#1D2330] hover:bg-[#252C3B] text-[#E2E6EE]'
                  }`}
                >
                  <span className="truncate font-medium">{clip.title}</span>
                  <span className="font-mono-tabular text-[10px] text-[#9BA1AE] ml-1 shrink-0">
                    {range.dur.toFixed(1)}s
                  </span>
                </button>
              );
            })}
          </div>

          {/* Track 2: Subtitles */}
          <div className="relative h-7 rounded bg-[#151922] border border-white/[0.05] overflow-hidden">
            {project.subtitles.map((cue) => {
              const leftPct = (cue.startTime / safeDur) * 100;
              const widthPct = Math.max(2, ((cue.endTime - cue.startTime) / safeDur) * 100);
              return (
                <button
                  key={cue.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSeek(cue.startTime + 0.05);
                    onJumpToTab('voice-subs');
                  }}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  title={cue.text}
                  className="absolute top-0.5 bottom-0.5 px-1.5 rounded-sm bg-amber-500/20 border border-amber-500/40 text-[10px] text-amber-200 truncate text-left cursor-pointer"
                >
                  {cue.text}
                </button>
              );
            })}
          </div>

          {/* Track 3: Hindi Voiceover */}
          <div className="relative h-7 rounded bg-[#151922] border border-white/[0.05] overflow-hidden">
            {project.voiceover.audioDataUrl ? (
              <div
                style={{
                  left: `${(project.voiceover.offset / safeDur) * 100}%`,
                  width: `${Math.min(
                    100,
                    ((project.voiceover.duration || safeDur) / safeDur) * 100
                  )}%`,
                }}
                className="absolute top-0.5 bottom-0.5 px-2 rounded-sm bg-sky-500/20 border border-sky-500/40 flex items-center text-[10px] text-sky-200 truncate"
              >
                {project.voiceover.label}
              </div>
            ) : (
              <div className="h-full flex items-center px-2 text-[10px] text-[#5E6575]">
                No voice audio generated yet — open Hindi Voice to synthesize
              </div>
            )}
          </div>

          {/* Track 4: Music & DJ FX Markers */}
          <div className="relative h-7 rounded bg-[#151922] border border-white/[0.05] overflow-hidden">
            {project.music && (
              <div className="absolute inset-y-0.5 inset-x-0 px-2 rounded-sm bg-emerald-500/15 border border-emerald-500/30 flex items-center text-[10px] text-emerald-200 truncate">
                {project.music.title} · {project.music.bpm} BPM
              </div>
            )}
            {project.djMarkers.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSeek(m.time);
                  onJumpToTab('music-dj');
                }}
                style={{ left: `${Math.min(96, (m.time / safeDur) * 100)}%` }}
                title={`${m.label} @ ${m.time.toFixed(1)}s`}
                className="absolute top-0.5 bottom-0.5 px-1.5 rounded-sm bg-[#F97316] text-white text-[10px] font-medium flex items-center gap-1 shadow cursor-pointer"
              >
                <Disc3 className="w-2.5 h-2.5" />
                <span className="hidden sm:inline">{m.label}</span>
              </button>
            ))}
          </div>

          {/* Playhead Needle */}
          <div
            style={{ left: `${playheadPct}%` }}
            className="pointer-events-none absolute top-0 bottom-0 w-[2px] bg-[#F97316] z-10"
          >
            <div className="w-2.5 h-2.5 -ml-[4px] bg-[#F97316] rotate-45" />
          </div>
        </div>
      </div>
    </section>
  );
}
