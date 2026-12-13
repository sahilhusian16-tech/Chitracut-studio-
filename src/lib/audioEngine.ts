import { DjEffectType, DjMarker, MusicGenre, MusicTrack, VoiceoverTrack } from '../types/studio';

// Convert an AudioBuffer to a downloadable WAV Blob
export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2;
  const arrayBuffer = new ArrayBuffer(44 + length);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, length, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

// Schedule a synthesized DJ Sound Effect onto any BaseAudioContext (live or offline)
export function scheduleDjEffect(
  ctx: BaseAudioContext,
  destination: AudioNode,
  effect: DjEffectType,
  when: number,
  volume = 0.85
) {
  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0.01, Math.min(1.5, volume)), when);
  master.connect(destination);

  if (effect === 'bass-drop') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, when);
    osc.frequency.exponentialRampToValueAtTime(34, when + 0.95);
    g.gain.setValueAtTime(0.001, when);
    g.gain.linearRampToValueAtTime(1.0, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, when + 1.35);
    osc.connect(g);
    g.connect(master);
    osc.start(when);
    osc.stop(when + 1.4);

    // Subtle punch transient
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(240, when);
    click.frequency.exponentialRampToValueAtTime(55, when + 0.08);
    cg.gain.setValueAtTime(0.5, when);
    cg.gain.exponentialRampToValueAtTime(0.001, when + 0.09);
    click.connect(cg);
    cg.connect(master);
    click.start(when);
    click.stop(when + 0.1);
    return;
  }

  if (effect === 'airhorn') {
    const freqs = [392, 493.88, 587.33];
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, when);
      osc.frequency.linearRampToValueAtTime(f * 1.03, when + 0.12);
      osc.frequency.setValueAtTime(f, when + 0.25);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, when);
      filter.Q.setValueAtTime(1.6, when);
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.28, when + 0.03);
      g.gain.setValueAtTime(0.26, when + 0.22);
      g.gain.linearRampToValueAtTime(0.02, when + 0.28);
      g.gain.linearRampToValueAtTime(0.28, when + 0.34);
      g.gain.exponentialRampToValueAtTime(0.001, when + 1.05);
      osc.connect(filter);
      filter.connect(g);
      g.connect(master);
      osc.start(when);
      osc.stop(when + 1.1);
    });
    return;
  }

  if (effect === 'vinyl-scratch') {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, when);
    osc.frequency.exponentialRampToValueAtTime(760, when + 0.14);
    osc.frequency.exponentialRampToValueAtTime(170, when + 0.28);
    osc.frequency.exponentialRampToValueAtTime(640, when + 0.44);
    osc.frequency.exponentialRampToValueAtTime(130, when + 0.65);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, when);
    filter.Q.setValueAtTime(2.5, when);
    g.gain.setValueAtTime(0.001, when);
    g.gain.linearRampToValueAtTime(0.55, when + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.68);
    osc.connect(filter);
    filter.connect(g);
    g.connect(master);
    osc.start(when);
    osc.stop(when + 0.7);
    return;
  }

  if (effect === 'riser') {
    const bufferSize = Math.floor(ctx.sampleRate * 1.8);
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(3.2, when);
    filter.frequency.setValueAtTime(220, when);
    filter.frequency.exponentialRampToValueAtTime(5200, when + 1.75);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.02, when);
    g.gain.exponentialRampToValueAtTime(0.8, when + 1.65);
    g.gain.exponentialRampToValueAtTime(0.001, when + 1.8);

    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(when);
    src.stop(when + 1.8);
    return;
  }

  if (effect === 'whoosh') {
    const bufferSize = Math.floor(ctx.sampleRate * 0.55);
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.8, when);
    filter.frequency.setValueAtTime(320, when);
    filter.frequency.exponentialRampToValueAtTime(2600, when + 0.22);
    filter.frequency.exponentialRampToValueAtTime(280, when + 0.55);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, when);
    g.gain.linearRampToValueAtTime(0.7, when + 0.2);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.54);

    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(when);
    src.stop(when + 0.55);
    return;
  }

  if (effect === 'laser') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(2100, when);
    osc.frequency.exponentialRampToValueAtTime(110, when + 0.45);
    g.gain.setValueAtTime(0.45, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.48);
    osc.connect(g);
    g.connect(master);
    osc.start(when);
    osc.stop(when + 0.5);
    return;
  }

  if (effect === 'clap') {
    const bursts = [0, 0.014, 0.028, 0.044];
    bursts.forEach((delay, idx) => {
      const len = idx === bursts.length - 1 ? 0.55 : 0.04;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, when + delay);
      filter.Q.setValueAtTime(1.2, when + delay);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.65, when + delay);
      g.gain.exponentialRampToValueAtTime(0.001, when + delay + len);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(when + delay);
      src.stop(when + delay + len);
    });
    return;
  }

  // tape-stop
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(440, when);
  osc.frequency.exponentialRampToValueAtTime(42, when + 0.85);
  g.gain.setValueAtTime(0.55, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + 0.88);
  osc.connect(g);
  g.connect(master);
  osc.start(when);
  osc.stop(when + 0.9);
}

