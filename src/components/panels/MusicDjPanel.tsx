import { useRef } from 'react';
import { Disc3, Music2, Plus, Trash2, Upload, VolumeX } from 'lucide-react';
import { DJ_EFFECTS, MUSIC_GENRES } from '../../data/presets';
import { studioAudio } from '../../lib/audioEngine';
import { DjEffectType, MusicGenre, ReelProject } from '../../types/studio';

interface MusicDjPanelProps {
  project: ReelProject;
  currentTime: number;
  onSeek: (time: number) => void;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
}

export function MusicDjPanel({
  project,
  currentTime,
  onSeek,
  onUpdateProject,
}: MusicDjPanelProps) {
  const musicUploadRef = useRef<HTMLInputElement>(null);

  const selectGenre = (genre: MusicGenre, defaultBpm: number) => {
    onUpdateProject((prev) => ({
      ...prev,
      music: {
        id: prev.music?.id || `music-${Date.now()}`,
        title: MUSIC_GENRES.find((g) => g.id === genre)?.name || genre,
        source: 'synthesized',
        genre,
        bpm: defaultBpm,
        volume: prev.music?.volume ?? 0.55,
        bassBoost: prev.music?.bassBoost ?? 3,
        echoMix: prev.music?.echoMix ?? 0.15,
        autoDuck: prev.music?.autoDuck ?? true,
        customDataUrl: null,
      },
    }));
  };

  const handleMusicUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      onUpdateProject((prev) => ({
        ...prev,
        music: {
          id: `upload-music-${Date.now()}`,
          title: file.name.replace(/\.[^.]+$/, '').slice(0, 24),
          source: 'uploaded',
          genre: prev.music?.genre || 'reels-pop',
          bpm: prev.music?.bpm || 120,
          volume: 0.6,
          bassBoost: 2,
          echoMix: 0,
          autoDuck: true,
          customDataUrl: dataUrl,
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  const triggerAndDropDj = (effect: DjEffectType, label: string, dropOnTimeline: boolean) => {
    void studioAudio.previewDjEffect(effect);
    if (!dropOnTimeline) return;
    onUpdateProject((prev) => ({
      ...prev,
      djMarkers: [
        ...prev.djMarkers,
        {
          id: `dj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          effect,
          label,
          time: Number(currentTime.toFixed(2)),
          volume: 0.85,
        },
      ].sort((a, b) => a.time - b.time),
    }));
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-base font-semibold text-[#F4F5F7]">
          Music &amp; DJ Effects
        </h2>
        <p className="mt-1 text-xs text-[#9BA1AE] leading-relaxed">
          AI बीट्स चुनें, Bass/Echo सेट करें और टाइमलाइन पर DJ इफेक्ट्स जोड़ें।
        </p>
      </div>

      {/* Music Beats */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#E2E6EE] flex items-center gap-1.5">
            <Music2 className="w-3.5 h-3.5 text-[#F97316]" />
            <span>Background Music Beats</span>
          </span>
          {project.music && (
            <button
              type="button"
              onClick={() => onUpdateProject((prev) => ({ ...prev, music: null }))}
              className="text-[11px] text-[#9BA1AE] hover:text-red-300 flex items-center gap-1 cursor-pointer"
            >
              <VolumeX className="w-3 h-3" />
              <span>Mute</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {MUSIC_GENRES.map((g) => {
            const active =
              project.music?.source === 'synthesized' && project.music?.genre === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => selectGenre(g.id, g.defaultBpm)}
                className={`text-left p-2.5 rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F97316]/15 border-[#F97316] text-[#F4F5F7]'
                    : 'bg-[#181C24] border-white/[0.08] text-[#9BA1AE] hover:text-[#F4F5F7]'
                }`}
              >
                <div className="text-xs font-medium truncate">{g.name}</div>
                <div className="text-[10px] opacity-80 mt-0.5 flex justify-between">
                  <span>{g.labelHi}</span>
                  <span className="font-mono-tabular">{g.defaultBpm}</span>
                </div>
              </button>
            );
          })}
        </div>

        <input
          ref={musicUploadRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            handleMusicUpload(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => musicUploadRef.current?.click()}
          className="w-full py-2 px-3 rounded-md bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] text-xs font-medium text-[#E2E6EE] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>अपना MP3 / WAV म्यूज़िक अपलोड करें</span>
        </button>
      </div>

      {/* DJ Mixer & EQ Rack */}
      {project.music && (
        <div className="p-3 rounded-md bg-[#181C24] border border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#F4F5F7] truncate">{project.music.title}</span>
            <span className="font-mono-tabular text-[11px] text-[#FB923C]">
              {project.music.bpm} BPM
            </span>
          </div>

          {project.music.source === 'synthesized' && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-[#9BA1AE]">
                <span>Tempo (BPM)</span>
                <span className="font-mono-tabular text-[#E2E6EE]">{project.music.bpm}</span>
              </div>
              <input
                type="range"
                min={70}
                max={160}
                step={2}
                value={project.music.bpm}
                onChange={(e) =>
                  onUpdateProject((prev) =>
                    prev.music
                      ? { ...prev, music: { ...prev.music, bpm: Number(e.target.value) } }
                      : prev
                  )
                }
                className="w-full studio-slider"
              />
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-[#9BA1AE]">
                <span>Vol</span>
                <span className="font-mono-tabular">{Math.round(project.music.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={project.music.volume}
                onChange={(e) =>
                  onUpdateProject((prev) =>
                    prev.music
                      ? { ...prev, music: { ...prev.music, volume: Number(e.target.value) } }
                      : prev
                  )
                }
                className="w-full studio-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-[#9BA1AE]">
                <span>Bass</span>
                <span className="font-mono-tabular">+{project.music.bassBoost}dB</span>
              </div>
              <input
                type="range"
                min={0}
                max={12}
                step={1}
                value={project.music.bassBoost}
                onChange={(e) =>
                  onUpdateProject((prev) =>
                    prev.music
                      ? { ...prev, music: { ...prev.music, bassBoost: Number(e.target.value) } }
                      : prev
                  )
                }
                className="w-full studio-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-[#9BA1AE]">
                <span>Echo</span>
                <span className="font-mono-tabular">
                  {Math.round(project.music.echoMix * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.6}
                step={0.05}
                value={project.music.echoMix}
                onChange={(e) =>
                  onUpdateProject((prev) =>
                    prev.music
                      ? { ...prev, music: { ...prev.music, echoMix: Number(e.target.value) } }
                      : prev
                  )
                }
                className="w-full studio-slider"
              />
            </div>
          </div>

          <label className="flex items-center justify-between text-[11px] text-[#9BA1AE] cursor-pointer pt-1">
            <span>Auto-Duck Music during Hindi Voiceover</span>
            <input
              type="checkbox"
              checked={project.music.autoDuck}
              onChange={(e) =>
                onUpdateProject((prev) =>
                  prev.music
                    ? { ...prev, music: { ...prev.music, autoDuck: e.target.checked } }
                    : prev
                )
              }
              className="accent-[#F97316]"
            />
          </label>
        </div>
      )}

      {/* DJ Effects Soundboard */}
      <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#F4F5F7] flex items-center gap-1.5">
            <Disc3 className="w-4 h-4 text-[#F97316]" />
            <span>DJ Effects Pad</span>
          </span>
          <span className="font-mono-tabular text-[11px] text-[#9BA1AE]">
            Playhead: {currentTime.toFixed(1)}s
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {DJ_EFFECTS.map((fx) => (
            <div
              key={fx.id}
              className="flex items-center rounded-md bg-[#181C24] border border-white/[0.08] overflow-hidden"
            >
              <button
                type="button"
                onClick={() => triggerAndDropDj(fx.id, fx.label, false)}
                title="Preview SFX"
                className="flex-1 text-left px-2.5 py-2 hover:bg-[#222834] transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-medium text-[#F4F5F7] truncate">{fx.label}</div>
                <div className="text-[10px] text-[#9BA1AE]">{fx.labelHi}</div>
              </button>
              <button
                type="button"
                onClick={() => triggerAndDropDj(fx.id, fx.label, true)}
                title={`Drop at ${currentTime.toFixed(1)}s`}
                className="px-2.5 py-3 bg-[#F97316]/15 hover:bg-[#F97316] text-[#FB923C] hover:text-white border-l border-white/[0.08] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Placed DJ Markers */}
        {project.djMarkers.length > 0 && (
          <div className="space-y-1.5 pt-2">
            <span className="text-[11px] text-[#9BA1AE]">Timeline DJ FX Markers</span>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {project.djMarkers.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#0E1117] border border-white/[0.08] text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onSeek(m.time)}
                    className="flex items-center gap-2 text-[#E2E6EE] hover:text-[#FB923C] cursor-pointer"
                  >
                    <span className="font-mono-tabular text-[11px] text-[#FB923C]">
                      {m.time.toFixed(1)}s
                    </span>
                    <span>{m.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        djMarkers: prev.djMarkers.filter((d) => d.id !== m.id),
                      }))
                    }
                    className="text-[#9BA1AE] hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
