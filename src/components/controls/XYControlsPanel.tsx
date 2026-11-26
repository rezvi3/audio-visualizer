import React from 'react';
import {
  Orbit,
  Wand2,
  Layers,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Check,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useVisualizerStore } from '../../state/useVisualizerStore';
import { XY_FLAGSHIP_PRESETS } from '../../presets/xyPresets';
import {
  XYSignalSource,
  XYBeamStyle,
  XYDistortionType,
  XYSymmetryMode,
} from '../../types';

export const XYControlsPanel: React.FC = () => {
  const {
    xyConfig,
    updateXYConfig,
    resetXYCamera,
    activeXYPresetId,
    loadXYPreset,
    randomizeXY,
    addXYLayer,
    removeXYLayer,
    updateXYLayer,
  } = useVisualizerStore();

  const RATIO_PRESETS = [
    { label: '1:1', rx: 1, ry: 1 },
    { label: '1:2', rx: 1, ry: 2 },
    { label: '2:3', rx: 2, ry: 3 },
    { label: '3:4', rx: 3, ry: 4 },
    { label: '3:5', rx: 3, ry: 5 },
    { label: '4:5', rx: 4, ry: 5 },
    { label: '5:6', rx: 5, ry: 6 },
    { label: '5:7', rx: 5, ry: 7 },
    { label: '7:8', rx: 7, ry: 8 },
  ];

  const SYMMETRIES: XYSymmetryMode[] = [1, 2, 3, 4, 6, 8, 12, 16];

  return (
    <div className="space-y-5 text-xs">
      {/* Top Flagship Banner & Quick Randomize */}
      <div className="p-3.5 rounded-xl bg-gradient-to-r from-cyan-950/70 via-purple-950/40 to-studio-900 border border-cyan-500/40 shadow-[0_0_20px_rgba(0,240,255,0.15)] flex items-center justify-between">
        <div>
          <div className="flex items-center gap-1.5">
            <Orbit className="w-4 h-4 text-cyan-400 animate-spin" style={{ animationDuration: '8s' }} />
            <span className="font-bold text-slate-100 uppercase tracking-wider text-[11px] font-mono">
              XY Lissajous Vector
            </span>
          </div>
          <p className="text-[10px] text-cyan-300/80 mt-0.5 font-mono">
            True Stereo Splitter & CRT Dwell
          </p>
        </div>
        <button
          onClick={randomizeXY}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/50 text-[11px] font-medium transition-all active:scale-95 shadow-[0_0_8px_rgba(0,240,255,0.2)] cursor-pointer"
          title="Randomize XY Geometry & Beam"
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span>Random XY</span>
        </button>
      </div>

      {/* ================= 1. SIGNAL SOURCE ================= */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase text-cyan-400 font-bold tracking-wider">
            1. Signal Routing
          </span>
          <span className="text-[10px] font-mono text-slate-400">X(t) vs Y(t)</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {[
            { id: 'stereo', name: 'Stereo XY (L/R)', desc: 'X = Left, Y = Right' },
            { id: 'synthesized', name: 'Lissajous Synth', desc: 'Audio-driven math ratios' },
            { id: 'bass-treble', name: 'Bass vs Treble', desc: 'X = Bass, Y = Treble' },
            { id: 'mid-high', name: 'Mid vs High-Mid', desc: 'X = Mid, Y = High-Mid' },
            { id: 'bass-mid', name: 'Bass vs Mid', desc: 'X = Bass, Y = Mid' },
            { id: 'mono', name: 'Mono Quadrature', desc: '90° phase shift' },
          ].map((src) => (
            <button
              key={src.id}
              onClick={() => updateXYConfig({ sourceMode: src.id as XYSignalSource })}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                xyConfig.sourceMode === src.id
                  ? 'border-cyan-400 bg-cyan-950/60 text-cyan-200 shadow-[0_0_12px_rgba(0,240,255,0.2)]'
                  : 'border-white/[0.08] bg-studio-900/80 hover:bg-studio-850 hover:border-white/[0.14] text-slate-300'
              }`}
            >
              <div className="font-semibold text-[11px] truncate">{src.name}</div>
              <div className="text-[9px] text-slate-400 truncate mt-0.5 font-mono">{src.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* ================= 2. GEOMETRY & FREQUENCY RATIOS ================= */}
      <div className="space-y-3 pt-3 border-t border-white/[0.08]">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase text-cyan-400 font-bold tracking-wider">
            2. Harmonic Ratios & Gain
          </span>
          <span className="text-[10px] font-mono text-slate-400">fx : fy</span>
        </div>

        <div>
          <label className="text-slate-300 text-[11px] block mb-1.5 font-medium">
            Harmonic Frequency Ratio Preset
          </label>
          <div className="grid grid-cols-5 gap-1.5">
            {RATIO_PRESETS.map((rp) => (
              <button
                key={rp.label}
                onClick={() =>
                  updateXYConfig({
                    freqRatioX: rp.rx,
                    freqRatioY: rp.ry,
                    ratioPreset: rp.label,
                  })
                }
                className={`py-1 rounded-lg border text-xs font-mono font-medium transition-all cursor-pointer ${
                  xyConfig.freqRatioX === rp.rx && xyConfig.freqRatioY === rp.ry
                    ? 'border-cyan-400 bg-cyan-950 text-cyan-300 font-bold shadow-[0_0_10px_rgba(0,240,255,0.25)]'
                    : 'border-white/[0.08] bg-studio-900/80 hover:bg-studio-850 text-slate-400 hover:text-white'
                }`}
              >
                {rp.label}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive 2D XY Harmonic Kaoss Pad */}
        <div className="p-2.5 rounded-xl bg-studio-950/90 border border-cyan-500/25 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono">
            <span className="text-cyan-300 uppercase font-semibold">Live XY Harmonic Pad</span>
            <span className="text-slate-400">
              {xyConfig.freqRatioX.toFixed(1)} : {xyConfig.freqRatioY.toFixed(1)}
            </span>
          </div>
          <div
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const ny = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
              updateXYConfig({
                freqRatioX: Number((1 + nx * 7).toFixed(1)),
                freqRatioY: Number((1 + ny * 7).toFixed(1)),
                ratioPreset: 'custom',
              });
            }}
            onPointerMove={(e) => {
              if (e.buttons !== 1) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const ny = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
              updateXYConfig({
                freqRatioX: Number((1 + nx * 7).toFixed(1)),
                freqRatioY: Number((1 + ny * 7).toFixed(1)),
                phaseX: Number((nx * Math.PI).toFixed(2)),
                ratioPreset: 'custom',
              });
            }}
            className="relative h-24 w-full rounded-lg bg-studio-900 studio-graticule border border-white/[0.08] cursor-crosshair overflow-hidden touch-none"
            title="Drag across pad to sweep X/Y harmonic ratios in real time"
          >
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-full h-[1px] bg-cyan-400/15" />
              <div className="absolute h-full w-[1px] bg-cyan-400/15" />
            </div>
            <div
              className="absolute w-3.5 h-3.5 rounded-full bg-cyan-400 border-2 border-white shadow-[0_0_12px_rgba(0,240,255,0.95)] -translate-x-1/2 translate-y-1/2 pointer-events-none"
              style={{
                left: `${Math.max(0, Math.min(100, ((xyConfig.freqRatioX - 1) / 7) * 100))}%`,
                bottom: `${Math.max(0, Math.min(100, ((xyConfig.freqRatioY - 1) / 7) * 100))}%`,
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06]">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-slate-300 text-[11px] font-medium">Ratio X</span>
              <span className="font-mono text-cyan-300 text-[10px] px-1.5 py-0.5 rounded bg-studio-950 border border-white/[0.08]">
                {xyConfig.freqRatioX.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="12"
              step="0.5"
              value={xyConfig.freqRatioX}
              onChange={(e) =>
                updateXYConfig({ freqRatioX: parseFloat(e.target.value), ratioPreset: 'custom' })
              }
              className="w-full"
            />
          </div>

          <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06]">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-slate-300 text-[11px] font-medium">Ratio Y</span>
              <span className="font-mono text-cyan-300 text-[10px] px-1.5 py-0.5 rounded bg-studio-950 border border-white/[0.08]">
                {xyConfig.freqRatioY.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min="1"
              max="12"
              step="0.5"
              value={xyConfig.freqRatioY}
              onChange={(e) =>
                updateXYConfig({ freqRatioY: parseFloat(e.target.value), ratioPreset: 'custom' })
              }
              className="w-full"
            />
          </div>
        </div>

        {/* X/Y Gain & Overall Scale */}
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2 rounded-xl bg-studio-900/60 border border-white/[0.06]">
            <div className="flex justify-between items-center mb-1">
              <span className="text-slate-400 text-[10px]">Gain X</span>
              <span className="font-mono text-cyan-300 text-[9px]">{xyConfig.ampX.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="0.3"
              max="2.2"
              step="0.1"
              value={xyConfig.ampX}
              onChange={(e) => updateXYConfig({ ampX: parseFloat(e.target.value) })}
              className="w-full"
            />
          </div>
          <div className="p-2 rounded-xl bg-studio-900/60 border border-white/[0.06]">
            <div className="flex justify-between items-center mb-1">
              <span className="text-slate-400 text-[10px]">Gain Y</span>
              <span className="font-mono text-cyan-300 text-[9px]">{xyConfig.ampY.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="0.3"
              max="2.2"
              step="0.1"
              value={xyConfig.ampY}
              onChange={(e) => updateXYConfig({ ampY: parseFloat(e.target.value) })}
              className="w-full"
            />
          </div>
          <div className="p-2 rounded-xl bg-studio-900/60 border border-white/[0.06]">
            <div className="flex justify-between items-center mb-1">
              <span className="text-slate-400 text-[10px]">Scale</span>
              <span className="font-mono text-cyan-300 text-[9px]">
                {xyConfig.overallScale.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min="0.4"
              max="2.0"
              step="0.05"
              value={xyConfig.overallScale}
              onChange={(e) => updateXYConfig({ overallScale: parseFloat(e.target.value) })}
              className="w-full"
            />
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06]">
          <div className="flex justify-between items-center mb-1.5">
            <span className="text-slate-300 font-medium">Phase Rotation Velocity</span>
            <span className="font-mono text-cyan-300 text-[10px] px-1.5 py-0.5 rounded bg-studio-950 border border-white/[0.08]">
              {xyConfig.phaseSpeed.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min="-1.5"
            max="1.5"
            step="0.05"
            value={xyConfig.phaseSpeed}
            onChange={(e) => updateXYConfig({ phaseSpeed: parseFloat(e.target.value) })}
            className="w-full"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-studio-900/60 border border-white/[0.06] text-slate-300 text-[11px] hover:border-cyan-500/30">
            <input
              type="checkbox"
              checked={xyConfig.reactiveFrequencyRatio}
              onChange={(e) => updateXYConfig({ reactiveFrequencyRatio: e.target.checked })}
              className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
            />
            <span>Audio Morphs Ratio</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-studio-900/60 border border-white/[0.06] text-slate-300 text-[11px] hover:border-cyan-500/30">
            <input
              type="checkbox"
              checked={xyConfig.reactivePhase}
              onChange={(e) => updateXYConfig({ reactivePhase: e.target.checked })}
              className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
            />
            <span>Bass Advances Phase</span>
          </label>
        </div>

        {/* Generative Morph Engine */}
        <label className="flex items-center justify-between cursor-pointer p-2.5 rounded-xl bg-fuchsia-950/25 border border-fuchsia-500/30 text-fuchsia-200 text-[11px] hover:border-fuchsia-400/60">
          <span className="flex items-center gap-1.5 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
            <span>Generative Auto-Morph Engine</span>
          </span>
          <input
            type="checkbox"
            checked={xyConfig.generativeMode}
            onChange={(e) => updateXYConfig({ generativeMode: e.target.checked })}
            className="rounded bg-studio-800 border-white/[0.1] text-fuchsia-500 focus:ring-0"
          />
        </label>
      </div>

      {/* ================= 3. BEAM STYLE & LUMINESCENCE ================= */}
      <div className="space-y-3 pt-3 border-t border-white/[0.08]">
        <span className="text-[10px] font-mono uppercase text-cyan-400 font-bold tracking-wider block">
          3. Electron Beam & Phosphor Dwell
        </span>

        <div>
          <label className="text-slate-300 text-[11px] block mb-1.5 font-medium">
            Beam Shader Profile
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'neon', label: 'Neon Bloom' },
              { id: 'gradient', label: 'Spectral Gradient' },
              { id: 'multiline', label: 'Multi-Phase Beam' },
              { id: 'solid', label: 'Solid Vector' },
              { id: 'soft', label: 'Soft Diffused' },
              { id: 'particle', label: 'Particle Stream' },
            ].map((b) => (
              <button
                key={b.id}
                onClick={() => updateXYConfig({ beamStyle: b.id as XYBeamStyle })}
                className={`py-2 px-2.5 rounded-xl border text-center font-medium transition-all cursor-pointer ${
                  xyConfig.beamStyle === b.id
                    ? 'border-cyan-400 bg-cyan-950 text-cyan-300 font-bold shadow-[0_0_12px_rgba(0,240,255,0.25)]'
                    : 'border-white/[0.08] bg-studio-900/80 hover:bg-studio-850 text-slate-300 hover:text-white'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06]">
          <div className="flex justify-between items-center mb-1.5">
            <span className="text-slate-300 font-medium">Vector Beam Thickness</span>
            <span className="font-mono text-cyan-300 text-[10px] px-1.5 py-0.5 rounded bg-studio-950 border border-white/[0.08]">
              {xyConfig.thickness.toFixed(1)} px
            </span>
          </div>
          <input
            type="range"
            min="1.0"
            max="12.0"
            step="0.5"
            value={xyConfig.thickness}
            onChange={(e) => updateXYConfig({ thickness: parseFloat(e.target.value) })}
            className="w-full"
          />
        </div>

        <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06]">
          <div className="flex justify-between items-center mb-1.5">
            <span className="text-slate-300 font-medium">Luminescent Glow Intensity</span>
            <span className="font-mono text-cyan-300 text-[10px] px-1.5 py-0.5 rounded bg-studio-950 border border-white/[0.08]">
              {xyConfig.glowIntensity.toFixed(1)}×
            </span>
          </div>
          <input
            type="range"
            min="0.0"
            max="2.0"
            step="0.1"
            value={xyConfig.glowIntensity}
            onChange={(e) => updateXYConfig({ glowIntensity: parseFloat(e.target.value) })}
            className="w-full"
          />
        </div>

        <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06]">
          <div className="flex justify-between items-center mb-1.5">
            <span className="text-slate-300 font-medium">Phosphor Persistence (Trails)</span>
            <span className="font-mono text-cyan-300 text-[10px] px-1.5 py-0.5 rounded bg-studio-950 border border-white/[0.08]">
              {Math.round(xyConfig.trailPersistence * 100)}%
            </span>
          </div>
          <input
            type="range"
            min="0.05"
            max="0.96"
            step="0.02"
            value={xyConfig.trailPersistence}
            onChange={(e) => updateXYConfig({ trailPersistence: parseFloat(e.target.value) })}
            className="w-full"
          />
        </div>

        {/* Trajectory Gradient Toggle & 3-Stop Pickers */}
        <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-2">
          <label className="flex items-center justify-between cursor-pointer text-slate-300 text-[11px]">
            <span className="font-medium">3-Stop Trajectory Gradient</span>
            <input
              type="checkbox"
              checked={xyConfig.gradientAlongCurve}
              onChange={(e) => updateXYConfig({ gradientAlongCurve: e.target.checked })}
              className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
            />
          </label>
          {(xyConfig.gradientAlongCurve || xyConfig.beamStyle === 'gradient') && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              {[
                { key: 'gradientStartColor', label: 'Start', val: xyConfig.gradientStartColor || '#00f0ff' },
                { key: 'gradientMidColor', label: 'Mid', val: xyConfig.gradientMidColor || '#a855f7' },
                { key: 'gradientEndColor', label: 'End', val: xyConfig.gradientEndColor || '#ff007f' },
              ].map((stop) => (
                <div key={stop.key} className="text-center">
                  <input
                    type="color"
                    value={stop.val}
                    onChange={(e) => updateXYConfig({ [stop.key]: e.target.value })}
                    className="w-full h-6 rounded border border-white/[0.1] bg-transparent cursor-pointer"
                  />
                  <span className="text-[9px] font-mono text-slate-500">{stop.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-studio-900/60 border border-white/[0.06] text-slate-300 text-[11px] hover:border-cyan-500/30">
            <input
              type="checkbox"
              checked={xyConfig.reactiveLineWidth}
              onChange={(e) => updateXYConfig({ reactiveLineWidth: e.target.checked })}
              className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
            />
            <span>Bass Width</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-studio-900/60 border border-white/[0.06] text-slate-300 text-[11px] hover:border-cyan-500/30">
            <input
              type="checkbox"
              checked={xyConfig.velocityModulation}
              onChange={(e) => updateXYConfig({ velocityModulation: e.target.checked })}
              className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
            />
            <span>Velocity Dwell</span>
          </label>
        </div>
      </div>

      {/* ================= 4. DISTORTION, SYMMETRY & CAMERA ================= */}
      <div className="space-y-3 pt-3 border-t border-white/[0.08]">
        <span className="text-[10px] font-mono uppercase text-cyan-400 font-bold tracking-wider block">
          4. Symmetry, Warp & View Camera
        </span>

        <div>
          <label className="text-slate-300 text-[11px] block mb-1.5 font-medium">
            Kaleidoscope Radial Symmetry
          </label>
          <div className="grid grid-cols-8 gap-1">
            {SYMMETRIES.map((sym) => (
              <button
                key={sym}
                onClick={() => updateXYConfig({ symmetry: sym })}
                className={`py-1.5 rounded-lg border text-xs font-mono font-medium transition-all cursor-pointer ${
                  xyConfig.symmetry === sym
                    ? 'border-cyan-400 bg-cyan-950 text-cyan-300 font-bold shadow-[0_0_8px_rgba(0,240,255,0.25)]'
                    : 'border-white/[0.08] bg-studio-900/80 hover:bg-studio-850 text-slate-400 hover:text-white'
                }`}
              >
                {sym}×
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-slate-300 text-[11px] block mb-1.5 font-medium">
              Warp Distortion
            </label>
            <select
              value={xyConfig.distortionType}
              onChange={(e) => updateXYConfig({ distortionType: e.target.value as XYDistortionType })}
              className="w-full bg-studio-950 border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-slate-200 text-xs focus:outline-none focus:border-cyan-500/60"
            >
              <option value="none">None (Clean)</option>
              <option value="radial">Radial Swirl</option>
              <option value="wave">Waveform Ripple</option>
              <option value="noise">Harmonic Noise</option>
              <option value="frequency">FFT Harmonics</option>
            </select>
          </div>

          <div>
            <label className="text-slate-300 text-[11px] block mb-1.5 font-medium">
              Strength ({Math.round(xyConfig.distortionAmount * 100)}%)
            </label>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.05"
              value={xyConfig.distortionAmount}
              onChange={(e) => updateXYConfig({ distortionAmount: parseFloat(e.target.value) })}
              className="w-full mt-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-studio-900/60 border border-white/[0.06] text-slate-300 text-[11px] hover:border-cyan-500/30">
            <input
              type="checkbox"
              checked={xyConfig.polarMode}
              onChange={(e) => updateXYConfig({ polarMode: e.target.checked })}
              className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
            />
            <span>Polar Mapping (R/θ)</span>
          </label>

          <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-studio-900/60 border border-white/[0.06] text-slate-300 text-[11px] hover:border-cyan-500/30">
            <input
              type="checkbox"
              checked={xyConfig.kaleidoscope}
              onChange={(e) => updateXYConfig({ kaleidoscope: e.target.checked })}
              className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
            />
            <span>Mirror Reflection</span>
          </label>
        </div>

        {xyConfig.polarMode && (
          <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06]">
            <div className="flex justify-between items-center mb-1">
              <span className="text-slate-300 text-[11px]">Polar Harmonic Rings</span>
              <span className="font-mono text-cyan-300 text-[10px]">{xyConfig.polarRings}</span>
            </div>
            <input
              type="range"
              min="1"
              max="8"
              step="1"
              value={xyConfig.polarRings}
              onChange={(e) => updateXYConfig({ polarRings: parseInt(e.target.value, 10) })}
              className="w-full"
            />
          </div>
        )}

        {/* Camera Zoom & Spin */}
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2 rounded-xl bg-studio-900/60 border border-white/[0.06]">
            <div className="flex justify-between items-center mb-1">
              <span className="text-slate-400 text-[10px]">Zoom</span>
              <span className="font-mono text-cyan-300 text-[10px]">
                {Math.round((xyConfig.zoom || 1) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min="0.4"
              max="2.5"
              step="0.05"
              value={xyConfig.zoom || 1}
              onChange={(e) => updateXYConfig({ zoom: parseFloat(e.target.value) })}
              className="w-full"
            />
          </div>
          <div className="p-2 rounded-xl bg-studio-900/60 border border-white/[0.06]">
            <div className="flex justify-between items-center mb-1">
              <span className="text-slate-400 text-[10px]">Spin Speed</span>
              <span className="font-mono text-cyan-300 text-[10px]">
                {(xyConfig.rotationSpeed || 0).toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min="-1.0"
              max="1.0"
              step="0.05"
              value={xyConfig.rotationSpeed || 0}
              onChange={(e) => updateXYConfig({ rotationSpeed: parseFloat(e.target.value) })}
              className="w-full"
            />
          </div>
        </div>

        <button
          onClick={resetXYCamera}
          className="w-full py-1.5 rounded-lg bg-studio-900 hover:bg-studio-850 border border-white/[0.08] text-slate-400 hover:text-cyan-300 text-[10px] font-mono flex items-center justify-center gap-1.5 cursor-pointer transition-all"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Center XY Camera (Zoom 100%, Pan 0,0)</span>
        </button>
      </div>

      {/* ================= 5. MULTI-LAYER XY ORBITS ================= */}
      <div className="space-y-2.5 pt-3 border-t border-white/[0.08]">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase text-cyan-400 font-bold tracking-wider flex items-center gap-1">
            <Layers className="w-3.5 h-3.5" />
            <span>5. Multi-Layer XY Orbits</span>
          </span>
          <button
            onClick={addXYLayer}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-[10px] font-mono cursor-pointer transition-all"
          >
            <Plus className="w-3 h-3" />
            <span>Add Orbit</span>
          </button>
        </div>

        {xyConfig.layers.length === 0 && (
          <p className="text-[10px] text-slate-500 font-mono">
            Stack secondary harmonic orbits over the primary beam.
          </p>
        )}

        {xyConfig.layers.map((layer) => (
          <div
            key={layer.id}
            className="p-2.5 rounded-xl bg-studio-900/80 border border-white/[0.08] space-y-2"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => updateXYLayer(layer.id, { enabled: !layer.enabled })}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {layer.enabled ? (
                    <Eye className="w-3.5 h-3.5 text-cyan-400" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                  )}
                </button>
                <span className="font-medium text-slate-200 text-[11px]">{layer.name}</span>
              </div>
              <button
                onClick={() => removeXYLayer(layer.id)}
                className="text-slate-500 hover:text-rose-400 p-0.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-[10px]">
              <div>
                <label className="text-slate-400 block mb-0.5">Color</label>
                <input
                  type="color"
                  value={layer.color}
                  onChange={(e) => updateXYLayer(layer.id, { color: e.target.value })}
                  className="w-full h-6 rounded border border-white/[0.1] bg-transparent cursor-pointer"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-0.5">Scale ({layer.scale.toFixed(1)})</label>
                <input
                  type="range"
                  min="0.3"
                  max="1.6"
                  step="0.1"
                  value={layer.scale}
                  onChange={(e) => updateXYLayer(layer.id, { scale: parseFloat(e.target.value) })}
                  className="w-full mt-1.5"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-0.5">
                  {layer.freqRatioX}:{layer.freqRatioY}
                </label>
                <input
                  type="range"
                  min="1"
                  max="8"
                  step="1"
                  value={layer.freqRatioY}
                  onChange={(e) =>
                    updateXYLayer(layer.id, { freqRatioY: parseInt(e.target.value, 10) })
                  }
                  className="w-full mt-1.5"
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ================= 6. CURATED XY PRESETS ================= */}
      <div className="space-y-3 pt-3 border-t border-white/[0.08]">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase text-cyan-400 font-bold tracking-wider">
            6. Flagship XY Presets
          </span>
          <span className="text-[10px] font-mono text-slate-400">{XY_FLAGSHIP_PRESETS.length}</span>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {XY_FLAGSHIP_PRESETS.map((p) => {
            const isCurrent = activeXYPresetId === p.id;
            return (
              <button
                key={p.id}
                onClick={() => loadXYPreset(p.id)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                  isCurrent
                    ? 'border-cyan-400 bg-cyan-950/60 text-cyan-200 shadow-[0_0_15px_rgba(0,240,255,0.2)]'
                    : 'border-white/[0.08] bg-studio-900/80 hover:bg-studio-850 hover:border-white/[0.14] text-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-white">{p.name}</span>
                  {isCurrent && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5 line-clamp-1 font-mono">
                  {p.description}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
