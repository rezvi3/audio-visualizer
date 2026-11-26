import React, { useState, useEffect, useCallback } from 'react';
import { Upload, AlertTriangle, X, Keyboard } from 'lucide-react';
import { Header } from './components/layout/Header';
import { VisualizerLibrary } from './components/library/VisualizerLibrary';
import { VisualizerCanvas } from './components/canvas/VisualizerCanvas';
import { ControlsInspector } from './components/controls/ControlsInspector';
import { PlaybackTimeline } from './components/player/PlaybackTimeline';
import { AudioDebugPanel } from './components/debug/AudioDebugPanel';
import { ExportModal } from './components/export/ExportModal';
import { ShowcasePage } from './components/showcase/ShowcasePage';
import { useAudioStore } from './state/useAudioStore';
import { useVisualizerStore } from './state/useVisualizerStore';
import { audioEngine } from './audio/AudioEngine';

const SHOWCASE_ANCHORS = new Set([
  '#hero',
  '#proof',
  '#stage',
  '#diagram',
  '#bench',
  '#finishes',
  '#specs',
  '#close',
]);

export const App: React.FC = () => {
  const [viewMode, setViewMode] = useState<'showcase' | 'studio'>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const patch = urlParams.get('patch');
      if (patch) {
        useVisualizerStore.getState().applyShareablePatch(patch);
        return 'studio';
      }
      if (urlParams.get('mode') === 'studio' || window.location.hash === '#studio') {
        return 'studio';
      }
    }
    return 'showcase';
  });

  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const { error, setError } = useAudioStore();

  // Keep hash / browser Back-Forward navigation synchronized cleanly
  useEffect(() => {
    const syncViewFromLocation = () => {
      const hash = window.location.hash;
      const urlParams = new URLSearchParams(window.location.search);
      if (hash === '#studio' || urlParams.get('mode') === 'studio') {
        setViewMode('studio');
      } else if (!hash || hash === '#' || hash === '#showcase' || SHOWCASE_ANCHORS.has(hash)) {
        setViewMode('showcase');
      }
    };

    window.addEventListener('hashchange', syncViewFromLocation);
    window.addEventListener('popstate', syncViewFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncViewFromLocation);
      window.removeEventListener('popstate', syncViewFromLocation);
    };
  }, []);

  const openStudio = useCallback(() => {
    setViewMode('studio');
    window.history.pushState(null, '', '#studio');
  }, []);

  const openStudioWithRatio = useCallback((rx: number, ry: number) => {
    const vStore = useVisualizerStore.getState();
    vStore.setVisualizer('xy-oscilloscope');
    vStore.updateXYConfig({
      sourceMode: 'synthesized',
      freqRatioX: rx,
      freqRatioY: ry,
      ratioPreset: `${rx}:${ry}`,
      reactiveFrequencyRatio: false,
    });
    setViewMode('studio');
    window.history.pushState(null, '', '#studio');
  }, []);

  const openShowcase = useCallback(() => {
    const srcType = useAudioStore.getState().audioSourceType;
    if (audioEngine.getIsPlaying() && srcType !== 'mic' && srcType !== 'tab') {
      audioEngine.pause();
      useAudioStore.getState().setIsPlaying(false);
    }
    setViewMode('showcase');
    window.history.pushState(null, '', '#showcase');
  }, []);

  // Studio Global Keyboard Shortcuts
  useEffect(() => {
    if (viewMode !== 'studio') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const vStore = useVisualizerStore.getState();
      const aStore = useAudioStore.getState();

      if (e.code === 'Space') {
        e.preventDefault();
        if (aStore.audioSourceType === 'mic' || aStore.audioSourceType === 'tab') return;
        if (aStore.isPlaying) {
          audioEngine.pause();
          aStore.setIsPlaying(false);
        } else {
          audioEngine.play();
          aStore.setIsPlaying(true);
        }
      } else if (e.key === 'r' || e.key === 'R') {
        vStore.randomize();
      } else if (e.key === 'd' || e.key === 'D') {
        vStore.toggleDebugPanel();
      } else if (e.key === 'm' || e.key === 'M') {
        const nextMuted = !aStore.isMuted;
        aStore.toggleMute();
        audioEngine.setMuted(nextMuted);
      } else if (e.key === 'f' || e.key === 'F') {
        window.dispatchEvent(new CustomEvent('oscillo:toggle-fullscreen'));
      } else if (e.key === 'g' || e.key === 'G') {
        window.dispatchEvent(new CustomEvent('oscillo:cycle-graticule'));
      } else if (e.key === '[') {
        vStore.toggleLibrary();
      } else if (e.key === ']') {
        vStore.toggleInspector();
      } else if (e.key === '?') {
        setShortcutsOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setShortcutsOpen(false);
        if (vStore.exportModalOpen) vStore.setExportModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode]);

  // Drag & Drop Audio File Support
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) {
      setIsDraggingFile(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target) {
      setIsDraggingFile(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const aStore = useAudioStore.getState();
    try {
      aStore.setError(null);
      aStore.setIsLoading(true);
      audioEngine.disableMicrophone();
      const track = await audioEngine.loadAudioFile(file);
      aStore.setTrackInfo(track);
      aStore.setAudioSourceType('file');
      aStore.setDuration(track.duration);
      aStore.setCurrentTime(0);
      audioEngine.play();
      aStore.setIsPlaying(true);
      window.dispatchEvent(new CustomEvent('oscillo:waveform-updated'));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unsupported audio format';
      aStore.setError(`Could not decode audio file: ${msg}`);
    } finally {
      aStore.setIsLoading(false);
    }
  };

  if (viewMode === 'showcase') {
    return (
      <ShowcasePage
        onOpenStudio={openStudio}
        onOpenStudioWithRatio={openStudioWithRatio}
      />
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="flex flex-col h-screen w-screen overflow-hidden bg-studio-950 text-slate-100 select-none relative"
    >
      {/* 1. Top Navigation & Studio Bar */}
      <Header
        onBackToShowcase={openShowcase}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* Audio Error Toast Banner */}
      {error && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-rose-950/95 border border-rose-500/60 text-rose-200 text-xs font-mono flex items-center gap-2.5 shadow-2xl backdrop-blur-xl">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{error}</span>
          <button
            onClick={() => setError(null)}
            className="text-rose-400 hover:text-white p-0.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Drag & Drop Audio File Overlay */}
      {isDraggingFile && (
        <div className="absolute inset-0 z-50 bg-studio-950/85 backdrop-blur-md border-2 border-dashed border-cyan-400 m-3 rounded-2xl flex flex-col items-center justify-center gap-3 pointer-events-none">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/20 border border-cyan-400 flex items-center justify-center shadow-[0_0_30px_rgba(0,240,255,0.35)]">
            <Upload className="w-8 h-8 text-cyan-300 animate-bounce" />
          </div>
          <div className="text-base font-bold font-mono uppercase tracking-wider text-white">
            Drop Audio File to Visualize
          </div>
          <div className="text-xs font-mono text-cyan-300/80">
            MP3 · WAV · FLAC · OGG · AAC (True Stereo L/R Decoded)
          </div>
        </div>
      )}

      {/* 2. Main Creative Studio Workspace */}
      <div className="flex flex-1 overflow-hidden relative">
        <VisualizerLibrary />
        <VisualizerCanvas />
        <AudioDebugPanel />
        <ControlsInspector />
      </div>

      {/* 3. Bottom Playback & Waveform Timeline Transport */}
      <PlaybackTimeline />

      {/* 4. Video Export Dialog */}
      <ExportModal />

      {/* 5. Keyboard Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          onClick={() => setShortcutsOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-studio-900 border border-white/[0.12] rounded-2xl w-full max-w-sm p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
                <Keyboard className="w-4 h-4" />
                <span>Studio Keyboard Shortcuts</span>
              </div>
              <button
                onClick={() => setShortcutsOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs font-mono">
              {[
                ['Space', 'Play / Pause Audio'],
                ['R', 'Randomize Visualizer / XY'],
                ['G', 'Cycle CRT Graticule Grid'],
                ['F', 'Toggle Fullscreen Viewport'],
                ['D', 'Toggle FFT & Phase Diagnostics'],
                ['M', 'Mute / Unmute Output'],
                ['[ / ]', 'Toggle Library / Inspector'],
                ['Drag / Scroll', 'Pan & Zoom XY Scope'],
                ['Double-Click', 'Reset XY Camera View'],
              ].map(([key, action]) => (
                <div key={key} className="flex items-center justify-between py-1 border-b border-white/[0.05]">
                  <span className="text-slate-400">{action}</span>
                  <kbd className="px-2 py-0.5 rounded bg-studio-950 border border-cyan-500/30 text-cyan-300 text-[10px]">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
