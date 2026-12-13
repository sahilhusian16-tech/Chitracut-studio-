import { DjEffectType, MusicGenre, ReelProject, VoicePersona } from '../types/studio';

export const TEMPLATE_IMAGES: Record<string, { label: string; src: string }> = {
  temple: {
    label: 'Golden Heritage Arches',
    src: '/src/assets/images/reel_temple_golden_1797145872496.jpg',
  },
  chai: {
    label: 'Kulhad Masala Chai',
    src: '/src/assets/images/reel_street_chai_1797145873862.jpg',
  },
  mountain: {
    label: 'Himalayan Dawn Mist',
    src: '/src/assets/images/reel_mountain_mist_1797145874907.jpg',
  },
  studio: {
    label: 'Minimal Concrete Gallery',
    src: '/src/assets/images/reel_studio_minimal_1797145876078.jpg',
  },
};

export const VOICE_PERSONAS: Array<{
  id: VoicePersona;
  name: string;
  roleHindi: string;
  roleEn: string;
}> = [
  { id: 'Kore', name: 'Kore', roleHindi: 'संतुलित और स्पष्ट (महिला)', roleEn: 'Warm Female Creator' },
  { id: 'Zephyr', name: 'Zephyr', roleHindi: 'तेज़ और ऊर्जावान (महिला)', roleEn: 'Bright Energetic Female' },
  { id: 'Puck', name: 'Puck', roleHindi: 'युवा रील्स होस्ट (पुरुष)', roleEn: 'Youthful Male Host' },
  { id: 'Charon', name: 'Charon', roleHindi: 'गहरी सिनेमैटिक आवाज़', roleEn: 'Deep Storyteller Male' },
  { id: 'Fenrir', name: 'Fenrir', roleHindi: 'दमदार हाइप / न्यूज़', roleEn: 'Bold Hype Narrator' },
];

export const MUSIC_GENRES: Array<{
  id: MusicGenre;
  name: string;
  labelHi: string;
  defaultBpm: number;
}> = [
  { id: 'desi-lofi', name: 'Desi Lo-Fi Chill', labelHi: 'सॉफ्ट लो-फाई बीट', defaultBpm: 84 },
  { id: 'bollywood-trap', name: 'Desi Trap 808', labelHi: 'हैवी बेस ट्रैप', defaultBpm: 128 },
  { id: 'reels-pop', name: 'Upbeat Reels Pop', labelHi: 'ट्रेंडिंग पॉप', defaultBpm: 118 },
  { id: 'gym-phonk', name: 'Phonk Motivation', labelHi: 'पंप वर्कआउट', defaultBpm: 136 },
  { id: 'cinematic', name: 'Cinematic Rise', labelHi: 'सिनेमैटिक ड्रामा', defaultBpm: 92 },
  { id: 'tech-pulse', name: 'Tech Synth Pulse', labelHi: 'टेक पल्स', defaultBpm: 122 },
];

export const DJ_EFFECTS: Array<{
  id: DjEffectType;
  label: string;
  labelHi: string;
  duration: number;
}> = [
  { id: 'bass-drop', label: '808 Bass Drop', labelHi: 'बेस ड्रॉप', duration: 1.4 },
  { id: 'airhorn', label: 'DJ Airhorn', labelHi: 'डीजे हॉर्न', duration: 1.1 },
  { id: 'vinyl-scratch', label: 'Vinyl Scratch', labelHi: 'स्क्रैच', duration: 0.7 },
  { id: 'riser', label: 'Tension Riser', labelHi: 'राइज़र', duration: 1.8 },
  { id: 'whoosh', label: 'Whip Whoosh', labelHi: 'वूश ट्रांज़िशन', duration: 0.55 },
  { id: 'laser', label: 'Synth Laser', labelHi: 'लेज़र ज़ैप', duration: 0.5 },
  { id: 'clap', label: 'Stadium Clap', labelHi: 'क्लैप हिट', duration: 0.8 },
  { id: 'tape-stop', label: 'Tape Stop', labelHi: 'टेप स्टॉप', duration: 0.9 },
];

