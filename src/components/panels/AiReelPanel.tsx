import { useState } from 'react';
import { Loader2, Sparkles, Wand2 } from 'lucide-react';
import { TEMPLATE_IMAGES } from '../../data/presets';
import {
  AiVisualStyle,
  DjEffectType,
  DjMarker,
  MotionEffect,
  MusicGenre,
  ReelProject,
  TransitionType,
  VisualClip,
} from '../../types/studio';

interface AiReelPanelProps {
  project: ReelProject;
  onApplyProjectUpdate: (updater: (prev: ReelProject) => ReelProject) => void;
}

const SAMPLE_PROMPTS = [
  {
    label: 'सुबह की मोटिवेशन',
    prompt: 'सुबह जल्दी उठने के 3 फायदे जो आपकी ज़िंदगी बदल देंगे — ऊर्जावान मोटिवेशनल रील',
  },
  {
    label: 'कुल्हड़ चाय वाइब्स',
    prompt: 'बारिश की शाम, गरमा-गरम कुल्हड़ चाय और दोस्तों की बातें — देसी नॉस्टैल्जिया रील',
  },
  {
    label: 'टेक टिप्स 2026',
    prompt: '3 स्मार्ट AI ट्रिक्स जो आपका रोज़ का 2 घंटा बचाएंगी — तेज़ टेक शॉर्ट्स',
  },
  {
    label: 'जिम ट्रांसफॉर्मेशन',
    prompt: 'कोई बहाना नहीं, हर दिन 1% बेहतर — हाई एनर्जी जिम मोटिवेशन रील',
  },
];

