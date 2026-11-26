import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Maximize2,
  Camera,
  Grid3X3,
  Crop,
  PanelLeft,
  PanelRight,
  RotateCcw,
} from 'lucide-react';
import { useVisualizerStore } from '../../state/useVisualizerStore';
import { audioEngine } from '../../audio/AudioEngine';
import { VisualizerEngine, setActiveVisualizerEngine } from '../../rendering/VisualizerEngine';
import { XY_FLAGSHIP_PRESETS } from '../../presets/xyPresets';
import { AudioAnalysis } from '../../types';

type GraticuleMode = 'off' | 'cyan' | 'green' | 'amber';
type AspectGuide = 'off' | '16:9' | '9:16' | '1:1';

export const VisualizerCanvas: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<VisualizerEngine | null>(null);
  const dragStateRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const [fps, setFps] = useState(60);
  const [resolution, setResolution] = useState({ width: 0, height: 0 });
  const [webglReady, setWebglReady] = useState(false);
  const [graticule, setGraticule] = useState<GraticuleMode>('off');
  const [aspectGuide, setAspectGuide] = useState<AspectGuide>('off');

  const {
    visualizer,
    xyConfig,
    effects,
    updateXYConfig,
    resetXYCamera,
    presets,
    loadPreset,
    activePresetId,
    activeXYPresetId,
    loadXYPreset,
    libraryCollapsed,
    toggleLibrary,
    inspectorCollapsed,
    toggleInspector,
    setPanelsCollapsed,
  } = useVisualizerStore();

  const cycleGraticule = useCallback(() => {
    setGraticule((prev) => {
      const sequence: GraticuleMode[] = ['off', 'cyan', 'green', 'amber'];
      return sequence[(sequence.indexOf(prev) + 1) % sequence.length];
    });
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch((err) => console.error(err));
    } else {
      document.exitFullscreen().catch((err) => console.error(err));
    }
  }, []);

  useEffect(() => {
    const onFs = () => handleToggleFullscreen();
    const onGrat = () => cycleGraticule();
    window.addEventListener('oscillo:toggle-fullscreen', onFs);
    window.addEventListener('oscillo:cycle-graticule', onGrat);
    return () => {
      window.removeEventListener('oscillo:toggle-fullscreen', onFs);
      window.removeEventListener('oscillo:cycle-graticule', onGrat);
    };
  }, [handleToggleFullscreen, cycleGraticule]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new VisualizerEngine(canvas);
    engineRef.current = engine;
    setActiveVisualizerEngine(engine);
    setWebglReady(engine.isWebGLSupported());

    // Pre-allocated idle buffers so zero-allocation contract holds even before AudioContext starts
    const idleWave = new Float32Array(1024);
    const idleWaveR = new Float32Array(1024);
    const idleFreqByte = new Uint8Array(1024);
    const idleFreqNorm = new Float32Array(1024);
    const quietAnalysis: AudioAnalysis = {
      waveform: idleWave,
      waveformLeft: idleWave,
      waveformRight: idleWaveR,
      frequencyData: idleFreqByte,
      frequencyDataNormalized: idleFreqNorm,
      bass: 0.06,
      lowMid: 0.05,
      mid: 0.05,
      highMid: 0.04,
      treble: 0.04,
      volume: 0.05,
      rms: 0.05,
      rmsLeft: 0.05,
      rmsRight: 0.05,
      stereoCorrelation: 0,
      spectralCentroid: 0.25,
      beat: false,
      beatStrength: 0,
      timestamp: 0,
    };

    const handleResize = () => {
      if (!container || !canvas || !engine) return;
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      engine.resize(rect.width, rect.height, dpr);
      setResolution({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
    handleResize();

    let animId: number;
    let frameCount = 0;
    let lastFpsUpdate = performance.now();

    const loop = (timestamp: number) => {
      frameCount++;
      if (timestamp - lastFpsUpdate >= 500) {
        setFps(Math.round((frameCount * 1000) / (timestamp - lastFpsUpdate)));
        frameCount = 0;
        lastFpsUpdate = timestamp;
      }

      const state = useVisualizerStore.getState();
      const analysis = audioEngine.getAnalysis(state.reactivity);

      if (analysis && engineRef.current) {
        engineRef.current.render(
          state.visualizer,
          analysis,
          state.colors,
          state.effects,
          state.oscilloscopeConfig,
          state.reactivity,
          timestamp,
          state.xyConfig
        );
      } else if (engineRef.current) {
        const phase = timestamp * 0.0022;
        for (let i = 0; i < idleWave.length; i++) {
          const theta = (i / idleWave.length) * Math.PI * 4;
          idleWave[i] = Math.sin(theta + phase) * 0.22;
          idleWaveR[i] = Math.sin(theta * 2 + phase * 1.3) * 0.22;
        }
        quietAnalysis.timestamp = timestamp / 1000;

        engineRef.current.render(
          state.visualizer,
          quietAnalysis,
          state.colors,
          state.effects,
          state.oscilloscopeConfig,
          state.reactivity,
          timestamp,
          state.xyConfig
        );
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      setActiveVisualizerEngine(null);
    };
  }, []);

  const handleTakeSnapshot = () => {
    if (!canvasRef.current) return;
    const link = document.createElement('a');
    link.download = `oscillo_frame_${Date.now()}.png`;
    link.href = canvasRef.current.toDataURL('image/png');
    link.click();
  };

  const cycleAspectGuide = () => {
    const sequence: AspectGuide[] = ['off', '16:9', '9:16', '1:1'];
    const nextIdx = (sequence.indexOf(aspectGuide) + 1) % sequence.length;
    setAspectGuide(sequence[nextIdx]);
  };

  // Interactive XY Camera Pan & Zoom directly on Canvas
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (visualizer !== 'xy-oscilloscope') return;
    dragStateRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.active || visualizer !== 'xy-oscilloscope') return;
    const dx = e.clientX - dragStateRef.current.lastX;
    const dy = e.clientY - dragStateRef.current.lastY;
    dragStateRef.current.lastX = e.clientX;
    dragStateRef.current.lastY = e.clientY;
    const cur = useVisualizerStore.getState().xyConfig;
    updateXYConfig({
      panX: Math.max(-400, Math.min(400, (cur.panX || 0) + dx)),
      panY: Math.max(-400, Math.min(400, (cur.panY || 0) + dy)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current.active) {
      dragStateRef.current.active = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (visualizer !== 'xy-oscilloscope') return;
    const cur = useVisualizerStore.getState().xyConfig;
    const nextZoom = Math.max(0.35, Math.min(3.0, (cur.zoom || 1.0) - e.deltaY * 0.001));
    updateXYConfig({ zoom: Number(nextZoom.toFixed(2)) });
  };

  const isXY = visualizer === 'xy-oscilloscope';
  const cameraMoved =
    isXY &&
    (Math.abs(xyConfig.panX || 0) > 1 ||
      Math.abs(xyConfig.panY || 0) > 1 ||
      Math.abs((xyConfig.zoom || 1) - 1) > 0.02);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 h-[calc(100vh-3.5rem-5rem)] bg-studio-950 flex items-center justify-center overflow-hidden"
    >
      {/* Mobile Backdrop when drawers open on <1024px */}
      {(!libraryCollapsed || !inspectorCollapsed) && (
        <div
          onClick={() => setPanelsCollapsed(true, true)}
          className="lg:hidden absolute inset-0 bg-black/50 z-10 backdrop-blur-[2px]"
        />
      )}

      {/* 1. Underlying Main Visualization Canvas */}
      <canvas
        ref={canvasRef}
        data-oscillo-canvas="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        onDoubleClick={() => isXY && resetXYCamera()}
        className={`block relative z-0 ${isXY ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
      />

      {/* 2. Optional Authentic Oscilloscope Graticule Reticle Overlay */}
      {graticule !== 'off' && (
        <div
          className={`absolute inset-0 pointer-events-none z-10 ${
            graticule === 'cyan'
              ? 'studio-graticule'
              : graticule === 'green'
                ? 'studio-graticule-green'
                : 'studio-graticule-amber'
          }`}
        >
          <div className="absolute inset-0 flex items-center justify-center">
            <div
              className={`w-full h-[1px] ${
                graticule === 'cyan'
                  ? 'bg-cyan-400/20'
                  : graticule === 'green'
                    ? 'bg-emerald-400/25'
                    : 'bg-amber-400/25'
              }`}
            />
            <div
              className={`absolute h-full w-[1px] ${
                graticule === 'cyan'
                  ? 'bg-cyan-400/20'
                  : graticule === 'green'
                    ? 'bg-emerald-400/25'
                    : 'bg-amber-400/25'
              }`}
            />
          </div>
        </div>
      )}

      {/* 3. Framing Aspect Ratio Guide Mask */}
      {aspectGuide !== 'off' && (
        <div className="absolute inset-0 pointer-events-none z-10 flex items-center justify-center">
          <div
            className="border-2 border-dashed border-cyan-400/60 shadow-[0_0_20px_rgba(0,240,255,0.2)] bg-cyan-950/5 relative"
            style={{
              width:
                aspectGuide === '16:9'
                  ? 'min(90%, 90vh * 16 / 9)'
                  : aspectGuide === '9:16'
                    ? 'min(50%, 85vh * 9 / 16)'
                    : 'min(75vh, 75vw)',
              aspectRatio:
                aspectGuide === '16:9' ? '16/9' : aspectGuide === '9:16' ? '9/16' : '1/1',
              maxHeight: '90%',
            }}
          >
            <span className="absolute top-2 left-2 text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-studio-950/80 text-cyan-300 border border-cyan-500/30">
              FRAME GUIDE: {aspectGuide}
            </span>
          </div>
        </div>
      )}

      {/* 4. Left Edge Expand Handle */}
      {libraryCollapsed && (
        <button
          onClick={toggleLibrary}
          className="absolute left-0 top-1/2 -translate-y-1/2 z-20 px-1 py-3 bg-studio-900/90 hover:bg-studio-850 border-r border-y border-white/[0.1] rounded-r-md text-slate-400 hover:text-cyan-400 transition-all shadow-md cursor-pointer"
          title="Open Visualizer Library ([)"
        >
          <PanelLeft className="w-4 h-4" />
        </button>
      )}

      {/* 5. Right Edge Expand Handle */}
      {inspectorCollapsed && (
        <button
          onClick={toggleInspector}
          className="absolute right-0 top-1/2 -translate-y-1/2 z-20 px-1 py-3 bg-studio-900/90 hover:bg-studio-850 border-l border-y border-white/[0.1] rounded-l-md text-slate-400 hover:text-cyan-400 transition-all shadow-md cursor-pointer"
          title="Open Controls Inspector (])"
        >
          <PanelRight className="w-4 h-4" />
        </button>
      )}

      {/* 6. Top Left: Real-time Telemetry HUD */}
      <div className="absolute top-3 left-3 flex items-center gap-1.5 sm:gap-2 z-20">
        <div className="pointer-events-none px-2.5 py-1 rounded-lg bg-studio-900/85 backdrop-blur-md border border-white/[0.08] text-[10px] sm:text-[11px] font-mono text-slate-300 flex items-center gap-1.5 shadow-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
          <span>{fps} FPS</span>
        </div>
        <div className="pointer-events-none hidden sm:flex px-2.5 py-1 rounded-lg bg-studio-900/85 backdrop-blur-md border border-white/[0.08] text-[10px] sm:text-[11px] font-mono text-slate-400 shadow-sm">
          {resolution.width} × {resolution.height}
        </div>
        {webglReady && effects.webglShaders !== false && !effects.transparentBg && (
          <div className="pointer-events-none hidden md:flex px-2 py-1 rounded-lg bg-cyan-950/75 backdrop-blur-md border border-cyan-500/30 text-[9px] font-mono text-cyan-300 tracking-wider uppercase shadow-sm">
            WEBGL2 HDR
          </div>
        )}
        {cameraMoved && (
          <button
            onClick={resetXYCamera}
            className="px-2 py-1 rounded-lg bg-cyan-950/85 hover:bg-cyan-900 border border-cyan-500/40 text-[10px] font-mono text-cyan-300 flex items-center gap-1 cursor-pointer transition-all"
            title="Reset XY Zoom & Pan (Double-click canvas)"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{Math.round((xyConfig.zoom || 1) * 100)}%</span>
          </button>
        )}
      </div>

      {/* 7. Top Center: Context-Aware Quick Presets Bar */}
      <div className="hidden xl:flex absolute top-3 left-1/2 -translate-x-1/2 items-center gap-1 px-1.5 py-1 rounded-full bg-studio-900/85 backdrop-blur-md border border-white/[0.08] shadow-lg z-20">
        {isXY
          ? XY_FLAGSHIP_PRESETS.slice(0, 6).map((p) => {
              const isActive = activeXYPresetId === p.id;
              const shortLabel = p.name.replace(/^\d+\.\s*/, '').split(' ')[0];
              return (
                <button
                  key={p.id}
                  onClick={() => loadXYPreset(p.id)}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono transition-all cursor-pointer ${
                    isActive
                      ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-studio-800'
                  }`}
                >
                  {shortLabel}
                </button>
              );
            })
          : presets.slice(0, 5).map((p) => {
              const isActive = activePresetId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => loadPreset(p.id)}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono transition-all cursor-pointer ${
                    isActive
                      ? 'bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-studio-800'
                  }`}
                >
                  {p.name.split(' ')[0]}
                </button>
              );
            })}
      </div>

      {/* 8. Top Right: Canvas Quick Actions Dock */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5 z-20">
        <button
          onClick={cycleGraticule}
          className={`p-1.5 sm:px-2 sm:py-1 rounded-lg backdrop-blur-md border text-xs font-mono flex items-center gap-1 transition-all cursor-pointer ${
            graticule !== 'off'
              ? 'bg-cyan-950/80 border-cyan-500 text-cyan-300 shadow-[0_0_10px_rgba(0,240,255,0.2)]'
              : 'bg-studio-900/80 border-white/[0.08] text-slate-300 hover:bg-studio-850 hover:text-white'
          }`}
          title={`Cycle CRT Oscilloscope Reticle Grid [G] (${graticule.toUpperCase()})`}
        >
          <Grid3X3 className="w-3.5 h-3.5" />
          <span className="hidden lg:inline text-[10px] uppercase">
            {graticule === 'off' ? 'GRID' : graticule}
          </span>
        </button>

        <button
          onClick={cycleAspectGuide}
          className={`p-1.5 sm:px-2 sm:py-1 rounded-lg backdrop-blur-md border text-xs font-mono flex items-center gap-1 transition-all cursor-pointer ${
            aspectGuide !== 'off'
              ? 'bg-cyan-950/80 border-cyan-500 text-cyan-300 shadow-[0_0_10px_rgba(0,240,255,0.2)]'
              : 'bg-studio-900/80 border-white/[0.08] text-slate-300 hover:bg-studio-850 hover:text-white'
          }`}
          title={`Cycle Composition Frame Guide (${aspectGuide})`}
        >
          <Crop className="w-3.5 h-3.5" />
          <span className="hidden lg:inline text-[10px] uppercase">
            {aspectGuide === 'off' ? 'FRAME' : aspectGuide}
          </span>
        </button>

        <button
          onClick={handleTakeSnapshot}
          className="p-1.5 rounded-lg bg-studio-900/80 hover:bg-studio-850 backdrop-blur-md border border-white/[0.08] text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 transition-all text-xs cursor-pointer"
          title="Save High-Res PNG Snapshot"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={handleToggleFullscreen}
          className="p-1.5 rounded-lg bg-studio-900/80 hover:bg-studio-850 backdrop-blur-md border border-white/[0.08] text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 transition-all text-xs cursor-pointer"
          title="Toggle Fullscreen [F]"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