// Synthesize an entire multi-bar musical loop buffer offline for any genre & BPM
export async function synthesizeMusicTrack(
  genre: MusicGenre,
  bpm: number,
  durationSeconds = 16
): Promise<AudioBuffer> {
  const sampleRate = 44100;
  const clampedBpm = Math.max(65, Math.min(165, bpm));
  const beatSec = 60 / clampedBpm;
  const totalSamples = Math.ceil(sampleRate * durationSeconds);
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);

  const master = offline.createGain();
  master.gain.value = 0.72;
  master.connect(offline.destination);

  const noiseBuf = offline.createBuffer(1, Math.floor(sampleRate * 0.25), sampleRate);
  const nData = noiseBuf.getChannelData(0);
  for (let i = 0; i < nData.length; i++) nData[i] = Math.random() * 2 - 1;

  const playKick = (t: number, punch = 150, end = 44, dur = 0.26) => {
    const osc = offline.createOscillator();
    const g = offline.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(punch, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + 0.08);
    g.gain.setValueAtTime(0.95, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  const playSnare = (t: number, tone = 190, dur = 0.16) => {
    const src = offline.createBufferSource();
    src.buffer = noiseBuf;
    const filter = offline.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 900;
    const g = offline.createGain();
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur);

    const osc = offline.createOscillator();
    const og = offline.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(tone, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.08);
    og.gain.setValueAtTime(0.35, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(og);
    og.connect(master);
    osc.start(t);
    osc.stop(t + 0.12);
  };

  const playHat = (t: number, open = false) => {
    const src = offline.createBufferSource();
    src.buffer = noiseBuf;
    const filter = offline.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5800;
    const g = offline.createGain();
    const dur = open ? 0.14 : 0.045;
    g.gain.setValueAtTime(open ? 0.2 : 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur);
  };

  const playNote = (
    t: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    cutoff = 1800
  ) => {
    const osc = offline.createOscillator();
    const filter = offline.createBiquadFilter();
    const g = offline.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  // Chord progressions per genre (Hz)
  const chordMap: Record<MusicGenre, number[][]> = {
    'desi-lofi': [
      [220, 261.63, 329.63, 392], // Am7
      [174.61, 220, 261.63, 329.63], // Fmaj7
      [196, 246.94, 293.66, 392], // G6
      [164.81, 196, 246.94, 329.63], // Em7
    ],
    'bollywood-trap': [
      [146.83, 174.61, 220], // Dm
      [130.81, 164.81, 196], // C
      [116.54, 146.83, 174.61], // Bb
      [110, 138.59, 164.81], // A
    ],
    'reels-pop': [
      [261.63, 329.63, 392], // C
      [196, 246.94, 293.66], // G
      [220, 261.63, 329.63], // Am
      [174.61, 220, 261.63], // F
    ],
    'gym-phonk': [
      [110, 130.81, 164.81],
      [110, 130.81, 164.81],
      [103.83, 130.81, 155.56],
      [98, 123.47, 146.83],
    ],
    cinematic: [
      [146.83, 220, 293.66],
      [116.54, 174.61, 233.08],
      [130.81, 196, 261.63],
      [110, 164.81, 220],
    ],
    'tech-pulse': [
      [130.81, 196, 261.63],
      [155.56, 233.08, 311.13],
      [174.61, 261.63, 349.23],
      [146.83, 220, 293.66],
    ],
  };

  const chords = chordMap[genre];
  const sixteenth = beatSec / 4;
  const totalSteps = Math.floor(durationSeconds / sixteenth);

  for (let step = 0; step < totalSteps; step++) {
    const t = step * sixteenth;
    const barStep = step % 16;
    const chordIdx = Math.floor(step / 16) % chords.length;
    const chord = chords[chordIdx];

    // Drums
    if (genre === 'desi-lofi') {
      if (barStep === 0 || barStep === 10) playKick(t, 125, 48, 0.22);
      if (barStep === 4 || barStep === 12) playSnare(t, 175, 0.14);
      if (step % 2 === 0) playHat(t, barStep === 14);
    } else if (genre === 'bollywood-trap' || genre === 'gym-phonk') {
      if (barStep === 0 || barStep === 6 || barStep === 11) playKick(t, 165, 36, 0.32);
      if (barStep === 8) playSnare(t, 210, 0.18);
      if (step % 2 === 0 || (barStep >= 12 && barStep <= 15)) playHat(t, barStep === 6);
      // 808 sub bass
      if (barStep === 0 || barStep === 6) {
        playNote(t, chord[0] / 2, beatSec * 1.4, 'sine', 0.45, 340);
      }
    } else if (genre === 'reels-pop' || genre === 'tech-pulse') {
      if (barStep % 4 === 0) playKick(t, 150, 44, 0.22);
      if (barStep === 4 || barStep === 12) playSnare(t, 200, 0.15);
      if (barStep % 4 === 2) playHat(t, true);
      else playHat(t, false);
      // Driving bass
      if (barStep % 2 === 0) {
        playNote(t, chord[0] / 2, sixteenth * 1.6, 'sawtooth', 0.16, 480);
      }
    } else {
      // cinematic
      if (barStep === 0 || barStep === 8) playKick(t, 110, 40, 0.4);
      if (barStep === 12) playSnare(t, 150, 0.25);
    }

    // Harmonic pads / arps
    if (barStep === 0) {
      const wave: OscillatorType = genre === 'desi-lofi' || genre === 'cinematic' ? 'triangle' : 'sawtooth';
      const cutoff = genre === 'desi-lofi' ? 950 : genre === 'cinematic' ? 1200 : 1900;
      const vol = genre === 'cinematic' ? 0.11 : 0.08;
      chord.forEach((f) => {
        playNote(t, f, beatSec * 3.8, wave, vol, cutoff);
      });
    }

    if ((genre === 'tech-pulse' || genre === 'reels-pop' || genre === 'gym-phonk') && barStep % 2 === 0) {
      const arpNote = chord[(step / 2) % chord.length] * (genre === 'gym-phonk' ? 1 : 2);
      playNote(t, arpNote, sixteenth * 1.2, 'triangle', 0.08, 2200);
    }
  }

  return offline.startRendering();
}

export class StudioAudioController {
  private ctx: AudioContext | null = null;
  private activeNodes: AudioNode[] = [];
  private activeSources: AudioScheduledSourceNode[] = [];
  private bufferCache = new Map<string, AudioBuffer>();

  ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  async decodeDataUrl(dataUrl: string): Promise<AudioBuffer> {
    const cached = this.bufferCache.get(dataUrl);
    if (cached) return cached;
    const ctx = this.ensureContext();
    const res = await fetch(dataUrl);
    const arr = await res.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr);
    this.bufferCache.set(dataUrl, decoded);
    return decoded;
  }

  async getMusicBuffer(music: MusicTrack, targetDuration: number): Promise<AudioBuffer | null> {
    if (music.source === 'uploaded' && music.customDataUrl) {
      return this.decodeDataUrl(music.customDataUrl);
    }
    const cacheKey = `${music.genre}-${music.bpm}-${Math.ceil(targetDuration)}`;
    const cached = this.bufferCache.get(cacheKey);
    if (cached) return cached;
    const buf = await synthesizeMusicTrack(music.genre, music.bpm, Math.max(16, Math.ceil(targetDuration)));
    this.bufferCache.set(cacheKey, buf);
    return buf;
  }

  async previewDjEffect(effect: DjEffectType) {
    const ctx = this.ensureContext();
    scheduleDjEffect(ctx, ctx.destination, effect, ctx.currentTime + 0.01, 0.85);
  }

  stop() {
    for (const s of this.activeSources) {
      try {
        s.stop();
      } catch {
        // ignore already stopped
      }
    }
    for (const n of this.activeNodes) {
      try {
        n.disconnect();
      } catch {
        // ignore
      }
    }
    this.activeSources = [];
    this.activeNodes = [];
  }

  async startPlayback(params: {
    startOffset: number;
    totalDuration: number;
    voiceover: VoiceoverTrack;
    music: MusicTrack | null;
    djMarkers: DjMarker[];
    destination?: AudioNode;
  }) {
    this.stop();
    const ctx = this.ensureContext();
    const dest = params.destination ?? ctx.destination;
    const now = ctx.currentTime + 0.03;

    let voBuffer: AudioBuffer | null = null;
    if (params.voiceover.audioDataUrl) {
      try {
        voBuffer = await this.decodeDataUrl(params.voiceover.audioDataUrl);
      } catch {
        voBuffer = null;
      }
    }

    // 1. Voiceover track
    let voActiveEnd = 0;
    if (voBuffer) {
      const voStartOffset = params.voiceover.offset;
      const voDuration = voBuffer.duration;
      voActiveEnd = voStartOffset + voDuration;
      if (params.startOffset < voActiveEnd) {
        const src = ctx.createBufferSource();
        src.buffer = voBuffer;
        const gain = ctx.createGain();
        gain.gain.value = params.voiceover.volume;
        src.connect(gain);
        gain.connect(dest);

        if (params.startOffset >= voStartOffset) {
          const offsetIntoVo = params.startOffset - voStartOffset;
          src.start(now, offsetIntoVo);
        } else {
          const delay = voStartOffset - params.startOffset;
          src.start(now + delay, 0);
        }
        this.activeSources.push(src);
        this.activeNodes.push(gain);
      }
    }

    // 2. Music track with Bass Boost, Echo & Voice Auto-Ducking
    if (params.music) {
      try {
        const musicBuf = await this.getMusicBuffer(params.music, params.totalDuration);
        if (musicBuf) {
          const src = ctx.createBufferSource();
          src.buffer = musicBuf;
          src.loop = true;

          const bass = ctx.createBiquadFilter();
          bass.type = 'lowshelf';
          bass.frequency.value = 140;
          bass.gain.value = params.music.bassBoost;

          const musicGain = ctx.createGain();
          const baseVol = params.music.volume;
          const duckedVol = params.music.autoDuck && voBuffer ? baseVol * 0.35 : baseVol;

          // Schedule auto-ducking envelope
          if (params.music.autoDuck && voBuffer && params.startOffset < voActiveEnd) {
            const duckStart = Math.max(0, params.voiceover.offset - params.startOffset);
            const duckEnd = Math.max(0, voActiveEnd - params.startOffset);
            musicGain.gain.setValueAtTime(
              params.startOffset >= params.voiceover.offset ? duckedVol : baseVol,
              now
            );
            if (duckStart > 0) {
              musicGain.gain.linearRampToValueAtTime(duckedVol, now + duckStart + 0.15);
            }
            musicGain.gain.setValueAtTime(duckedVol, now + duckEnd);
            musicGain.gain.linearRampToValueAtTime(baseVol, now + duckEnd + 0.35);
          } else {
            musicGain.gain.setValueAtTime(baseVol, now);
          }

          src.connect(bass);
          bass.connect(musicGain);
          musicGain.connect(dest);

          // Echo send if enabled
          if (params.music.echoMix > 0.01) {
            const delay = ctx.createDelay(1.0);
            delay.delayTime.value = 0.28;
            const feedback = ctx.createGain();
            feedback.gain.value = 0.25;
            const wet = ctx.createGain();
            wet.gain.value = params.music.echoMix;

            musicGain.connect(delay);
            delay.connect(feedback);
            feedback.connect(delay);
            delay.connect(wet);
            wet.connect(dest);
            this.activeNodes.push(delay, feedback, wet);
          }

          const loopOffset = params.startOffset % musicBuf.duration;
          src.start(now, loopOffset);
          this.activeSources.push(src);
          this.activeNodes.push(bass, musicGain);
        }
      } catch {
        // ignore music decode error
      }
    }

    // 3. Scheduled DJ FX markers
    for (const marker of params.djMarkers) {
      if (marker.time >= params.startOffset && marker.time <= params.totalDuration) {
        const triggerWhen = now + (marker.time - params.startOffset);
        scheduleDjEffect(ctx, dest, marker.effect, triggerWhen, marker.volume);
      }
    }
  }
}

export const studioAudio = new StudioAudioController();
