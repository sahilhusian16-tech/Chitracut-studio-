import React, { useRef } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Trash2, Video } from 'lucide-react';
import { TEMPLATE_IMAGES } from '../../data/presets';
import {
  ColorFilter,
  MotionEffect,
  ReelProject,
  TransitionType,
  VisualClip,
} from '../../types/studio';

interface MediaPhotosPanelProps {
  project: ReelProject;
  selectedClipId: string | null;
  onSelectClip: (id: string) => void;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
}

export function MediaPhotosPanel({
  project,
  selectedClipId,
  onSelectClip,
  onUpdateProject,
}: MediaPhotosPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedClip =
    project.clips.find((c) => c.id === selectedClipId) || project.clips[0] || null;

  const handleFilesAdded = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const newClips: VisualClip[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isVideo = file.type.startsWith('video/');
      const url = URL.createObjectURL(file);

      let clipDuration = 3.5;
      if (isVideo) {
        clipDuration = await new Promise<number>((resolve) => {
          const v = document.createElement('video');
          v.preload = 'metadata';
          v.onloadedmetadata = () => resolve(Math.max(2, Math.min(30, v.duration || 5)));
          v.onerror = () => resolve(5);
          v.src = url;
        });
      }

      newClips.push({
        id: `upload-${Date.now()}-${i}`,
        kind: isVideo ? 'video' : 'photo',
        title: file.name.replace(/\.[^.]+$/, '').slice(0, 22),
        duration: Number(clipDuration.toFixed(1)),
        src: url,
        motion: isVideo ? 'none' : i % 2 === 0 ? 'zoom-in' : 'pan-right',
        transition: 'crossfade',
        filter: 'none',
        speed: 1,
      });
    }

    onUpdateProject((prev) => ({
      ...prev,
      clips: [...prev.clips, ...newClips],
    }));
    if (newClips[0]) onSelectClip(newClips[0].id);
  };

  const addTemplatePhoto = (key: string) => {
    const tpl = TEMPLATE_IMAGES[key];
    if (!tpl) return;
    const clip: VisualClip = {
      id: `tpl-${Date.now()}`,
      kind: 'photo',
      title: tpl.label,
      duration: 3.5,
      src: tpl.src,
      motion: 'zoom-in',
      transition: 'zoom-burst',
      filter: 'warm-cinema',
      speed: 1,
    };
    onUpdateProject((prev) => ({ ...prev, clips: [...prev.clips, clip] }));
    onSelectClip(clip.id);
  };

  const updateSelectedClip = (patch: Partial<VisualClip>) => {
    if (!selectedClip) return;
    onUpdateProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c)),
    }));
  };

  const moveClip = (id: string, dir: -1 | 1) => {
    onUpdateProject((prev) => {
      const idx = prev.clips.findIndex((c) => c.id === id);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.clips.length) return prev;
      const next = [...prev.clips];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return { ...prev, clips: next };
    });
  };

  const deleteClip = (id: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      clips: prev.clips.filter((c) => c.id !== id),
    }));
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-base font-semibold text-[#F4F5F7]">
          फोटो से वीडियो बनाएं · Media Clips
        </h2>
        <p className="mt-1 text-xs text-[#9BA1AE] leading-relaxed">
          फोटो या वीडियो अपलोड करें, मोशन इफेक्ट्स और कलर ग्रेडिंग जोड़ें।
        </p>
      </div>

      {/* Upload Dropzone */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleFilesAdded(e.target.files);
          e.target.value = '';
        }}
      />
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-md bg-[#F97316] hover:bg-[#EA580C] text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          <ImagePlus className="w-4 h-4" />
          <span>Photos जोड़ें</span>
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-md bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] text-xs font-medium text-[#E2E6EE] transition-colors cursor-pointer"
        >
          <Video className="w-4 h-4" />
          <span>Video अपलोड</span>
        </button>
      </div>

      {/* Starter Visuals */}
      <div className="space-y-2">
        <span className="block text-xs font-medium text-[#9BA1AE]">
          स्टार्टर बैकड्रॉप्स (Click to Add)
        </span>
        <div className="grid grid-cols-4 gap-2">
          {Object.entries(TEMPLATE_IMAGES).map(([key, tpl]) => (
            <button
              key={key}
              type="button"
              onClick={() => addTemplatePhoto(key)}
              title={tpl.label}
              className="group relative aspect-[9/16] rounded overflow-hidden border border-white/[0.1] hover:border-[#F97316] bg-[#181C24] transition-colors cursor-pointer"
            >
              <img
                src={tpl.src}
                alt={tpl.label}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
            </button>
          ))}
        </div>
      </div>

      {/* Selected Clip Inspector */}
      {selectedClip && (
        <div className="pt-4 border-t border-white/[0.08] space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F4F5F7] truncate max-w-[170px]">
              Edit: {selectedClip.title}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => moveClip(selectedClip.id, -1)}
                title="Move Earlier"
                className="p-1.5 rounded bg-[#181C24] hover:bg-[#232936] text-[#9BA1AE] hover:text-white cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => moveClip(selectedClip.id, 1)}
                title="Move Later"
                className="p-1.5 rounded bg-[#181C24] hover:bg-[#232936] text-[#9BA1AE] hover:text-white cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => deleteClip(selectedClip.id)}
                title="Delete Clip"
                className="p-1.5 rounded bg-[#181C24] hover:bg-red-500/20 text-[#9BA1AE] hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] text-[#9BA1AE]">On-Screen Headline</label>
              <input
                type="text"
                value={selectedClip.headline || ''}
                onChange={(e) => updateSelectedClip({ headline: e.target.value })}
                placeholder="शीर्षक लिखें..."
                className="w-full rounded bg-[#0E1117] border border-white/[0.1] px-2.5 py-1.5 text-xs text-[#F4F5F7] focus:outline-none focus:border-[#F97316]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[#9BA1AE]">Subtext</label>
              <input
                type="text"
                value={selectedClip.subtext || ''}
                onChange={(e) => updateSelectedClip({ subtext: e.target.value })}
                placeholder="सब-टेक्स्ट..."
                className="w-full rounded bg-[#0E1117] border border-white/[0.1] px-2.5 py-1.5 text-xs text-[#F4F5F7] focus:outline-none focus:border-[#F97316]"
              />
            </div>
          </div>

          {/* Duration & Speed */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#9BA1AE]">Duration</span>
                <span className="font-mono-tabular text-[#F4F5F7]">
                  {selectedClip.duration.toFixed(1)}s
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={12}
                step={0.5}
                value={selectedClip.duration}
                onChange={(e) => updateSelectedClip({ duration: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#9BA1AE]">Speed</span>
                <span className="font-mono-tabular text-[#F4F5F7]">{selectedClip.speed}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.25}
                value={selectedClip.speed}
                onChange={(e) => updateSelectedClip({ speed: Number(e.target.value) })}
                className="w-full studio-slider"
              />
            </div>
          </div>

          {/* Motion & Transition */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] text-[#9BA1AE]">Photo Motion</label>
              <select
                value={selectedClip.motion}
                onChange={(e) => updateSelectedClip({ motion: e.target.value as MotionEffect })}
                className="w-full h-8 rounded bg-[#0E1117] border border-white/[0.1] px-2 text-xs text-[#F4F5F7]"
              >
                <option value="zoom-in">Zoom In</option>
                <option value="zoom-out">Zoom Out</option>
                <option value="pan-left">Pan Left</option>
                <option value="pan-right">Pan Right</option>
                <option value="pulse">Beat Pulse</option>
                <option value="none">Static</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-[#9BA1AE]">Transition</label>
              <select
                value={selectedClip.transition}
                onChange={(e) =>
                  updateSelectedClip({ transition: e.target.value as TransitionType })
                }
                className="w-full h-8 rounded bg-[#0E1117] border border-white/[0.1] px-2 text-xs text-[#F4F5F7]"
              >
                <option value="crossfade">Crossfade</option>
                <option value="slide-left">Slide Left</option>
                <option value="zoom-burst">Zoom Burst</option>
                <option value="whip-pan">Whip Pan</option>
                <option value="flash">Flash Cut</option>
                <option value="none">Hard Cut</option>
              </select>
            </div>
          </div>

          {/* Color Filter */}
          <div className="space-y-1">
            <label className="text-[11px] text-[#9BA1AE]">Color Grading Filter</label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'none', label: 'Original' },
                { id: 'warm-cinema', label: 'Warm' },
                { id: 'vivid-pop', label: 'Vivid' },
                { id: 'teal-orange', label: 'Teal-Org' },
                { id: 'noir-bw', label: 'B&W' },
                { id: 'vintage-film', label: 'Vintage' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => updateSelectedClip({ filter: f.id as ColorFilter })}
                  className={`py-1.5 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                    selectedClip.filter === f.id
                      ? 'bg-[#F97316]/15 border-[#F97316] text-[#FDBA74]'
                      : 'bg-[#181C24] border-white/[0.08] text-[#9BA1AE] hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
