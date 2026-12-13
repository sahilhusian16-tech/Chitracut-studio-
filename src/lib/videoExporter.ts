import { ReelProject } from '../types/studio';
import { studioAudio } from './audioEngine';
import {
  createMediaCache,
  getCanvasDimensions,
  getTotalDuration,
  preloadImage,
  renderReelFrame,
} from './canvasRenderer';

export async function exportReelVideo(
  project: ReelProject,
  onProgress: (percent: number) => void
): Promise<{ blob: Blob; mimeType: string; extension: string }> {
  const { width, height } = getCanvasDimensions(project.aspectRatio, 1);
  const totalDuration = Math.max(1, getTotalDuration(project.clips));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not initialize export canvas.');

  const cache = createMediaCache();

  // Preload all clip images & cutout overlays before recording
  const preloadJobs: Promise<unknown>[] = [];
  for (const clip of project.clips) {
    if (clip.kind === 'photo' && clip.src) preloadJobs.push(preloadImage(cache, clip.src).catch(() => null));
    if (clip.overlayCutoutSrc) preloadJobs.push(preloadImage(cache, clip.overlayCutoutSrc).catch(() => null));
  }
  await Promise.all(preloadJobs);

  const audioCtx = studioAudio.ensureContext();
  const audioDest = audioCtx.createMediaStreamDestination();

  const videoStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...videoStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const preferredMimes = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const chosenMime = preferredMimes.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

  const recorder = new MediaRecorder(combinedStream, {
    mimeType: chosenMime,
    videoBitsPerSecond: 4_500_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise<{ blob: Blob; mimeType: string; extension: string }>((resolve) => {
    recorder.onstop = () => {
      studioAudio.stop();
      resolve({
        blob: new Blob(chunks, { type: chosenMime }),
        mimeType: chosenMime,
        extension: 'webm',
      });
    };
  });

  // Render first frame before starting
  renderReelFrame(ctx, project, 0, width, height, cache, false);

  recorder.start(200);
  await studioAudio.startPlayback({
    startOffset: 0,
    totalDuration,
    voiceover: project.voiceover,
    music: project.music,
    djMarkers: project.djMarkers,
    destination: audioDest,
  });

  const startMs = performance.now();

  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsed = (performance.now() - startMs) / 1000;
      const clamped = Math.min(totalDuration, elapsed);
      renderReelFrame(ctx, project, clamped, width, height, cache, false);
      onProgress(Math.min(99, Math.round((clamped / totalDuration) * 100)));

      if (elapsed >= totalDuration) {
        onProgress(100);
        resolve();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  if (recorder.state !== 'inactive') {
    recorder.stop();
  }

  return stopPromise;
}
