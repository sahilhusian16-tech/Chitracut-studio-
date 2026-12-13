import React, { useEffect, useRef, useState } from 'react';
import { Download, Eraser, ImagePlus, Layers, Loader2, Paintbrush, Scissors, Sparkles } from 'lucide-react';
import { TEMPLATE_IMAGES } from '../../data/presets';
import {
  BgAnalysisResult,
  BgReplacementMode,
  compositeCutoutCanvas,
  computeSmartSubjectMask,
} from '../../lib/bgRemover';
import { ReelProject, VisualClip } from '../../types/studio';

interface BackgroundStudioPanelProps {
  project: ReelProject;
  selectedClipId: string | null;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
}

export function BackgroundStudioPanel({
  project,
  selectedClipId,
  onUpdateProject,
}: BackgroundStudioPanelProps) {
  const [sourceUrl, setSourceUrl] = useState<string>(TEMPLATE_IMAGES.chai.src);
  const [analysis, setAnalysis] = useState<BgAnalysisResult | null>(null);
  const [tolerance, setTolerance] = useState(32);
  const [feather, setFeather] = useState(2);
  const [bgMode, setBgMode] = useState<BgReplacementMode>('transparent');
  const [solidColor, setSolidColor] = useState('#0F172A');
  const [grad1, setGrad1] = useState('#0F172A');
  const [grad2, setGrad2] = useState('#EA580C');
  const [brushMode, setBrushMode] = useState<'none' | 'erase' | 'restore'>('none');
  const [brushSize, setBrushSize] = useState(18);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceImgRef = useRef<HTMLImageElement | null>(null);
  const maskRef = useRef<Uint8ClampedArray | null>(null);
  const dimsRef = useRef<{ w: number; h: number }>({ w: 360, h: 640 });
  const isDrawingRef = useRef(false);

  const runMaskAndComposite = (recomputeMask: boolean) => {
    const img = sourceImgRef.current;
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const maxSide = 420;
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(60, Math.round(img.naturalWidth * scale));
    const h = Math.max(60, Math.round(img.naturalHeight * scale));
    dimsRef.current = { w, h };

    if (recomputeMask || !maskRef.current || maskRef.current.length !== w * h) {
      const tmp = document.createElement('canvas');
      tmp.width = w;
      tmp.height = h;
      const tctx = tmp.getContext('2d');
      if (!tctx) return;
      tctx.drawImage(img, 0, 0, w, h);
      const imgData = tctx.getImageData(0, 0, w, h);
      maskRef.current = computeSmartSubjectMask(imgData, tolerance, feather, analysis);
    }

    const cutoutUrl = compositeCutoutCanvas({
      sourceImg: img,
      mask: maskRef.current,
      width: w,
      height: h,
      bgMode,
      solidColor,
      gradientColors: [grad1, grad2],
    });
    setPreviewDataUrl(cutoutUrl);

    const canvas = previewCanvasRef.current;
    if (canvas && cutoutUrl) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        canvas.width = w;
        canvas.height = h;
        const outImg = new Image();
        outImg.onload = () => {
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(outImg, 0, 0, w, h);
        };
        outImg.src = cutoutUrl;
      }
    }
  };

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      sourceImgRef.current = img;
      maskRef.current = null;
      runMaskAndComposite(true);
    };
    img.src = sourceUrl;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceUrl]);

  useEffect(() => {
    runMaskAndComposite(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tolerance, feather, analysis]);

  useEffect(() => {
    runMaskAndComposite(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bgMode, solidColor, grad1, grad2]);

  const handleUploadPhoto = (file: File | undefined) => {
    if (!file) return;
    setAnalysis(null);
    const reader = new FileReader();
    reader.onload = () => {
      setSourceUrl(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleAiDetectAndRemove = async () => {
    const img = sourceImgRef.current;
    if (!img) return;
    setError(null);
    setIsAnalyzing(true);
    try {
      const tmp = document.createElement('canvas');
      const scale = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight));
      tmp.width = Math.round(img.naturalWidth * scale);
      tmp.height = Math.round(img.naturalHeight * scale);
      const tctx = tmp.getContext('2d');
      if (!tctx) throw new Error('Canvas unavailable');
      tctx.drawImage(img, 0, 0, tmp.width, tmp.height);
      const jpegData = tmp.toDataURL('image/jpeg', 0.85);

      const res = await fetch('/api/ai/analyze-background', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: jpegData, mimeType: 'image/jpeg' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Background analysis failed.');

      setAnalysis(data);
      if (typeof data.recommendedTolerance === 'number') {
        setTolerance(Math.max(15, Math.min(68, data.recommendedTolerance)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const paintBrushAt = (clientX: number, clientY: number) => {
    if (brushMode === 'none' || !maskRef.current || !previewCanvasRef.current) return;
    const rect = previewCanvasRef.current.getBoundingClientRect();
    const { w, h } = dimsRef.current;
    const cx = Math.round(((clientX - rect.left) / rect.width) * w);
    const cy = Math.round(((clientY - rect.top) / rect.height) * h);
    const r = Math.max(3, Math.round((brushSize / 2) * (w / rect.width)));
    const val = brushMode === 'erase' ? 0 : 255;

    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue;
        const x = cx + dx;
        const y = cy + dy;
        if (x >= 0 && x < w && y >= 0 && y < h) {
          maskRef.current[y * w + x] = val;
        }
      }
    }
    runMaskAndComposite(false);
  };

  const applyAsOverlayOnClip = () => {
    if (!previewDataUrl) return;
    const targetId = selectedClipId || project.clips[0]?.id;
    if (!targetId) return;
    onUpdateProject((prev) => ({
      ...prev,
      clips: prev.clips.map((c) =>
        c.id === targetId ? { ...c, overlayCutoutSrc: previewDataUrl } : c
      ),
    }));
  };

  const addAsNewClip = () => {
    if (!previewDataUrl) return;
    const newClip: VisualClip = {
      id: `cutout-${Date.now()}`,
      kind: 'photo',
      title: analysis?.subjectLabel ? `Cutout: ${analysis.subjectLabel}` : 'BG Removed Clip',
      duration: 3.5,
      src: previewDataUrl,
      motion: 'zoom-in',
      transition: 'zoom-burst',
      filter: 'none',
      speed: 1,
    };
    onUpdateProject((prev) => ({
      ...prev,
      clips: [...prev.clips, newClip],
    }));
  };

  const downloadCutoutPng = () => {
    if (!previewDataUrl) return;
    const a = document.createElement('a');
    a.href = previewDataUrl;
    a.download = 'chitracut-bg-removed.png';
    a.click();
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-base font-semibold text-[#F4F5F7]">
          Background हटाएं · Cutout Studio
        </h2>
        <p className="mt-1 text-xs text-[#9BA1AE] leading-relaxed">
          AI से फोटो का बैकग्राउंड हटाएं, ब्रश से फिनिश करें और रील्स में लगाएं।
        </p>
      </div>

      {/* Upload & AI Auto Remove */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          handleUploadPhoto(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="py-2 px-3 rounded-md bg-[#181C24] hover:bg-[#222834] border border-white/[0.1] text-xs font-medium text-[#E2E6EE] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ImagePlus className="w-3.5 h-3.5" />
          <span>Photo अपलोड</span>
        </button>
        <button
          type="button"
          onClick={handleAiDetectAndRemove}
          disabled={isAnalyzing}
          className="py-2 px-3 rounded-md bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {isAnalyzing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          <span>AI Remove BG</span>
        </button>
      </div>

      {analysis && (
        <div className="text-[11px] text-[#9BA1AE] flex items-center justify-between px-1">
          <span>Detected: {analysis.subjectLabel}</span>
          <span className="font-mono-tabular">{analysis.backgroundType}</span>
        </div>
      )}

      {error && (
        <div className="p-2.5 rounded bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Interactive Cutout Preview Canvas */}
      <div className="transparency-checker rounded-md border border-white/[0.1] overflow-hidden flex items-center justify-center p-2 max-h-[250px]">
        <canvas
          ref={previewCanvasRef}
          onPointerDown={(e) => {
            if (brushMode === 'none') return;
            isDrawingRef.current = true;
            paintBrushAt(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!isDrawingRef.current || brushMode === 'none') return;
            paintBrushAt(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            isDrawingRef.current = false;
          }}
          onPointerLeave={() => {
            isDrawingRef.current = false;
          }}
          className={`max-h-[230px] w-auto object-contain ${
            brushMode !== 'none' ? 'cursor-crosshair' : ''
          }`}
        />
      </div>

      {/* Tolerance & Feather Sliders */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-[#9BA1AE]">
            <span>BG Tolerance</span>
            <span className="font-mono-tabular text-[#F4F5F7]">{tolerance}</span>
          </div>
          <input
            type="range"
            min={8}
            max={85}
            value={tolerance}
            onChange={(e) => setTolerance(Number(e.target.value))}
            className="w-full studio-slider"
          />
        </div>
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-[#9BA1AE]">
            <span>Edge Smooth</span>
            <span className="font-mono-tabular text-[#F4F5F7]">{feather}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={4}
            value={feather}
            onChange={(e) => setFeather(Number(e.target.value))}
            className="w-full studio-slider"
          />
        </div>
      </div>

      {/* Brush Refinement */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] text-[#9BA1AE]">
          <span>Manual Touch-up Brush</span>
          <span className="font-mono-tabular">{brushSize}px</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setBrushMode('none')}
            className={`py-1.5 text-[11px] rounded border cursor-pointer ${
              brushMode === 'none'
                ? 'bg-[#222733] border-[#F97316] text-white'
                : 'bg-[#181C24] border-white/[0.08] text-[#9BA1AE]'
            }`}
          >
            View
          </button>
          <button
            type="button"
            onClick={() => setBrushMode('erase')}
            className={`py-1.5 text-[11px] rounded border flex items-center justify-center gap-1 cursor-pointer ${
              brushMode === 'erase'
                ? 'bg-[#F97316]/20 border-[#F97316] text-[#FDBA74]'
                : 'bg-[#181C24] border-white/[0.08] text-[#9BA1AE]'
            }`}
          >
            <Eraser className="w-3 h-3" />
            <span>Erase</span>
          </button>
          <button
            type="button"
            onClick={() => setBrushMode('restore')}
            className={`py-1.5 text-[11px] rounded border flex items-center justify-center gap-1 cursor-pointer ${
              brushMode === 'restore'
                ? 'bg-[#F97316]/20 border-[#F97316] text-[#FDBA74]'
                : 'bg-[#181C24] border-white/[0.08] text-[#9BA1AE]'
            }`}
          >
            <Paintbrush className="w-3 h-3" />
            <span>Restore</span>
          </button>
        </div>
        {brushMode !== 'none' && (
          <input
            type="range"
            min={6}
            max={48}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-full studio-slider"
          />
        )}
      </div>

      {/* Replacement Background */}
      <div className="space-y-2">
        <span className="block text-[11px] text-[#9BA1AE]">New Background</span>
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { id: 'transparent', label: 'None' },
            { id: 'blur', label: 'Blur' },
            { id: 'solid', label: 'Color' },
            { id: 'gradient', label: 'Gradient' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setBgMode(m.id as BgReplacementMode)}
              className={`py-1.5 text-[11px] rounded border cursor-pointer ${
                bgMode === m.id
                  ? 'bg-[#F97316]/15 border-[#F97316] text-[#FDBA74]'
                  : 'bg-[#181C24] border-white/[0.08] text-[#9BA1AE]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {bgMode === 'solid' && (
          <div className="flex items-center gap-2 pt-1">
            <span className="text-[11px] text-[#9BA1AE]">Pick Color:</span>
            <input
              type="color"
              value={solidColor}
              onChange={(e) => setSolidColor(e.target.value)}
              className="h-7 w-12 bg-transparent cursor-pointer"
            />
          </div>
        )}
        {bgMode === 'gradient' && (
          <div className="flex items-center gap-3 pt-1">
            <input
              type="color"
              value={grad1}
              onChange={(e) => setGrad1(e.target.value)}
              className="h-7 w-10 bg-transparent cursor-pointer"
            />
            <input
              type="color"
              value={grad2}
              onChange={(e) => setGrad2(e.target.value)}
              className="h-7 w-10 bg-transparent cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.08]">
        <button
          type="button"
          onClick={applyAsOverlayOnClip}
          className="py-2 px-2.5 rounded-md bg-[#181C24] hover:bg-[#232936] border border-white/[0.1] text-[11px] font-medium text-[#F4F5F7] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5 text-[#F97316]" />
          <span>Overlay on Clip</span>
        </button>
        <button
          type="button"
          onClick={addAsNewClip}
          className="py-2 px-2.5 rounded-md bg-[#181C24] hover:bg-[#232936] border border-white/[0.1] text-[11px] font-medium text-[#F4F5F7] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Scissors className="w-3.5 h-3.5 text-[#F97316]" />
          <span>Add as Scene</span>
        </button>
      </div>

      <button
        type="button"
        onClick={downloadCutoutPng}
        className="w-full py-2 rounded-md border border-white/[0.1] hover:bg-[#181C24] text-xs text-[#E2E6EE] flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Download Cutout PNG</span>
      </button>
    </div>
  );
}
