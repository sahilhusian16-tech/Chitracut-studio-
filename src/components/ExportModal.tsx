import { useState } from 'react';
import { CheckCircle2, Download, Loader2, X } from 'lucide-react';
import { getTotalDuration } from '../lib/canvasRenderer';
import { exportReelVideo } from '../lib/videoExporter';
import { ReelProject } from '../types/studio';

interface ExportModalProps {
  project: ReelProject;
  onClose: () => void;
}

export function ExportModal({ project, onClose }: ExportModalProps) {
  const [isRendering, setIsRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const totalDur = getTotalDuration(project.clips);

  const startExport = async () => {
    setError(null);
    setDownloadUrl(null);
    setProgress(0);
    setIsRendering(true);
    try {
      const { blob } = await exportReelVideo(project, (pct) => setProgress(pct));
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed in this browser.');
    } finally {
      setIsRendering(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-lg bg-[#13161D] border border-white/[0.1] p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-[#F4F5F7]">
            Export Reel / Short Video
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isRendering}
            className="p-1 text-[#9BA1AE] hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 rounded-md bg-[#0E1117] border border-white/[0.08] space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span className="text-[#9BA1AE]">Project</span>
            <span className="text-[#F4F5F7] font-medium truncate max-w-[200px]">
              {project.title}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9BA1AE]">Format</span>
            <span className="font-mono-tabular text-[#F4F5F7]">{project.aspectRatio} · 30 fps</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9BA1AE]">Total Duration</span>
            <span className="font-mono-tabular text-[#F4F5F7]">{totalDur.toFixed(1)}s</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#9BA1AE]">Audio Mix</span>
            <span className="text-[#F4F5F7]">
              {[
                project.voiceover.audioDataUrl ? 'Hindi Voice' : null,
                project.music ? 'Music' : null,
                project.djMarkers.length ? `${project.djMarkers.length} DJ FX` : null,
              ]
                .filter(Boolean)
                .join(' + ') || 'Silent'}
            </span>
          </div>
        </div>

        {isRendering && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FDBA74] flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Rendering video &amp; mixing audio...</span>
              </span>
              <span className="font-mono-tabular text-[#F4F5F7]">{progress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#0E1117] overflow-hidden">
              <div
                style={{ width: `${progress}%` }}
                className="h-full bg-[#F97316] transition-all duration-150"
              />
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-300">
            {error}
          </div>
        )}

        {downloadUrl && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>वीडियो तैयार है! (Render Complete)</span>
            </div>
            <video
              controls
              src={downloadUrl}
              className="w-full max-h-56 rounded bg-black border border-white/[0.08]"
            />
            <a
              href={downloadUrl}
              download="chitracut-reel.webm"
              className="w-full py-2.5 px-4 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Download Video (.webm)</span>
            </a>
          </div>
        )}

        {!downloadUrl && (
          <button
            type="button"
            onClick={startExport}
            disabled={isRendering || project.clips.length === 0}
            className="w-full py-2.5 px-4 rounded-md bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {isRendering ? 'Rendering...' : 'Start Render & Export'}
          </button>
        )}
      </div>
    </div>
  );
}
