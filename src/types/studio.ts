export type AspectRatio = '9:16' | '1:1' | '16:9';

export type StudioTab = 'ai-reel' | 'media' | 'voice-subs' | 'music-dj' | 'bg-studio';

export type MotionEffect = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right' | 'pulse' | 'none';

export type TransitionType = 'crossfade' | 'slide-left' | 'zoom-burst' | 'whip-pan' | 'flash' | 'none';

export type ColorFilter = 'none' | 'warm-cinema' | 'teal-orange' | 'noir-bw' | 'vivid-pop' | 'vintage-film';

export type AiVisualStyle =
  | 'gradient-orb'
  | 'radial-beams'
  | 'geometric-grid'
  | 'waveform-bars'
  | 'particle-drift';

export type ClipKind = 'photo' | 'video' | 'ai-scene';

export interface VisualClip {
  id: string;
  kind: ClipKind;
  title: string;
  duration: number;
  src?: string;
  overlayCutoutSrc?: string;
  motion: MotionEffect;
  transition: TransitionType;
  filter: ColorFilter;
  speed: number;
  headline?: string;
  subtext?: string;
  visualStyle?: AiVisualStyle;
  palette?: {
    bg1: string;
    bg2: string;
    accent: string;
  };
}

export interface SubtitleCue {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
}

export type SubtitleStylePreset =
  | 'hormozi-pop'
  | 'saffron-highlight'
  | 'minimal-clean'
  | 'bold-cinema'
  | 'karaoke-glow';

export interface SubtitleSettings {
  enabled: boolean;
  style: SubtitleStylePreset;
  position: 'bottom' | 'center' | 'top';
  fontSize: number;
}

export type VoicePersona = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export interface VoiceoverTrack {
  id: string;
  label: string;
  script: string;
  voice: VoicePersona;
  audioDataUrl: string | null;
  duration: number;
  volume: number;
  offset: number;
}

export type MusicGenre =
  | 'desi-lofi'
  | 'bollywood-trap'
  | 'reels-pop'
  | 'gym-phonk'
  | 'cinematic'
  | 'tech-pulse';

export interface MusicTrack {
  id: string;
  title: string;
  source: 'synthesized' | 'uploaded';
  genre: MusicGenre;
  bpm: number;
  volume: number;
  bassBoost: number; // 0 to 12 dB
  echoMix: number; // 0 to 0.7
  autoDuck: boolean;
  customDataUrl?: string | null;
}

export type DjEffectType =
  | 'airhorn'
  | 'bass-drop'
  | 'vinyl-scratch'
  | 'riser'
  | 'laser'
  | 'whoosh'
  | 'clap'
  | 'tape-stop';

export interface DjMarker {
  id: string;
  effect: DjEffectType;
  label: string;
  time: number;
  volume: number;
}

export interface ReelProject {
  title: string;
  aspectRatio: AspectRatio;
  clips: VisualClip[];
  subtitles: SubtitleCue[];
  subtitleSettings: SubtitleSettings;
  voiceover: VoiceoverTrack;
  music: MusicTrack | null;
  djMarkers: DjMarker[];
  showSafeZones: boolean;
}
