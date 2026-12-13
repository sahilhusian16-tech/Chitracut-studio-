import { useRef, useState } from 'react';
import { Captions, Loader2, Mic, Plus, Sparkles, Square, Trash2, Upload, Volume2 } from 'lucide-react';
import { VOICE_PERSONAS } from '../../data/presets';
import { getTotalDuration } from '../../lib/canvasRenderer';
import { ReelProject, SubtitleCue, SubtitleStylePreset, VoicePersona } from '../../types/studio';

interface VoiceSubtitlesPanelProps {
  project: ReelProject;
  onUpdateProject: (updater: (prev: ReelProject) => ReelProject) => void;
}

export function VoiceSubtitlesPanel({ project, onUpdateProject }: VoiceSubtitlesPanelProps) {
  const [voiceStyle, setVoiceStyle] = useState('Energetic, crisp Indian Reels creator speaking natural Hindi');
  const [language, setLanguage] = useState<'hi-IN' | 'en-IN'>('hi-IN');
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [isWritingScript, setIsWritingScript] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isRecordingMic, setIsRecordingMic] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioFileRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);

  const totalDur = Math.max(4, getTotalDuration(project.clips));

  const decodeDuration = async (dataUrl: string): Promise<number> => {
    try {
      const ctx = new AudioContext();
      const res = await fetch(dataUrl);
      const buf = await ctx.decodeAudioData(await res.arrayBuffer());
      await ctx.close();
      return Number(buf.duration.toFixed(2));
    } catch {
      return totalDur;
    }
  };

  const handleWriteScript = async () => {
    setError(null);
    setIsWritingScript(true);
    try {
      const res = await fetch('/api/ai/rewrite-hindi-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: project.voiceover.script || project.title,
          duration: totalDur,
          style: 'engaging-hindi',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to write Hindi script.');
      onUpdateProject((prev) => ({
        ...prev,
        voiceover: { ...prev.voiceover, script: data.script },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Script generation failed.');
    } finally {
      setIsWritingScript(false);
    }
  };

  const handleGenerateVoice = async () => {
    if (!project.voiceover.script.trim()) {
      setError('कृपया Voiceover के लिए स्क्रिप्ट लिखें।');
      return;
    }
    setError(null);
    setIsGeneratingVoice(true);
    try {
      const res = await fetch('/api/ai/hindi-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: project.voiceover.script,
          voice: project.voiceover.voice,
          style: voiceStyle,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Voice generation failed.');

      const dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      const audioDur = await decodeDuration(dataUrl);

      onUpdateProject((prev) => ({
        ...prev,
        voiceover: {
          ...prev.voiceover,
          audioDataUrl: dataUrl,
          duration: audioDur,
          label: `Hindi AI (${prev.voiceover.voice})`,
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Voice generation failed.');
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const handleAutoSubtitles = async (mode: 'transcribe' | 'script') => {
    setError(null);
    setIsTranscribing(true);
    try {
      let audioBase64: string | undefined;
      let mimeType = 'audio/wav';

      if (mode === 'transcribe' && project.voiceover.audioDataUrl) {
        const parts = project.voiceover.audioDataUrl.split(',');
        audioBase64 = parts[1];
        const mimeMatch = project.voiceover.audioDataUrl.match(/data:([^;]+);/);
        if (mimeMatch) mimeType = mimeMatch[1];
      }

      const res = await fetch('/api/ai/auto-subtitles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          scriptText: project.voiceover.script,
          totalDuration: project.voiceover.duration || totalDur,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Subtitle generation failed.');

      const cues: SubtitleCue[] = (data.cues || []).map(
        (c: { startTime: number; endTime: number; text: string }, i: number) => ({
          id: `sub-${Date.now()}-${i}`,
          startTime: Number(c.startTime) || 0,
          endTime: Number(c.endTime) || 2,
          text: String(c.text || ''),
        })
      );

      onUpdateProject((prev) => ({
        ...prev,
        subtitles: cues,
        subtitleSettings: { ...prev.subtitleSettings, enabled: true },
        voiceover: data.transcript
          ? { ...prev.voiceover, script: data.transcript }
          : prev.voiceover,
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto subtitles failed.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleUploadAudio = async (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const dur = await decodeDuration(dataUrl);
      onUpdateProject((prev) => ({
        ...prev,
        voiceover: {
          ...prev.voiceover,
          audioDataUrl: dataUrl,
          duration: dur,
          label: file.name.slice(0, 20),
        },
      }));
    };
    reader.readAsDataURL(file);
  };

  const toggleMicRecording = async () => {
    if (isRecordingMic && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingMic(false);
      return;
    }
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = String(reader.result || '');
          const dur = await decodeDuration(dataUrl);
          onUpdateProject((prev) => ({
            ...prev,
            voiceover: {
              ...prev.voiceover,
              audioDataUrl: dataUrl,
              duration: dur,
              label: 'Mic Recording',
            },
          }));
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingMic(true);
    } catch {
      setError('Microphone permission is required to record voice.');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-base font-semibold text-[#F4F5F7]">
          Hindi Voice &amp; Automatic Subtitles
        </h2>
        <p className="mt-1 text-xs text-[#9BA1AE] leading-relaxed">
          AI से नेचुरल हिंदी आवाज़ लगाएं या ऑडियो से ऑटोमैटिक सबटाइटल बनाएं।
        </p>
      </div>

      {/* Voice Script */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label htmlFor="vo-script" className="text-xs font-medium text-[#E2E6EE]">
            Hindi / Hinglish स्क्रिप्ट
          </label>
          <button
            type="button"
            onClick={handleWriteScript}
            disabled={isWritingScript}
            className="text-[11px] font-medium text-[#FB923C] hover:text-[#FDBA74] flex items-center gap-1 cursor-pointer"
          >
            {isWritingScript ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            <span>AI से स्क्रिप्ट लिखें</span>
          </button>
        </div>
        <textarea
          id="vo-script"
          rows={3}
          value={project.voiceover.script}
          onChange={(e) =>
            onUpdateProject((prev) => ({
              ...prev,
              voiceover: { ...prev.voiceover, script: e.target.value },
            }))
          }
          placeholder="यहाँ हिंदी या हिंग्लिश डायलॉग लिखें..."
          className="w-full rounded-md bg-[#0E1117] border border-white/[0.1] px-3 py-2 text-xs text-[#F4F5F7] focus:outline-none focus:border-[#F97316]"
        />
      </div>

      {/* Voice Persona & Style */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label className="text-[11px] text-[#9BA1AE]">Voice Persona</label>
          <select
            value={project.voiceover.voice}
            onChange={(e) =>
              onUpdateProject((prev) => ({
                ...prev,
                voiceover: { ...prev.voiceover, voice: e.target.value as VoicePersona },
              }))
            }
            className="w-full h-8 rounded bg-[#0E1117] border border-white/[0.1] px-2 text-xs text-[#F4F5F7]"
          >
            {VOICE_PERSONAS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} — {v.roleEn}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] text-[#9BA1AE]">Delivery Style</label>
          <select
            value={voiceStyle}
            onChange={(e) => setVoiceStyle(e.target.value)}
            className="w-full h-8 rounded bg-[#0E1117] border border-white/[0.1] px-2 text-xs text-[#F4F5F7]"
          >
            <option value="Energetic, crisp Indian Reels creator speaking natural Hindi">
              Energetic Creator
            </option>
            <option value="Warm, emotional Hindi storyteller with gentle pauses">
              Storyteller
            </option>
            <option value="Fast-paced, punchy Hindi breaking news anchor">News / Facts</option>
            <option value="Bold, dramatic cinematic trailer narrator in Hindi">
              Cinematic Dramatic
            </option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setLanguage('hi-IN')}
          className={`py-1.5 text-xs rounded border cursor-pointer ${
            language === 'hi-IN'
              ? 'bg-[#F97316]/15 border-[#F97316] text-[#FDBA74]'
              : 'bg-[#181C24] border-white/[0.08] text-[#9BA1AE]'
          }`}
        >
          हिंदी (hi-IN)
        </button>
        <button
          type="button"
          onClick={() => setLanguage('en-IN')}
          className={`py-1.5 text-xs rounded border cursor-pointer ${
            language === 'en-IN'
              ? 'bg-[#F97316]/15 border-[#F97316] text-[#FDBA74]'
              : 'bg-[#181C24] border-white/[0.08] text-[#9BA1AE]'
          }`}
        >
          Indian English
        </button>
      </div>

      {/* Generate Voice + Mic + Upload */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleGenerateVoice}
          disabled={isGeneratingVoice}
          className="flex-1 py-2.5 px-3 rounded-md bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {isGeneratingVoice ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Volume2 className="w-3.5 h-3.5" />
          )}
          <span>{isGeneratingVoice ? 'आवाज़ बन रही है...' : 'Hindi Voice लगाएं'}</span>
        </button>

        <button
          type="button"
          onClick={toggleMicRecording}
          title={isRecordingMic ? 'Stop Recording' : 'Record Mic'}
          className={`p-2.5 rounded-md border transition-colors cursor-pointer ${
            isRecordingMic
              ? 'bg-red-600 border-red-500 text-white'
              : 'bg-[#181C24] border-white/[0.1] text-[#E2E6EE] hover:bg-[#232936]'
          }`}
        >
          {isRecordingMic ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>

        <input
          ref={audioFileRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            void handleUploadAudio(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => audioFileRef.current?.click()}
          title="Upload Voice File"
          className="p-2.5 rounded-md bg-[#181C24] border border-white/[0.1] text-[#E2E6EE] hover:bg-[#232936] cursor-pointer"
        >
          <Upload className="w-4 h-4" />
        </button>
      </div>

      {project.voiceover.audioDataUrl && (
        <div className="p-2.5 rounded-md bg-[#181C24] border border-white/[0.08] space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#E2E6EE] font-medium">{project.voiceover.label}</span>
            <span className="font-mono-tabular text-[#9BA1AE]">
              {project.voiceover.duration.toFixed(1)}s
            </span>
          </div>
          <audio controls src={project.voiceover.audioDataUrl} className="w-full h-8" />
        </div>
      )}

      {error && (
        <div className="p-2.5 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Automatic Subtitles Section */}
      <div className="pt-4 border-t border-white/[0.08] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#F4F5F7] flex items-center gap-1.5">
            <Captions className="w-4 h-4 text-[#F97316]" />
            <span>Automatic Subtitles</span>
          </span>
          <label className="flex items-center gap-1.5 text-[11px] text-[#9BA1AE] cursor-pointer">
            <input
              type="checkbox"
              checked={project.subtitleSettings.enabled}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  subtitleSettings: { ...prev.subtitleSettings, enabled: e.target.checked },
                }))
              }
              className="accent-[#F97316]"
            />
            <span>Show</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleAutoSubtitles('transcribe')}
            disabled={isTranscribing}
            className="py-2 px-2.5 rounded-md bg-[#181C24] hover:bg-[#232936] border border-white/[0.1] text-[11px] font-medium text-[#F4F5F7] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isTranscribing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            <span>Audio से Subtitles</span>
          </button>
          <button
            type="button"
            onClick={() => handleAutoSubtitles('script')}
            disabled={isTranscribing}
            className="py-2 px-2.5 rounded-md bg-[#181C24] hover:bg-[#232936] border border-white/[0.1] text-[11px] font-medium text-[#F4F5F7] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span>Script से Sync करें</span>
          </button>
        </div>

        {/* Subtitle Style & Position */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label className="text-[11px] text-[#9BA1AE]">Caption Style</label>
            <select
              value={project.subtitleSettings.style}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  subtitleSettings: {
                    ...prev.subtitleSettings,
                    style: e.target.value as SubtitleStylePreset,
                  },
                }))
              }
              className="w-full h-8 rounded bg-[#0E1117] border border-white/[0.1] px-2 text-xs text-[#F4F5F7]"
            >
              <option value="hormozi-pop">Viral Creator Pop</option>
              <option value="saffron-highlight">Saffron Box Tag</option>
              <option value="bold-cinema">Bold Yellow Strip</option>
              <option value="karaoke-glow">Karaoke Highlight</option>
              <option value="minimal-clean">Minimal Clean</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-[#9BA1AE]">Position</label>
            <select
              value={project.subtitleSettings.position}
              onChange={(e) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  subtitleSettings: {
                    ...prev.subtitleSettings,
                    position: e.target.value as 'bottom' | 'center' | 'top',
                  },
                }))
              }
              className="w-full h-8 rounded bg-[#0E1117] border border-white/[0.1] px-2 text-xs text-[#F4F5F7]"
            >
              <option value="bottom">Bottom Safe</option>
              <option value="center">Center Focus</option>
              <option value="top">Top Headline</option>
            </select>
          </div>
        </div>

        {/* Inline Cue Editor */}
        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
          {project.subtitles.map((cue) => (
            <div
              key={cue.id}
              className="flex items-center gap-1.5 p-1.5 rounded bg-[#0E1117] border border-white/[0.08]"
            >
              <span className="font-mono-tabular text-[10px] text-[#9BA1AE] w-14 shrink-0">
                {cue.startTime.toFixed(1)}-{cue.endTime.toFixed(1)}s
              </span>
              <input
                type="text"
                value={cue.text}
                onChange={(e) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    subtitles: prev.subtitles.map((s) =>
                      s.id === cue.id ? { ...s, text: e.target.value } : s
                    ),
                  }))
                }
                className="flex-1 bg-transparent text-xs text-[#F4F5F7] focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    subtitles: prev.subtitles.filter((s) => s.id !== cue.id),
                  }))
                }
                className="p-1 text-[#9BA1AE] hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() =>
            onUpdateProject((prev) => {
              const lastEnd = prev.subtitles[prev.subtitles.length - 1]?.endTime ?? 0;
              return {
                ...prev,
                subtitles: [
                  ...prev.subtitles,
                  {
                    id: `sub-${Date.now()}`,
                    startTime: Number((lastEnd + 0.1).toFixed(1)),
                    endTime: Number((lastEnd + 2.1).toFixed(1)),
                    text: 'नया सबटाइटल यहाँ लिखें',
                  },
                ],
              };
            })
          }
          className="w-full py-1.5 rounded border border-dashed border-white/[0.15] text-xs text-[#9BA1AE] hover:text-white flex items-center justify-center gap-1 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Subtitle Line</span>
        </button>
      </div>
    </div>
  );
}
