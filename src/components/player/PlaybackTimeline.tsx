import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  Square,
  Volume2,
  VolumeX,
  Upload,
  Music,
  Mic,
  MonitorSpeaker,
  Repeat,
} from 'lucide-react';
import { useAudioStore } from '../../state/useAudioStore';
import { useVisualizerStore } from '../../state/useVisualizerStore';
import { audioEngine } from '../../audio/AudioEngine';
import { DEMO_TRACKS } from '../../audio/demoSynth';
import { DemoTrackId } from '../../types';

export const PlaybackTimeline: React.FC = () => {
  const {
    isPlaying,
    currentTime,
    duration,
    volume,
    playbackRate,
    isMuted,
    isLooping,
    audioSourceType,
    demoTrackId,
    setIsPlaying,
    setCurrentTime,
    setDuration,
    setVolume,
    setPlaybackRate,
    toggleMute,
    setIsLooping,
    setTrackInfo,
    setAudioSourceType,
    setDemoTrackId,
    setError,
  } = useAudioStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const timelineCanvasRef = useRef<HTMLCanvasElement>(null);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [vuLevels, setVuLevels] = useState<{ left: number; right: number }>({ left: 0, right: 0 });

  const updateWaveformPreview = useCallback(() => {
    const peaks = audioEngine.extractWaveformPeaks(280);
    setWaveformPeaks(peaks);
  }, []);

  const handleLoadDemoTrack = useCallback(
    async (targetId: DemoTrackId = demoTrackId, autoPlay = false) => {
      try {
        setError(null);
        audioEngine.disableMicrophone();
        const track = await audioEngine.loadDemoTrack(targetId);
        setDemoTrackId(targetId);
        setTrackInfo(track);
        setAudioSourceType('demo');
        setDuration(track.duration);
        setCurrentTime(0);
        updateWaveformPreview();

        // Auto-select stereo XY when user picks XY Vector Music so they see the exact figures
        if (targetId === 'xy-harmonics') {
          const vStore = useVisualizerStore.getState();
          vStore.setVisualizer('xy-oscilloscope');
          vStore.updateXYConfig({ sourceMode: 'stereo' });
        }

        if (autoPlay) {
          audioEngine.play();
          setIsPlaying(true);
        } else {
          setIsPlaying(false);
        }
      } catch (e) {
        console.error(e);
        setError('Failed to generate procedural synth audio');
      }
    },
    [demoTrackId, setAudioSourceType, setCurrentTime, setDemoTrackId, setDuration, setError, setIsPlaying, setTrackInfo, updateWaveformPreview]
  );

  // Initial mount: subscribe to audioEngine events and load default demo track once
  useEffect(() => {
    const unsubTime = audioEngine.onTimeUpdate((time, dur) => {
      setCurrentTime(time);
      setDuration(dur);
    });

    const unsubEnded = audioEngine.onEnded(() => {
      setIsPlaying(false);
    });

    const onExternalWaveform = () => updateWaveformPreview();
    window.addEventListener('oscillo:waveform-updated', onExternalWaveform);

    handleLoadDemoTrack('synthwave', false);

    return () => {
      unsubTime();
      unsubEnded();
      window.removeEventListener('oscillo:waveform-updated', onExternalWaveform);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // True Stereo L/R VU Meter Loop reading cached per-frame analysis (zero duplicate FFT work)
  useEffect(() => {
    let animId: number;
    const vuLoop = () => {
      if (isPlaying) {
        const analysis =
          audioEngine.getLatestCachedAnalysis() ||
          audioEngine.getAnalysis(useVisualizerStore.getState().reactivity);
        if (analysis) {
          const left = Math.min(1, analysis.rmsLeft ?? analysis.rms ?? 0);
          const right = Math.min(1, analysis.rmsRight ?? analysis.rms ?? 0);
          setVuLevels({ left, right });
        }
      } else {
        setVuLevels({ left: 0, right: 0 });
      }
      animId = requestAnimationFrame(vuLoop);
    };
    animId = requestAnimationFrame(vuLoop);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setError(null);
      audioEngine.disableMicrophone();
      const track = await audioEngine.loadAudioFile(file);
      setTrackInfo(track);
      setAudioSourceType('file');
      setDuration(track.duration);
      setCurrentTime(0);
      updateWaveformPreview();
      audioEngine.play();
      setIsPlaying(true);
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : 'unsupported format';
      setError(`Could not decode audio file: ${msg}`);
    } finally {
      e.target.value = '';
    }
  };

  const handleToggleMic = async () => {
    if (audioSourceType === 'mic' && isPlaying) {
      audioEngine.disableExternalStream();
      handleLoadDemoTrack(demoTrackId, false);
    } else {
      try {
        setError(null);
        const track = await audioEngine.enableMicrophone();
        setTrackInfo(track);
        setAudioSourceType('mic');
        setWaveformPeaks([]);
        setIsPlaying(true);
      } catch (err) {
        console.error(err);
        setError('Microphone access denied or unavailable');
      }
    }
  };

  const handleToggleTabAudio = async () => {
    if (audioSourceType === 'tab' && isPlaying) {
      audioEngine.disableExternalStream();
      handleLoadDemoTrack(demoTrackId, false);
    } else {
      try {
        setError(null);
        const track = await audioEngine.enableTabAudio(() => {
          handleLoadDemoTrack(demoTrackId, false);
        });
        setTrackInfo(track);
        setAudioSourceType('tab');
        setWaveformPeaks([]);
        setIsPlaying(true);
      } catch (err: unknown) {
        console.error(err);
        const msg = err instanceof Error ? err.message : 'Tab audio capture cancelled';
        setError(msg);
      }
    }
  };

  const isLiveExternal = audioSourceType === 'mic' || audioSourceType === 'tab';

  const handleTogglePlay = () => {
    if (isLiveExternal) return;

    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
    } else {
      audioEngine.play();
      setIsPlaying(true);
    }
  };

  const handleStop = () => {
    if (isLiveExternal) {
      audioEngine.disableExternalStream();
      handleLoadDemoTrack(demoTrackId, false);
      return;
    }
    audioEngine.stop();
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const handleCycleSpeed = () => {
    const rates = [0.75, 1.0, 1.25, 1.5];
    const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length] || 1.0;
    setPlaybackRate(next);
    audioEngine.setPlaybackRate(next);
  };

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (duration <= 0 || audioSourceType === 'mic') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSeconds = percent * duration;
    audioEngine.seek(targetSeconds);
    setCurrentTime(targetSeconds);
  };

  const handleTimelineMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (duration <= 0 || audioSourceType === 'mic') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    setHoverTime(percent * duration);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (isMuted && val > 0) {
      toggleMute();
      audioEngine.setMuted(false);
    }
    audioEngine.setVolume(val);
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    toggleMute();
    audioEngine.setMuted(nextMuted);
  };

  const handleToggleLoop = () => {
    const next = !isLooping;
    setIsLooping(next);
    audioEngine.setLooping(next);
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    const ms = Math.floor((secs % 1) * 100);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}.${ms
      .toString()
      .padStart(2, '0')}`;
  };

  // Render mini waveform in timeline
  useEffect(() => {
    const canvas = timelineCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (waveformPeaks.length === 0) return;

    const barW = w / waveformPeaks.length;
    const progressPercent = duration > 0 ? currentTime / duration : 0;
    const progressX = progressPercent * w;

    for (let i = 0; i < waveformPeaks.length; i++) {
      const peak = waveformPeaks[i];
      const barH = Math.max(2, peak * h * 0.88);
      const x = i * barW;
      const y = (h - barH) / 2;

      if (x <= progressX) {
        ctx.fillStyle = '#00f0ff';
        ctx.shadowColor = 'rgba(0, 240, 255, 0.4)';
        ctx.shadowBlur = 4;
      } else {
        ctx.fillStyle = '#22283a';
        ctx.shadowBlur = 0;
      }
      ctx.fillRect(x, y, Math.max(1, barW - 0.5), barH);
    }
  }, [waveformPeaks, currentTime, duration]);

  const effectiveVol = isMuted ? 0 : volume;

  return (
    <footer className="h-20 border-t border-white/[0.08] bg-studio-950/95 backdrop-blur-2xl px-3 sm:px-5 flex flex-col justify-center gap-1.5 select-none z-40 shadow-[0_-8px_24px_rgba(0,0,0,0.6)]">
      {/* 1. Waveform Scrubber Timeline Bar */}
      <div
        onClick={handleTimelineClick}
        onMouseMove={handleTimelineMouseMove}
        onMouseLeave={() => setHoverTime(null)}
        className="relative h-6 bg-studio-900/90 rounded-lg border border-white/[0.08] hover:border-cyan-500/50 cursor-pointer overflow-hidden group transition-all shadow-inner"
      >
        <canvas
          ref={timelineCanvasRef}
          width={1200}
          height={36}
          className="w-full h-full block pointer-events-none opacity-85"
        />

        {audioSourceType === 'mic' && (
          <div className="absolute inset-0 flex items-center justify-center text-[10px] font-mono text-fuchsia-300 tracking-wider uppercase pointer-events-none">
            ● Live Microphone Stream Active — Speaker Output Muted (Zero Feedback)
          </div>
        )}

        {audioSourceType === 'tab' && (
          <div className="absolute inset-0 flex items-center justify-center text-[10px] font-mono text-emerald-300 tracking-wider uppercase pointer-events-none">
            ● Live Browser Tab / System Stereo Stream Active — True L/R XY Vector Feed
          </div>
        )}

        {duration > 0 && (
          <div
            className="absolute top-0 bottom-0 left-0 bg-cyan-500/10 pointer-events-none"
            style={{ width: `${(currentTime / duration) * 100}%` }}
          />
        )}

        {duration > 0 && (
          <div
            className="absolute top-0 bottom-0 w-[2px] bg-cyan-400 pointer-events-none shadow-[0_0_8px_rgba(0,240,255,0.8)]"
            style={{ left: `${(currentTime / duration) * 100}%` }}
          >
            <div className="w-2.5 h-2.5 -ml-1 -mt-0.5 rounded-full bg-cyan-300 border border-slate-950 shadow-[0_0_8px_rgba(0,240,255,1)]" />
          </div>
        )}

        {hoverTime !== null && duration > 0 && (
          <div
            className="absolute top-0.5 px-2 py-0.5 rounded bg-studio-950/95 text-[9px] font-mono text-cyan-300 border border-cyan-500/40 shadow-lg pointer-events-none -translate-x-1/2"
            style={{ left: `${(hoverTime / duration) * 100}%` }}
          >
            {formatTime(hoverTime)}
          </div>
        )}
      </div>

      {/* 2. Playback Transport & Audio Deck Controls */}
      <div className="flex items-center justify-between gap-2">
        {/* Left: Input Source Selectors */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg bg-studio-900 hover:bg-studio-850 text-slate-200 border border-white/[0.08] hover:border-cyan-500/40 text-xs font-medium transition-all cursor-pointer active:scale-95"
            title="Upload or Drag-and-Drop Audio File (MP3, WAV, FLAC, OGG)"
          >
            <Upload className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Upload</span>
          </button>

          {/* Procedural Demo Track Selector Group */}
          <div className="flex items-center rounded-lg border border-white/[0.08] bg-studio-900 overflow-hidden">
            <button
              onClick={() => handleLoadDemoTrack(demoTrackId, true)}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                audioSourceType === 'demo'
                  ? 'bg-cyan-500/15 text-cyan-300'
                  : 'text-slate-300 hover:text-white'
              }`}
              title="Play procedural studio synthesizer"
            >
              <Music className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden md:inline">Synth</span>
            </button>
            <select
              value={demoTrackId}
              onChange={(e) => handleLoadDemoTrack(e.target.value as DemoTrackId, isPlaying)}
              aria-label="Select built-in demo synthesizer track"
              className="bg-studio-950/90 text-[11px] font-mono text-cyan-300 px-2 py-1 border-l border-white/[0.08] focus:outline-none cursor-pointer"
            >
              {DEMO_TRACKS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.shortLabel}
                </option>
              ))}
            </select>
          </div>

          {/* Live Microphone Input */}
          <button
            onClick={handleToggleMic}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
              audioSourceType === 'mic'
                ? 'bg-fuchsia-500/20 border-fuchsia-500 text-fuchsia-300 shadow-[0_0_12px_rgba(255,0,127,0.3)] animate-pulse'
                : 'bg-studio-900 border-white/[0.08] text-slate-300 hover:bg-studio-850 hover:text-white'
            }`}
            title="Live Microphone input"
          >
            <Mic className="w-3.5 h-3.5 text-fuchsia-400" />
            <span className="hidden sm:inline">Mic</span>
          </button>

          {/* Browser Tab / System Stereo Stream */}
          <button
            onClick={handleToggleTabAudio}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg border text-xs font-medium transition-all cursor-pointer ${
              audioSourceType === 'tab'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.3)] animate-pulse'
                : 'bg-studio-900 border-white/[0.08] text-slate-300 hover:bg-studio-850 hover:text-white'
            }`}
            title="Capture Live YouTube / Spotify / SoundCloud Browser Tab Stereo Audio"
          >
            <MonitorSpeaker className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden lg:inline">Tab Audio</span>
          </button>
        </div>

        {/* Center: Play, Stop, Loop, Speed & Digital Timecode */}
        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <button
            onClick={handleStop}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-studio-850 transition-all active:scale-95 cursor-pointer"
            title="Stop and return to 00:00"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
          </button>

          <button
            onClick={handleTogglePlay}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 flex items-center justify-center transition-all shadow-[0_0_16px_rgba(0,240,255,0.45)] hover:shadow-[0_0_24px_rgba(0,240,255,0.7)] active:scale-95 cursor-pointer"
            title={isPlaying ? 'Pause [Space]' : 'Play [Space]'}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current translate-x-0.5" />
            )}
          </button>

          <button
            onClick={handleToggleLoop}
            className={`p-1.5 rounded-lg transition-all active:scale-95 cursor-pointer ${
              isLooping
                ? 'text-cyan-400 bg-cyan-950/60 border border-cyan-500/40 shadow-[0_0_8px_rgba(0,240,255,0.2)]'
                : 'text-slate-500 hover:text-slate-300 hover:bg-studio-850'
            }`}
            title="Toggle Continuous Loop"
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleCycleSpeed}
            className="hidden sm:inline-flex px-2 py-1 rounded-md bg-studio-900 hover:bg-studio-850 border border-white/[0.08] font-mono text-[10px] text-slate-300 hover:text-cyan-300 cursor-pointer"
            title="Cycle Playback Rate"
          >
            {playbackRate}×
          </button>

          <div className="hidden xs:flex font-mono text-[11px] sm:text-xs text-slate-400 px-2.5 py-0.5 rounded-md bg-studio-900/90 border border-white/[0.08] shadow-inner items-center gap-1">
            <span className="text-cyan-300 font-bold">{formatTime(currentTime)}</span>
            <span className="text-slate-600">/</span>
            <span className="text-slate-400">{formatTime(duration)}</span>
          </div>
        </div>

        {/* Right: True Stereo VU Level Meters & Master Volume */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div
            className="hidden md:flex flex-col gap-0.5 w-16"
            title="True Stereo Channel RMS Levels (Left / Right)"
          >
            <div className="flex items-center gap-1">
              <span className="text-[8px] font-mono text-slate-500">L</span>
              <div className="h-1.5 flex-1 bg-studio-900 rounded-full overflow-hidden border border-white/[0.06]">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 via-yellow-400 to-rose-500 transition-all duration-75"
                  style={{ width: `${Math.min(100, vuLevels.left * 100)}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[8px] font-mono text-slate-500">R</span>
              <div className="h-1.5 flex-1 bg-studio-900 rounded-full overflow-hidden border border-white/[0.06]">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 via-yellow-400 to-rose-500 transition-all duration-75"
                  style={{ width: `${Math.min(100, vuLevels.right * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleMute}
              className="text-slate-400 hover:text-cyan-300 transition-all cursor-pointer"
              title={isMuted ? 'Unmute [M]' : 'Mute [M]'}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={effectiveVol}
              onChange={handleVolumeChange}
              className="w-16 sm:w-20"
              title={`Master Volume: ${Math.round(effectiveVol * 100)}%`}
            />
            <span className="hidden xl:inline text-[10px] font-mono text-slate-400 w-8 text-right">
              {Math.round(effectiveVol * 100)}%
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