export function AiReelPanel({ project, onApplyProjectUpdate }: AiReelPanelProps) {
  const [prompt, setPrompt] = useState(
    'सुबह की ताज़गी, पहाड़ों का सफ़र और खुद से एक वादा — मोटिवेशनल हिंदी रील'
  );
  const [duration, setDuration] = useState<number>(15);
  const [language, setLanguage] = useState<'hindi' | 'hinglish' | 'english'>('hindi');
  const [tone, setTone] = useState<'energetic' | 'storytelling' | 'motivational' | 'hype'>('energetic');
  const [autoVoice, setAutoVoice] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError('कृपया वीडियो का विषय लिखें।');
      return;
    }

    setError(null);
    setIsGenerating(true);
    setStatusNote('AI स्टोरीबोर्ड और सीन्स तैयार हो रहे हैं...');

    try {
      const reelRes = await fetch('/api/ai/generate-reel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, duration, language, tone }),
      });
      const reelData = await reelRes.json();
      if (!reelRes.ok) {
        throw new Error(reelData.error || 'Failed to generate AI reel.');
      }

      const rawScenes = Array.isArray(reelData.scenes) ? reelData.scenes : [];
      const clips: VisualClip[] = [];
      const djMarkers: DjMarker[] = [];
      let runningTime = 0;

      rawScenes.forEach((sc: Record<string, unknown>, idx: number) => {
        const dur = Math.max(1.5, Math.min(10, Number(sc.duration) || 3.5));
        const imgKey = String(sc.templateImageKey || 'none');
        const matchedTemplate = TEMPLATE_IMAGES[imgKey];

        clips.push({
          id: `ai-clip-${Date.now()}-${idx}`,
          kind: matchedTemplate ? 'photo' : 'ai-scene',
          title: String(sc.headline || `Scene ${idx + 1}`).slice(0, 26),
          duration: dur,
          src: matchedTemplate ? matchedTemplate.src : undefined,
          motion: (String(sc.motion || 'zoom-in') as MotionEffect) || 'zoom-in',
          transition: (String(sc.transition || 'crossfade') as TransitionType) || 'crossfade',
          filter: matchedTemplate ? 'warm-cinema' : 'none',
          speed: 1,
          headline: String(sc.headline || ''),
          subtext: String(sc.subtext || ''),
          visualStyle: (String(sc.visualStyle || 'gradient-orb') as AiVisualStyle) || 'gradient-orb',
          palette: {
            bg1: String(sc.bg1 || '#0F172A'),
            bg2: String(sc.bg2 || '#431407'),
            accent: String(sc.accent || '#F97316'),
          },
        });

        const fx = String(sc.djEffect || 'none');
        if (fx !== 'none') {
          djMarkers.push({
            id: `ai-dj-${Date.now()}-${idx}`,
            effect: fx as DjEffectType,
            label: fx.replace('-', ' '),
            time: Number(runningTime.toFixed(2)),
            volume: 0.78,
          });
        }
        runningTime += dur;
      });

      const narrationScript = String(reelData.narrationScript || '').trim();
      let audioDataUrl: string | null = null;
      let voDuration = 0;

      if (autoVoice && narrationScript) {
        setStatusNote('Hindi Voiceover और Audio तैयार हो रहा है...');
        const voiceRes = await fetch('/api/ai/hindi-voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: narrationScript,
            voice: project.voiceover.voice || 'Kore',
            style: String(reelData.voiceStyleDirection || 'Energetic Hindi Reels narrator'),
            language: language === 'english' ? 'en-IN' : 'hi-IN',
          }),
        });
        const voiceData = await voiceRes.json();
        if (voiceRes.ok && voiceData.audioBase64) {
          audioDataUrl = `data:${voiceData.mimeType || 'audio/wav'};base64,${voiceData.audioBase64}`;
          voDuration = Math.max(2, runningTime - 0.5);
        }
      }

      setStatusNote('Automatic Subtitles सिंक किए जा रहे हैं...');
      const subRes = await fetch('/api/ai/auto-subtitles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scriptText: narrationScript || prompt,
          totalDuration: runningTime || duration,
        }),
      });
      const subData = await subRes.json();
      const cues = Array.isArray(subData.cues)
        ? subData.cues.map((c: { startTime: number; endTime: number; text: string }, i: number) => ({
            id: `ai-sub-${Date.now()}-${i}`,
            startTime: Number(c.startTime) || 0,
            endTime: Number(c.endTime) || 2,
            text: String(c.text || ''),
          }))
        : [];

      const genre = (String(reelData.suggestedMusicGenre || 'desi-lofi') as MusicGenre) || 'desi-lofi';
      const bpm = Math.max(70, Math.min(160, Number(reelData.suggestedBpm) || 105));

      onApplyProjectUpdate((prev) => ({
        ...prev,
        title: String(reelData.title || prev.title),
        clips: clips.length > 0 ? clips : prev.clips,
        subtitles: cues.length > 0 ? cues : prev.subtitles,
        djMarkers,
        voiceover: {
          ...prev.voiceover,
          script: narrationScript || prev.voiceover.script,
          audioDataUrl: audioDataUrl ?? prev.voiceover.audioDataUrl,
          duration: voDuration || prev.voiceover.duration,
        },
        music: {
          id: `music-${Date.now()}`,
          title: genre.replace('-', ' '),
          source: 'synthesized',
          genre,
          bpm,
          volume: 0.52,
          bassBoost: 3,
          echoMix: 0.12,
          autoDuck: true,
        },
      }));

      setStatusNote(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while building your AI reel.');
      setStatusNote(null);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-base font-semibold text-[#F4F5F7]">
          AI से वीडियो बनाएं
        </h2>
        <p className="mt-1 text-xs text-[#9BA1AE] leading-relaxed">
          अपना आइडिया लिखें — AI अपने आप सीन्स, मोशन ग्राफ़िक्स, Hindi Voice, Subtitles और Music तैयार करेगा।
        </p>
      </div>

      {/* Quick Prompts */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-[#9BA1AE]">क्विक आइडियाज़ (Quick Prompts)</span>
        <div className="grid grid-cols-2 gap-2">
          {SAMPLE_PROMPTS.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setPrompt(item.prompt)}
              className="text-left px-3 py-2 text-xs text-[#E2E6EE] bg-[#181C24] hover:bg-[#202633] border border-white/[0.08] rounded-md transition-colors truncate cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Topic Prompt */}
      <div className="space-y-2">
        <label htmlFor="ai-reel-prompt" className="block text-xs font-medium text-[#E2E6EE]">
          वीडियो का विषय / Prompt
        </label>
        <textarea
          id="ai-reel-prompt"
          rows={3}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="उदाहरण: दिवाली सेल ऑफर के लिए दमदार रील बनाएं..."
          className="w-full rounded-md bg-[#0E1117] border border-white/[0.1] px-3 py-2.5 text-sm text-[#F4F5F7] placeholder:text-[#5E6575] focus:outline-none focus:border-[#F97316]"
        />
      </div>

      {/* Duration & Language */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[#9BA1AE]">लंबाई (Duration)</span>
          <div className="flex items-center gap-1 p-1 bg-[#0E1117] border border-white/[0.08] rounded-md">
            {[10, 15, 25].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setDuration(sec)}
                className={`flex-1 py-1.5 text-xs font-mono-tabular font-medium rounded transition-colors cursor-pointer ${
                  duration === sec
                    ? 'bg-[#222733] text-[#F4F5F7]'
                    : 'text-[#9BA1AE] hover:text-[#F4F5F7]'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="ai-lang" className="block text-xs font-medium text-[#9BA1AE]">
            भाषा (Language)
          </label>
          <select
            id="ai-lang"
            value={language}
            onChange={(e) => setLanguage(e.target.value as 'hindi' | 'hinglish' | 'english')}
            className="w-full h-[38px] rounded-md bg-[#0E1117] border border-white/[0.1] px-2.5 text-xs text-[#F4F5F7] focus:outline-none focus:border-[#F97316]"
          >
            <option value="hindi">हिंदी (Hindi)</option>
            <option value="hinglish">हिंग्लिश (Hinglish)</option>
            <option value="english">English (India)</option>
          </select>
        </div>
      </div>

      {/* Tone */}
      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-[#9BA1AE]">वीडियो टोन (Vibe)</span>
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { id: 'energetic', label: 'Energetic Reel' },
            { id: 'storytelling', label: 'Storytelling' },
            { id: 'motivational', label: 'Motivational' },
            { id: 'hype', label: 'DJ Hype / Promo' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTone(t.id as typeof tone)}
              className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                tone === t.id
                  ? 'bg-[#F97316]/15 border-[#F97316] text-[#FDBA74]'
                  : 'bg-[#181C24] border-white/[0.08] text-[#9BA1AE] hover:text-[#F4F5F7]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Auto Hindi Voice Toggle */}
      <label className="flex items-center justify-between p-3 rounded-md bg-[#181C24] border border-white/[0.08] cursor-pointer">
        <div>
          <span className="block text-xs font-medium text-[#F4F5F7]">
            Auto Hindi Voice + Subtitles
          </span>
          <span className="block text-[11px] text-[#9BA1AE]">
            AI आवाज़ और टाइम-सिंक्ड कैप्शन साथ में जोड़ें
          </span>
        </div>
        <input
          type="checkbox"
          checked={autoVoice}
          onChange={(e) => setAutoVoice(e.target.checked)}
          className="h-4 w-4 accent-[#F97316]"
        />
      </label>

      {error && (
        <div className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      {statusNote && (
        <div className="p-3 rounded-md bg-[#F97316]/10 border border-[#F97316]/30 text-xs text-[#FDBA74] flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>{statusNote}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleGenerate}
        disabled={isGenerating}
        className="w-full py-2.5 px-4 rounded-md bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        {isGenerating ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>AI Reel बन रही है...</span>
          </>
        ) : (
          <>
            <Wand2 className="w-4 h-4" />
            <span>AI Video बनाएं</span>
          </>
        )}
      </button>

      <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-[#9BA1AE]">
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#F97316]" />
          <span>वर्तमान सीन्स: {project.clips.length}</span>
        </span>
        <span className="font-mono-tabular">
          {project.clips.reduce((a, b) => a + b.duration, 0).toFixed(1)}s
        </span>
      </div>
    </div>
  );
}
