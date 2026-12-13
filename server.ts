import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared standard Gemini client (v1)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Gemini 3.5 Transcribe & Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API key missing or invalid. Please verify GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: raw || 'An unexpected server error occurred.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '35mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // 1. AI Reel / Video Storyboard & Motion Generator (gemini-4-hydrogen)
  app.post('/api/ai/generate-reel', async (req: Request, res: Response) => {
    try {
      const { prompt, duration = 15, language = 'hindi', tone = 'energetic' } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Please enter a topic or video prompt.' });
        return;
      }

      const targetSeconds = Math.max(6, Math.min(45, Number(duration) || 15));
      const sceneCount = targetSeconds <= 10 ? 3 : targetSeconds <= 20 ? 4 : 5;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `You are an expert short-form Reels & YouTube Shorts director in India.
Create a complete, punchy ${targetSeconds}-second vertical video reel plan for this prompt: "${prompt.trim()}".
Language preference: ${language === 'hinglish' ? 'Natural Hinglish (Roman Hindi + English)' : language === 'english' ? 'Crisp modern English' : 'Natural spoken Hindi in Devanagari script'}.
Tone: ${tone}.
Generate exactly ${sceneCount} dynamic scenes whose durations sum to roughly ${targetSeconds} seconds.
Also write a cohesive spoken voiceover script ("narrationScript") that fits comfortably inside ${targetSeconds} seconds, and pick a matching music genre and BPM.
For "templateImageKey", choose the best fit from ["temple", "chai", "mountain", "studio", "none"] — use "none" when abstract motion graphics fit better (tech, finance, coding, abstract quotes, fitness, DJ promos) and use a real photo key when travel/heritage/food/minimal studio fits.
For "djEffect", assign "bass-drop", "riser", "whoosh", or "clap" on 1-2 impact scenes and "none" on others.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              narrationScript: { type: Type.STRING },
              voiceStyleDirection: { type: Type.STRING },
              suggestedMusicGenre: {
                type: Type.STRING,
                description: 'One of: desi-lofi, bollywood-trap, reels-pop, gym-phonk, cinematic, tech-pulse',
              },
              suggestedBpm: { type: Type.INTEGER },
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    headline: { type: Type.STRING },
                    subtext: { type: Type.STRING },
                    duration: { type: Type.NUMBER },
                    motion: {
                      type: Type.STRING,
                      description: 'One of: zoom-in, zoom-out, pan-left, pan-right, pulse',
                    },
                    transition: {
                      type: Type.STRING,
                      description: 'One of: crossfade, slide-left, zoom-burst, whip-pan, flash',
                    },
                    visualStyle: {
                      type: Type.STRING,
                      description: 'One of: gradient-orb, radial-beams, geometric-grid, waveform-bars, particle-drift',
                    },
                    templateImageKey: {
                      type: Type.STRING,
                      description: 'One of: temple, chai, mountain, studio, none',
                    },
                    bg1: { type: Type.STRING, description: 'Hex color e.g. #0F172A' },
                    bg2: { type: Type.STRING, description: 'Hex color e.g. #431407' },
                    accent: { type: Type.STRING, description: 'Hex color e.g. #F97316' },
                    djEffect: {
                      type: Type.STRING,
                      description: 'One of: none, bass-drop, riser, whoosh, clap, airhorn, laser',
                    },
                  },
                  required: [
                    'headline',
                    'subtext',
                    'duration',
                    'motion',
                    'transition',
                    'visualStyle',
                    'templateImageKey',
                    'bg1',
                    'bg2',
                    'accent',
                    'djEffect',
                  ],
                },
              },
            },
            required: [
              'title',
              'narrationScript',
              'voiceStyleDirection',
              'suggestedMusicGenre',
              'suggestedBpm',
              'scenes',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Hindi / Hinglish Reel Script Writer (gemini-4-hydrogen)
  app.post('/api/ai/rewrite-hindi-script', async (req: Request, res: Response) => {
    try {
      const { topic, duration = 15, style = 'engaging-hindi' } = req.body ?? {};
      if (!topic || typeof topic !== 'string' || !topic.trim()) {
        res.status(400).json({ error: 'Please enter a topic or draft text.' });
        return;
      }

      const wordBudget = Math.max(15, Math.round((Number(duration) || 15) * 2.2));
      const styleMap: Record<string, string> = {
        'engaging-hindi': 'Natural, high-retention Hindi (Devanagari) for Instagram Reels / YouTube Shorts with a strong 2-second hook.',
        'storyteller': 'Warm, emotional Hindi (Devanagari) storytelling voiceover with poetic pacing.',
        'news-fast': 'Crisp, authoritative Hindi news/tech explainer style.',
        'hinglish-creator': 'Conversational Indian creator Hinglish written in Devanagari + clean English buzzwords.',
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Write a spoken Reels voiceover script of about ${wordBudget} words for: "${topic.trim()}".
Style: ${styleMap[style] || styleMap['engaging-hindi']}.
Return ONLY the spoken lines ready for voice synthesis (no stage directions, no markdown, no speaker labels).`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ script: (response.text ?? '').trim() });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Hindi & Indian Voiceover TTS (gemini-3.8-flash-lite-tts / gemini-3.8-flash-tts via v1beta)
  app.post('/api/ai/hindi-voice', async (req: Request, res: Response) => {
    try {
      const {
        text,
        voice = 'Kore',
        style = 'Energetic, natural Indian Reels narrator speaking Hindi clearly',
        language = 'hi-IN',
        expressive = false,
      } = req.body ?? {};

      if (!text || typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'Voiceover text is required.' });
        return;
      }

      const validVoices = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
      const chosenVoice = validVoices.includes(voice) ? voice : 'Kore';
      const modelName = expressive ? 'gemini-3.8-flash-tts' : 'gemini-3.8-flash-lite-tts';

      const interaction = await audioAi.interactions.create({
        model: modelName,
        input: [
          {
            type: 'text',
            text: text.trim(),
            annotations: [
              {
                type: 'speech_metadata',
                style: String(style).slice(0, 160),
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: language === 'en-IN' ? 'en-IN' : 'hi-IN',
              voice: chosenVoice,
            },
          ],
        },
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'TTS model returned no audio output.' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Automatic Subtitles (gemini-3.5-transcribe for audio + gemini-4-hydrogen for timed Reels cues)
  app.post('/api/ai/auto-subtitles', async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType = 'audio/wav', scriptText, totalDuration = 15 } = req.body ?? {};

      let transcript = typeof scriptText === 'string' ? scriptText.trim() : '';

      // If audio is provided, transcribe it with gemini-3.5-transcribe first!
      if (audioBase64 && typeof audioBase64 === 'string') {
        const cleanBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
        const transcribeInteraction = await audioAi.interactions.create({
          model: 'gemini-3.5-transcribe',
          input: [
            {
              type: 'audio',
              data: cleanBase64,
              mime_type: mimeType,
            },
            {
              type: 'text',
              text: 'Transcribe all spoken words accurately in their original language (Hindi Devanagari or English). Return only the transcript text.',
            },
          ],
        });
        const transcribed = (transcribeInteraction.output_text ?? '').trim();
        if (transcribed) {
          transcript = transcribed;
        }
      }

      if (!transcript) {
        res.status(400).json({ error: 'Provide either voiceover/video audio or script text to generate subtitles.' });
        return;
      }

      const durationNum = Math.max(3, Math.min(180, Number(totalDuration) || 15));

      const alignmentResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Break this spoken script into short, punchy Reels/Shorts subtitle captions (2 to 5 words each) timed evenly and naturally across ${durationNum.toFixed(1)} seconds.
Spoken transcript:
"${transcript}"

Rules:
- Keep original language/script (Hindi Devanagari or English).
- Start from 0.1s and never exceed ${durationNum.toFixed(1)}s.
- Each cue must have startTime < endTime and non-overlapping sequential timestamps.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cues: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    startTime: { type: Type.NUMBER },
                    endTime: { type: Type.NUMBER },
                    text: { type: Type.STRING },
                  },
                  required: ['startTime', 'endTime', 'text'],
                },
              },
            },
            required: ['cues'],
          },
        },
      });

      const parsed = JSON.parse((alignmentResponse.text ?? '{"cues":[]}').trim());
      res.json({
        transcript,
        cues: Array.isArray(parsed.cues) ? parsed.cues : [],
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. AI Vision Subject & Background Analysis for Background Removal (gemini-4-hydrogen)
  app.post('/api/ai/analyze-background', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType = 'image/jpeg' } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Image data is required.' });
        return;
      }
      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: `Analyze this image for foreground subject extraction / background removal.
Return the tight bounding box of the primary foreground subject(s) in normalized 0-1000 coordinates (ymin, xmin, ymax, xmax), the two most dominant background hex colors near the image edges, whether the background is relatively uniform ("uniform") or textured/complex ("complex"), and a recommended color keying tolerance (between 18 and 65).`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subjectLabel: { type: Type.STRING },
              ymin: { type: Type.INTEGER },
              xmin: { type: Type.INTEGER },
              ymax: { type: Type.INTEGER },
              xmax: { type: Type.INTEGER },
              dominantBgHex: { type: Type.STRING },
              secondaryBgHex: { type: Type.STRING },
              backgroundType: { type: Type.STRING },
              recommendedTolerance: { type: Type.INTEGER },
            },
            required: [
              'subjectLabel',
              'ymin',
              'xmin',
              'ymax',
              'xmax',
              'dominantBgHex',
              'secondaryBgHex',
              'backgroundType',
              'recommendedTolerance',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ChitraCut Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
