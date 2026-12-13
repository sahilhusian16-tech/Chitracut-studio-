import { AspectRatio, ColorFilter, ReelProject, SubtitleCue, VisualClip } from '../types/studio';

export function getCanvasDimensions(aspect: AspectRatio, scale = 1): { width: number; height: number } {
  if (aspect === '16:9') return { width: Math.round(1280 * scale), height: Math.round(720 * scale) };
  if (aspect === '1:1') return { width: Math.round(1080 * scale), height: Math.round(1080 * scale) };
  return { width: Math.round(720 * scale), height: Math.round(1280 * scale) };
}

export function getTotalDuration(clips: VisualClip[]): number {
  return clips.reduce((acc, c) => acc + Math.max(0.5, c.duration / (c.speed || 1)), 0);
}

export interface MediaAssetCache {
  images: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
}

export function createMediaCache(): MediaAssetCache {
  return {
    images: new Map(),
    videos: new Map(),
  };
}

export function preloadImage(cache: MediaAssetCache, src: string): Promise<HTMLImageElement> {
  const existing = cache.images.get(src);
  if (existing && existing.complete) return Promise.resolve(existing);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      cache.images.set(src, img);
      resolve(img);
    };
    img.onerror = reject;
    img.src = src;
  });
}

export function getOrCreateVideoElement(cache: MediaAssetCache, src: string): HTMLVideoElement {
  const existing = cache.videos.get(src);
  if (existing) return existing;
  const video = document.createElement('video');
  video.src = src;
  video.crossOrigin = 'anonymous';
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  cache.videos.set(src, video);
  return video;
}