export const INITIAL_PROJECT: ReelProject = {
  title: 'सुबह का सफ़र · Morning Heritage Reel',
  aspectRatio: '9:16',
  showSafeZones: false,
  clips: [
    {
      id: 'clip-1',
      kind: 'photo',
      title: 'Himalayan Dawn',
      duration: 3.5,
      src: TEMPLATE_IMAGES.mountain.src,
      motion: 'zoom-in',
      transition: 'crossfade',
      filter: 'warm-cinema',
      speed: 1,
      headline: 'सुबह की पहली किरण',
      subtext: 'जहाँ सुकून मिलता है',
    },
    {
      id: 'clip-2',
      kind: 'photo',
      title: 'Golden Heritage',
      duration: 3.5,
      src: TEMPLATE_IMAGES.temple.src,
      motion: 'pan-right',
      transition: 'zoom-burst',
      filter: 'vivid-pop',
      speed: 1,
      headline: 'हज़ारों साल की कहानी',
      subtext: 'हर पत्थर में इतिहास',
    },
    {
      id: 'clip-3',
      kind: 'photo',
      title: 'Kulhad Chai',
      duration: 3.5,
      src: TEMPLATE_IMAGES.chai.src,
      motion: 'zoom-out',
      transition: 'whip-pan',
      filter: 'warm-cinema',
      speed: 1,
      headline: 'और एक गरमा-गरम कुल्हड़ चाय',
      subtext: 'सफ़र का असली मज़ा',
    },
    {
      id: 'clip-4',
      kind: 'ai-scene',
      title: 'Outro Callout',
      duration: 2.5,
      motion: 'pulse',
      transition: 'flash',
      filter: 'none',
      speed: 1,
      headline: 'Save & Share करें',
      subtext: 'आपका अगला सफ़र कहाँ है?',
      visualStyle: 'radial-beams',
      palette: {
        bg1: '#0F172A',
        bg2: '#431407',
        accent: '#F97316',
      },
    },
  ],
  subtitles: [
    { id: 'sub-1', startTime: 0.2, endTime: 3.2, text: 'सुबह की पहली किरण के साथ,' },
    { id: 'sub-2', startTime: 3.4, endTime: 6.7, text: 'हर मोड़ पर एक नई कहानी है।' },
    { id: 'sub-3', startTime: 6.9, endTime: 10.1, text: 'सर्द हवा और गरमा-गरम कुल्हड़ चाय,' },
    { id: 'sub-4', startTime: 10.3, endTime: 12.8, text: 'यही तो असली सफ़र का मज़ा है!' },
  ],
  subtitleSettings: {
    enabled: true,
    style: 'hormozi-pop',
    position: 'bottom',
    fontSize: 44,
  },
  voiceover: {
    id: 'vo-main',
    label: 'Hindi Narration',
    script:
      'सुबह की पहली किरण के साथ, हर मोड़ पर एक नई कहानी है। सर्द हवा और गरमा-गरम कुल्हड़ चाय, यही तो असली सफ़र का मज़ा है!',
    voice: 'Kore',
    audioDataUrl: null,
    duration: 0,
    volume: 1.0,
    offset: 0,
  },
  music: {
    id: 'music-1',
    title: 'Desi Lo-Fi Chill',
    source: 'synthesized',
    genre: 'desi-lofi',
    bpm: 84,
    volume: 0.55,
    bassBoost: 3,
    echoMix: 0.15,
    autoDuck: true,
    customDataUrl: null,
  },
  djMarkers: [
    { id: 'dj-1', effect: 'whoosh', label: 'Whip Whoosh', time: 3.3, volume: 0.75 },
    { id: 'dj-2', effect: 'bass-drop', label: '808 Bass Drop', time: 6.9, volume: 0.85 },
  ],
};
