export interface BgAnalysisResult {
  subjectLabel: string;
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
  dominantBgHex: string;
  secondaryBgHex: string;
  backgroundType: string;
  recommendedTolerance: number;
}

export type BgReplacementMode = 'transparent' | 'blur' | 'solid' | 'gradient' | 'image';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [240, 240, 240];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function colorDist(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
}

/**
 * Generates an alpha mask [0..255] for the image using border-connected flood fill
 * + AI-detected subject bounding box + background color hints.
 */
export function computeSmartSubjectMask(
  imgData: ImageData,
  tolerance: number,
  feather: number,
  analysis: BgAnalysisResult | null
): Uint8ClampedArray {
  const { width, height, data } = imgData;
  const total = width * height;
  const mask = new Uint8ClampedArray(total);
  mask.fill(255);

  // Sample border colors + AI-detected background colors
  const palette: Array<[number, number, number]> = [];
  if (analysis?.dominantBgHex) palette.push(hexToRgb(analysis.dominantBgHex));
  if (analysis?.secondaryBgHex) palette.push(hexToRgb(analysis.secondaryBgHex));

  // Add corner & top-edge samples
  const sampleCoords = [
    [2, 2],
    [width - 3, 2],
    [2, height - 3],
    [width - 3, height - 3],
    [Math.floor(width / 2), 2],
  ];
  for (const [sx, sy] of sampleCoords) {
    const idx = (Math.max(0, sy) * width + Math.max(0, sx)) * 4;
    palette.push([data[idx], data[idx + 1], data[idx + 2]]);
  }

  // Normalized subject box (if detected by Gemini Vision)
  const box = analysis
    ? {
        x1: Math.floor((analysis.xmin / 1000) * width),
        y1: Math.floor((analysis.ymin / 1000) * height),
        x2: Math.ceil((analysis.xmax / 1000) * width),
        y2: Math.ceil((analysis.ymax / 1000) * height),
      }
    : null;

  const isBgColor = (idx4: number, strictFactor = 1.0): boolean => {
    const r = data[idx4];
    const g = data[idx4 + 1];
    const b = data[idx4 + 2];
    const thresh = tolerance * 2.1 * strictFactor;
    for (let p = 0; p < palette.length; p++) {
      const [pr, pg, pb] = palette[p];
      if (colorDist(r, g, b, pr, pg, pb) <= thresh) return true;
    }
    return false;
  };

  // Flood fill from all 4 image borders
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p]) return;
    visited[p] = 1;
    mask[p] = 0;
    queue[tail++] = p;
  };

  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const px = p % width;
    const py = (p - px) / width;

    const neighbors = [
      px > 0 ? p - 1 : -1,
      px < width - 1 ? p + 1 : -1,
      py > 0 ? p - width : -1,
      py < height - 1 ? p + width : -1,
    ];

    for (let n = 0; n < 4; n++) {
      const np = neighbors[n];
      if (np < 0 || visited[np]) continue;
      const nx = np % width;
      const ny = (np - nx) / width;
      const insideSubject =
        box !== null && nx >= box.x1 && nx <= box.x2 && ny >= box.y1 && ny <= box.y2;

      // Inside AI subject box, require stricter background match so we don't eat into subject
      if (isBgColor(np * 4, insideSubject ? 0.65 : 1.15)) {
        visited[np] = 1;
        mask[np] = 0;
        queue[tail++] = np;
      }
    }
  }

  // Also clear obvious outer background pixels outside the subject box
  if (box) {
    const padX = Math.floor(width * 0.04);
    const padY = Math.floor(height * 0.04);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x;
        if (mask[p] === 0) continue;
        const farOutside =
          x < box.x1 - padX || x > box.x2 + padX || y < box.y1 - padY || y > box.y2 + padY;
        if (farOutside && isBgColor(p * 4, 1.35)) {
          mask[p] = 0;
        }
      }
    }
  }

  // Smooth/feather edges
  if (feather > 0) {
    const radius = Math.min(4, Math.max(1, Math.round(feather)));
    const copy = new Uint8ClampedArray(mask);
    for (let y = radius; y < height - radius; y++) {
      for (let x = radius; x < width - radius; x++) {
        const p = y * width + x;
        // Only blur boundary pixels
        if (copy[p] === 255 && copy[p - 1] === 255 && copy[p + 1] === 255 && copy[p - width] === 255 && copy[p + width] === 255) {
          continue;
        }
        if (copy[p] === 0 && copy[p - 1] === 0 && copy[p + 1] === 0 && copy[p - width] === 0 && copy[p + width] === 0) {
          continue;
        }
        let sum = 0;
        let count = 0;
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            sum += copy[(y + dy) * width + (x + dx)];
            count++;
          }
        }
        mask[p] = Math.round(sum / count);
      }
    }
  }

  return mask;
}

export function compositeCutoutCanvas(params: {
  sourceImg: HTMLImageElement;
  mask: Uint8ClampedArray;
  width: number;
  height: number;
  bgMode: BgReplacementMode;
  solidColor: string;
  gradientColors: [string, string];
  bgImage?: HTMLImageElement | null;
}): string {
  const { sourceImg, mask, width, height, bgMode, solidColor, gradientColors, bgImage } = params;
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) return '';

  // Draw replacement background first
  if (bgMode === 'solid') {
    ctx.fillStyle = solidColor;
    ctx.fillRect(0, 0, width, height);
  } else if (bgMode === 'gradient') {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, gradientColors[0]);
    grad.addColorStop(1, gradientColors[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (bgMode === 'blur') {
    ctx.save();
    ctx.filter = 'blur(16px) brightness(0.85)';
    ctx.drawImage(sourceImg, -12, -12, width + 24, height + 24);
    ctx.restore();
  } else if (bgMode === 'image' && bgImage) {
    const scale = Math.max(width / bgImage.width, height / bgImage.height);
    const dw = bgImage.width * scale;
    const dh = bgImage.height * scale;
    ctx.drawImage(bgImage, (width - dw) / 2, (height - dh) / 2, dw, dh);
  }

  // Extract foreground into temp canvas
  const fg = document.createElement('canvas');
  fg.width = width;
  fg.height = height;
  const fgCtx = fg.getContext('2d');
  if (!fgCtx) return out.toDataURL('image/png');

  fgCtx.drawImage(sourceImg, 0, 0, width, height);
  const imgData = fgCtx.getImageData(0, 0, width, height);
  const px = imgData.data;
  for (let i = 0; i < mask.length; i++) {
    px[i * 4 + 3] = Math.min(px[i * 4 + 3], mask[i]);
  }
  fgCtx.putImageData(imgData, 0, 0);

  ctx.drawImage(fg, 0, 0);
  return out.toDataURL('image/png');
}
