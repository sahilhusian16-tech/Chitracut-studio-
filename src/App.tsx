import { useCallback, useEffect, useRef, useState } from 'react';
import { ExportModal } from './components/ExportModal';
import { HeaderBar } from './components/HeaderBar';
import { MultiTrackTimeline } from './components/MultiTrackTimeline';
import { AiReelPanel } from './components/panels/AiReelPanel';
import { BackgroundStudioPanel } from './components/panels/BackgroundStudioPanel';
import { MediaPhotosPanel } from './components/panels/MediaPhotosPanel';
import { MusicDjPanel } from './components/panels/MusicDjPanel';
import { VoiceSubtitlesPanel } from './components/panels/VoiceSubtitlesPanel';
import { ReelPreviewStage } from './components/ReelPreviewStage';
import { INITIAL_PROJECT } from './data/presets';
import { studioAudio } from './lib/audioEngine';
import { getTotalDuration } from './lib/canvasRenderer';
import { AspectRatio, ReelProject, StudioTab } from './types/studio';

const MOBILE_TABS: Array<{ id: StudioTab; label: string }> = [
  { id: 'ai-reel', label: 'AI Reel' },
  { id: 'media', label: 'Photos' },
  { id: 'voice-subs', label: 'Voice/Subs' },
  { id: 'music-dj', label: 'Music/DJ' },
  { id: 'bg-studio', label: 'BG Remove' },
];

export default function App() {
  const [project, setProject] = useState<ReelProject>(INITIAL_PROJECT);
  const [activeTab, setActiveTab] = useState<StudioTab>('ai-reel');
  const [selectedClipId, setSelectedClipId] = useState<string | null>(
    INITIAL_PROJECT.clips[0]?.id ?? null
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const playTimerRef = useRef<number | null>(null);
  const playStartWallRef = useRef<number>(0);
  const playStartTimeRef = useRef<number>(0);

  const totalDuration = Math.max(1, getTotalDuration(project.clips));

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    studioAudio.stop();
    if (playTimerRef.current !== null) {
      cancelAnimationFrame(playTimerRef.current);
      playTimerRef.current = null;
    }
  }, []);

  const togglePlay = async () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }

    const startFrom = currentTime >= totalDuration - 0.1 ? 0 : currentTime;
    setCurrentTime(startFrom);
    setIsPlaying(true);

    playStartWallRef.current = performance.now();
    playStartTimeRef.current = startFrom;

    await studioAudio.startPlayback({
      startOffset: startFrom,
      totalDuration,
      voiceover: project.voiceover,
      music: project.music,
      djMarkers: project.djMarkers,
    });

    const tick = () => {
      const elapsed = (performance.now() - playStartWallRef.current) / 1000;
      const nextTime = playStartTimeRef.current + elapsed;
      if (nextTime >= totalDuration) {
        setCurrentTime(totalDuration);
        stopPlayback();
        return;
      }
      setCurrentTime(nextTime);
      playTimerRef.current = requestAnimationFrame(tick);
    };
    playTimerRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, [stopPlayback]);

  const handleSeek = (time: number) => {
    if (isPlaying) stopPlayback();
    setCurrentTime(Math.max(0, Math.min(totalDuration, time)));
  };

  const handleUpdateProject = (updater: (prev: ReelProject) => ReelProject) => {
    if (isPlaying) stopPlayback();
    setProject((prev) => updater(prev));
  };

  const handleSplitClipAtPlayhead = () => {
    if (isPlaying) stopPlayback();
    setProject((prev) => {
      let acc = 0;
      const nextClips = [...prev.clips];
      for (let i = 0; i < nextClips.length; i++) {
        const c = nextClips[i];
        const dur = Math.max(0.5, c.duration / (c.speed || 1));
        if (currentTime > acc + 0.5 && currentTime < acc + dur - 0.5) {
          const leftDur = Number(((currentTime - acc) * (c.speed || 1)).toFixed(1));
          const rightDur = Number((c.duration - leftDur).toFixed(1));
          nextClips.splice(
            i,
            1,
            { ...c, duration: leftDur },
            { ...c, id: `split-${Date.now()}`, title: `${c.title} (2)`, duration: rightDur }
          );
          break;
        }
        acc += dur;
      }
      return { ...prev, clips: nextClips };
    });
  };

  const handleDeleteClip = (id: string) => {
    if (isPlaying) stopPlayback();
    setProject((prev) => {
      const filtered = prev.clips.filter((c) => c.id !== id);
      if (selectedClipId === id) {
        setSelectedClipId(filtered[0]?.id ?? null);
      }
      return { ...prev, clips: filtered };
    });
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#0B0D11] text-[#F4F5F7] lg:overflow-hidden">
      <HeaderBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenExport={() => {
          if (isPlaying) stopPlayback();
          setShowExportModal(true);
        }}
        isExporting={showExportModal}
      />

      {/* Mobile Tab Strip (<= 15% height) */}
      <div className="flex md:hidden items-center gap-1 px-3 py-2 border-b border-white/[0.08] bg-[#10131A] overflow-x-auto shrink-0">
        {MOBILE_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#F97316] text-white'
                : 'bg-[#181C24] text-[#9BA1AE]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Main Studio Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* Left Tool Inspector Sidebar */}
        <aside className="w-full lg:w-[370px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#13161D] p-5 overflow-y-auto">
          {activeTab === 'ai-reel' && (
            <AiReelPanel project={project} onApplyProjectUpdate={handleUpdateProject} />
          )}
          {activeTab === 'media' && (
            <MediaPhotosPanel
              project={project}
              selectedClipId={selectedClipId}
              onSelectClip={setSelectedClipId}
              onUpdateProject={handleUpdateProject}
            />
          )}
          {activeTab === 'voice-subs' && (
            <VoiceSubtitlesPanel project={project} onUpdateProject={handleUpdateProject} />
          )}
          {activeTab === 'music-dj' && (
            <MusicDjPanel
              project={project}
              currentTime={currentTime}
              onSeek={handleSeek}
              onUpdateProject={handleUpdateProject}
            />
          )}
          {activeTab === 'bg-studio' && (
            <BackgroundStudioPanel
              project={project}
              selectedClipId={selectedClipId}
              onUpdateProject={handleUpdateProject}
            />
          )}
        </aside>

        {/* Right Video Preview + Multi-Track Timeline */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          <ReelPreviewStage
            project={project}
            currentTime={currentTime}
            totalDuration={totalDuration}
            isPlaying={isPlaying}
            onTogglePlay={() => void togglePlay()}
            onSeek={handleSeek}
            onChangeAspectRatio={(ratio: AspectRatio) =>
              handleUpdateProject((prev) => ({ ...prev, aspectRatio: ratio }))
            }
            onToggleSafeZones={() =>
              setProject((prev) => ({ ...prev, showSafeZones: !prev.showSafeZones }))
            }
          />

          <MultiTrackTimeline
            project={project}
            currentTime={currentTime}
            totalDuration={totalDuration}
            selectedClipId={selectedClipId}
            onSelectClip={(id) => {
              setSelectedClipId(id);
              setActiveTab('media');
            }}
            onSeek={handleSeek}
            onSplitClipAtPlayhead={handleSplitClipAtPlayhead}
            onDeleteClip={handleDeleteClip}
            onJumpToTab={(tab) => setActiveTab(tab)}
          />
        </main>
      </div>

      {showExportModal && (
        <ExportModal project={project} onClose={() => setShowExportModal(false)} />
      )}
    </div>
  );
}