function getFilterCss(filter: ColorFilter): string {
  switch (filter) {
    case 'warm-cinema':
      return 'contrast(1.08) saturate(1.18) sepia(0.18) brightness(1.02)';
    case 'teal-orange':
      return 'contrast(1.16) saturate(1.25) hue-rotate(-8deg)';
    case 'noir-bw':
      return 'grayscale(1) contrast(1.28) brightness(0.96)';
    case 'vivid-pop':
      return 'contrast(1.12) saturate(1.42) brightness(1.04)';
    case 'vintage-film':
      return 'sepia(0.32) contrast(0.95) brightness(1.05) saturate(0.88)';
    default:
      return 'none';
  }
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawAiMotionScene(
  ctx: CanvasRenderingContext2D,
  clip: VisualClip,
  localTime: number,
  clipDuration: number,
  w: number,
  h: number
) {
  const progress = Math.min(1, Math.max(0, localTime / clipDuration));
  const bg1 = clip.palette?.bg1 || '#0F172A';
  const bg2 = clip.palette?.bg2 || '#3B1708';
  const accent = clip.palette?.accent || '#F97316';

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, bg1);
  grad.addColorStop(1, bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const style = clip.visualStyle || 'gradient-orb';
  ctx.save();

  if (style === 'gradient-orb') {
    const cx = w * (0.5 + Math.sin(progress * Math.PI * 2) * 0.14);
    const cy = h * (0.42 + Math.cos(progress * Math.PI * 2) * 0.1);
    const r = Math.max(w, h) * 0.45;
    const rg = ctx.createRadialGradient(cx, cy, 10, cx, cy, r);
    rg.addColorStop(0, `${accent}77`);
    rg.addColorStop(0.5, `${accent}22`);
    rg.addColorStop(1, 'transparent');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  } else if (style === 'radial-beams') {
    ctx.translate(w / 2, h * 0.45);
    ctx.rotate(progress * 0.45);
    for (let i = 0; i < 12; i++) {
      ctx.rotate((Math.PI * 2) / 12);
      ctx.fillStyle = i % 2 === 0 ? `${accent}18` : 'rgba(255,255,255,0.03)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-w * 0.12, -Math.max(w, h));
      ctx.lineTo(w * 0.12, -Math.max(w, h));
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'geometric-grid') {
    ctx.strokeStyle = `${accent}33`;
    ctx.lineWidth = 1.5;
    const step = Math.round(w / 10);
    const shift = (progress * step * 2) % step;
    for (let x = -step; x < w + step; x += step) {
      ctx.beginPath();
      ctx.moveTo(x + shift, 0);
      ctx.lineTo(x + shift, h);
      ctx.stroke();
    }
    for (let y = -step; y < h + step; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y + shift);
      ctx.lineTo(w, y + shift);
      ctx.stroke();
    }
  } else if (style === 'waveform-bars') {
    const barCount = 24;
    const barW = w / (barCount * 1.6);
    const gap = (w - barCount * barW) / (barCount + 1);
    ctx.fillStyle = `${accent}66`;
    for (let i = 0; i < barCount; i++) {
      const wave = Math.abs(Math.sin(progress * Math.PI * 5 + i * 0.55));
      const bh = h * (0.06 + wave * 0.24);
      const bx = gap + i * (barW + gap);
      const by = h * 0.55 - bh / 2;
      ctx.fillRect(bx, by, barW, bh);
    }
  } else if (style === 'particle-drift') {
    for (let i = 0; i < 28; i++) {
      const seed = (i * 137.5) % 360;
      const px = ((seed * 13 + progress * 120 * ((i % 3) + 1)) % (w + 40)) - 20;
      const py = ((i * 91 - progress * 240 * ((i % 2) + 1) + h * 4) % (h + 40)) - 20;
      const r = 3 + (i % 5) * 2.5;
      ctx.fillStyle = i % 3 === 0 ? `${accent}88` : 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawSingleClip(
  ctx: CanvasRenderingContext2D,
  clip: VisualClip,
  localTime: number,
  clipDuration: number,
  w: number,
  h: number,
  cache: MediaAssetCache
) {
  const progress = Math.min(1, Math.max(0, localTime / clipDuration));

  // Motion transform
  let scale = 1.0;
  let tx = 0;
  let ty = 0;
  switch (clip.motion) {
    case 'zoom-in':
      scale = 1.0 + progress * 0.14;
      break;
    case 'zoom-out':
      scale = 1.15 - progress * 0.14;
      break;
    case 'pan-left':
      scale = 1.12;
      tx = w * 0.04 * (0.5 - progress);
      break;
    case 'pan-right':
      scale = 1.12;
      tx = w * 0.04 * (progress - 0.5);
      break;
    case 'pulse':
      scale = 1.02 + Math.sin(progress * Math.PI * 4) * 0.03;
      break;
    default:
      scale = 1.0;
  }

  ctx.save();
  ctx.filter = getFilterCss(clip.filter);

  if (clip.kind === 'ai-scene' && !clip.src) {
    drawAiMotionScene(ctx, clip, localTime, clipDuration, w, h);
  } else if (clip.kind === 'video' && clip.src) {
    const vid = getOrCreateVideoElement(cache, clip.src);
    if (vid.readyState >= 2) {
      const desired = (localTime * (clip.speed || 1)) % Math.max(0.5, vid.duration || 5);
      if (!vid.seeking && Math.abs(vid.currentTime - desired) > 0.12 && vid.paused) {
        vid.currentTime = desired;
      }
      const coverScale = Math.max(w / (vid.videoWidth || w), h / (vid.videoHeight || h)) * scale;
      const dw = (vid.videoWidth || w) * coverScale;
      const dh = (vid.videoHeight || h) * coverScale;
      ctx.drawImage(vid, (w - dw) / 2 + tx, (h - dh) / 2 + ty, dw, dh);
    } else {
      ctx.fillStyle = '#11151E';
      ctx.fillRect(0, 0, w, h);
    }
  } else if (clip.src) {
    const img = cache.images.get(clip.src);
    if (img && img.complete && img.naturalWidth > 0) {
      const coverScale = Math.max(w / img.naturalWidth, h / img.naturalHeight) * scale;
      const dw = img.naturalWidth * coverScale;
      const dh = img.naturalHeight * coverScale;
      ctx.drawImage(img, (w - dw) / 2 + tx, (h - dh) / 2 + ty, dw, dh);
    } else {
      void preloadImage(cache, clip.src);
      drawAiMotionScene(ctx, clip, localTime, clipDuration, w, h);
    }
  }

  // Optional background-removed foreground cutout overlay
  if (clip.overlayCutoutSrc) {
    const fg = cache.images.get(clip.overlayCutoutSrc);
    if (fg && fg.complete && fg.naturalWidth > 0) {
      const fgScale = Math.min((w * 0.78) / fg.naturalWidth, (h * 0.65) / fg.naturalHeight);
      const fw = fg.naturalWidth * fgScale;
      const fh = fg.naturalHeight * fgScale;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 24;
      ctx.drawImage(fg, (w - fw) / 2, h - fh - h * 0.08, fw, fh);
      ctx.shadowBlur = 0;
    } else {
      void preloadImage(cache, clip.overlayCutoutSrc);
    }
  }

  ctx.restore();

  // Headline / kinetic title overlay if present
  if (clip.headline) {
    const enterAlpha = Math.min(1, localTime / 0.3);
    const enterOffset = (1 - enterAlpha) * 24;
    ctx.save();
    ctx.globalAlpha = enterAlpha;

    // Contrast scrim for text readability
    const scrim = ctx.createLinearGradient(0, h * 0.14, 0, h * 0.44);
    scrim.addColorStop(0, 'rgba(0,0,0,0.58)');
    scrim.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h * 0.5);

    const fontSize = Math.round(w * 0.068);
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const lines = wrapTextLines(ctx, clip.headline, w * 0.84);
    const startY = h * (clip.kind === 'ai-scene' ? 0.34 : 0.14) + enterOffset;

    lines.forEach((line, idx) => {
      const ly = startY + idx * (fontSize * 1.24);
      ctx.lineWidth = Math.max(4, fontSize * 0.12);
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(line, w / 2, ly);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(line, w / 2, ly);
    });

    if (clip.subtext) {
      const subSize = Math.round(w * 0.036);
      ctx.font = `600 ${subSize}px "DM Sans", "Noto Sans Devanagari", sans-serif`;
      const subY = startY + lines.length * (fontSize * 1.24) + 12;
      ctx.fillStyle = 'rgba(249, 115, 22, 0.95)';
      ctx.fillText(clip.subtext, w / 2, subY);
    }

    ctx.restore();
  }
}

function drawSubtitles(
  ctx: CanvasRenderingContext2D,
  project: ReelProject,
  currentTime: number,
  w: number,
  h: number
) {
  if (!project.subtitleSettings.enabled) return;
  const activeCue: SubtitleCue | undefined = project.subtitles.find(
    (s) => currentTime >= s.startTime && currentTime <= s.endTime
  );
  if (!activeCue || !activeCue.text.trim()) return;

  const { style, position, fontSize } = project.subtitleSettings;
  const scaledFont = Math.round((fontSize / 720) * w);
  const progress =
    (currentTime - activeCue.startTime) / Math.max(0.1, activeCue.endTime - activeCue.startTime);

  ctx.save();
  ctx.font = `800 ${scaledFont}px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = wrapTextLines(ctx, activeCue.text, w * 0.84);
  const lineH = scaledFont * 1.3;
  const blockH = lines.length * lineH;
  let baseY = h * 0.77;
  if (position === 'top') baseY = h * 0.18;
  if (position === 'center') baseY = h * 0.5;
  baseY -= blockH / 2;

  // Pop-in animation on first 140ms
  const popProgress = Math.min(1, (currentTime - activeCue.startTime) / 0.14);
  const popScale = 0.86 + popProgress * 0.14;
  ctx.translate(w / 2, baseY + blockH / 2);
  ctx.scale(popScale, popScale);
  ctx.translate(-w / 2, -(baseY + blockH / 2));

  lines.forEach((line, i) => {
    const cy = baseY + i * lineH + lineH / 2;
    const textW = ctx.measureText(line).width;

    if (style === 'saffron-highlight') {
      const padX = 18;
      const padY = 8;
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.roundRect(w / 2 - textW / 2 - padX, cy - lineH / 2 + 2, textW + padX * 2, lineH - padY, 8);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(line, w / 2, cy);
    } else if (style === 'bold-cinema') {
      ctx.fillStyle = 'rgba(11, 13, 17, 0.82)';
      const padX = 20;
      ctx.fillRect(w / 2 - textW / 2 - padX, cy - lineH / 2 + 2, textW + padX * 2, lineH - 6);
      ctx.fillStyle = '#FACC15';
      ctx.fillText(line, w / 2, cy);
    } else if (style === 'karaoke-glow') {
      ctx.lineWidth = Math.max(5, scaledFont * 0.16);
      ctx.strokeStyle = '#090B10';
      ctx.strokeText(line, w / 2, cy);
      ctx.fillStyle = progress > i / lines.length ? '#FACC15' : '#FFFFFF';
      ctx.fillText(line, w / 2, cy);
    } else if (style === 'minimal-clean') {
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(line, w / 2, cy);
      ctx.shadowBlur = 0;
    } else {
      // hormozi-pop
      ctx.lineWidth = Math.max(6, scaledFont * 0.18);
      ctx.strokeStyle = '#000000';
      ctx.strokeText(line, w / 2, cy);
      ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#FACC15';
      ctx.fillText(line, w / 2, cy);
    }
  });

  ctx.restore();
}

function drawSafeZonesOverlay(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.6)';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  // Safe inner box for Reels/Shorts UI
  const padX = w * 0.08;
  const padTop = h * 0.12;
  const padBottom = h * 0.22;
  ctx.strokeRect(padX, padTop, w - padX * 2, h - padTop - padBottom);

  // Right-side engagement icon stack zone indicator
  ctx.fillStyle = 'rgba(249, 115, 22, 0.14)';
  ctx.fillRect(w - w * 0.14, h * 0.48, w * 0.11, h * 0.3);
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(249, 115, 22, 0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('REELS SAFE ZONE', padX + 8, padTop + 20);
  ctx.restore();
}

export function renderReelFrame(
  ctx: CanvasRenderingContext2D,
  project: ReelProject,
  currentTime: number,
  w: number,
  h: number,
  cache: MediaAssetCache,
  includeSafeZones = true
) {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#090B10';
  ctx.fillRect(0, 0, w, h);

  if (project.clips.length === 0) {
    ctx.fillStyle = '#9BA1AE';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Add photos, videos, or AI scenes to preview', w / 2, h / 2);
    return;
  }

  // Locate active clip + next/prev transition window
  let elapsed = 0;
  let activeIdx = 0;
  let localTime = 0;
  let clipDur = 1;

  for (let i = 0; i < project.clips.length; i++) {
    const dur = Math.max(0.5, project.clips[i].duration / (project.clips[i].speed || 1));
    if (currentTime <= elapsed + dur || i === project.clips.length - 1) {
      activeIdx = i;
      localTime = Math.max(0, Math.min(dur, currentTime - elapsed));
      clipDur = dur;
      break;
    }
    elapsed += dur;
  }

  const activeClip = project.clips[activeIdx];
  const prevClip = activeIdx > 0 ? project.clips[activeIdx - 1] : null;
  const transWindow = 0.42;

  if (prevClip && localTime < transWindow && activeClip.transition !== 'none') {
    const t = localTime / transWindow;
    const prevDur = Math.max(0.5, prevClip.duration / (prevClip.speed || 1));
    // Draw previous clip tail underneath
    drawSingleClip(ctx, prevClip, prevDur - 0.05, prevDur, w, h, cache);

    ctx.save();
    if (activeClip.transition === 'crossfade') {
      ctx.globalAlpha = t;
      drawSingleClip(ctx, activeClip, localTime, clipDur, w, h, cache);
    } else if (activeClip.transition === 'slide-left' || activeClip.transition === 'whip-pan') {
      const ease = 1 - Math.pow(1 - t, 3);
      ctx.translate(w * (1 - ease), 0);
      drawSingleClip(ctx, activeClip, localTime, clipDur, w, h, cache);
    } else if (activeClip.transition === 'zoom-burst') {
      const z = 1.35 - t * 0.35;
      ctx.globalAlpha = t;
      ctx.translate(w / 2, h / 2);
      ctx.scale(z, z);
      ctx.translate(-w / 2, -h / 2);
      drawSingleClip(ctx, activeClip, localTime, clipDur, w, h, cache);
    } else if (activeClip.transition === 'flash') {
      drawSingleClip(ctx, activeClip, localTime, clipDur, w, h, cache);
      ctx.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - t * 1.4) * 0.85})`;
      ctx.fillRect(0, 0, w, h);
    } else {
      drawSingleClip(ctx, activeClip, localTime, clipDur, w, h, cache);
    }
    ctx.restore();
  } else {
    drawSingleClip(ctx, activeClip, localTime, clipDur, w, h, cache);
  }

  // Subtle bottom contrast gradient when subtitles are active
  if (project.subtitleSettings.enabled && project.subtitles.length > 0) {
    const botScrim = ctx.createLinearGradient(0, h * 0.62, 0, h);
    botScrim.addColorStop(0, 'rgba(0,0,0,0)');
    botScrim.addColorStop(1, 'rgba(0,0,0,0.52)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
  }

  drawSubtitles(ctx, project, currentTime, w, h);

  if (includeSafeZones && project.showSafeZones) {
    drawSafeZonesOverlay(ctx, w, h);
  }
}
