import React, { useState, useRef } from 'react';
import {
  Sliders,
  Palette,
  Sparkles,
  Layers,
  Bookmark,
  RotateCcw,
  Plus,
  Trash2,
  Check,
  Radio,
  Eye,
  EyeOff,
  Orbit,
  Download,
  Upload,
} from 'lucide-react';
import { useVisualizerStore } from '../../state/useVisualizerStore';
import { PALETTES } from '../../presets/palettes';
import { WaveformLayer } from '../../types';
import { XYControlsPanel } from './XYControlsPanel';

export const ControlsInspector: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    oscilloscopeConfig,
    updateOscilloscopeConfig,
    reactivity,
    updateReactivity,
    colors,
    setColors,
    updateCustomColor,
    effects,
    updateEffects,
    addLayer,
    removeLayer,
    updateLayer,
    presets,
    activePresetId,
    loadPreset,
    saveCustomPreset,
    deleteCustomPreset,
    exportCustomPresetsJSON,
    importCustomPresetsJSON,
    resetCurrent,
    inspectorCollapsed,
  } = useVisualizerStore();

  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetDesc, setNewPresetDesc] = useState('');
  const [showSavePreset, setShowSavePreset] = useState(false);
  const [presetMessage, setPresetMessage] = useState<string | null>(null);
  const presetFileInputRef = useRef<HTMLInputElement>(null);

  if (inspectorCollapsed) return null;

  const handleExportPresets = () => {
    const json = exportCustomPresetsJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oscillo_presets_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setPresetMessage('Exported presets JSON');
    setTimeout(() => setPresetMessage(null), 2500);
  };

  const handleImportPresets = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importCustomPresetsJSON(text);
    if (res.error) {
      setPresetMessage(res.error);
    } else {
      setPresetMessage(`Imported ${res.imported} preset(s)`);
    }
    e.target.value = '';
    setTimeout(() => setPresetMessage(null), 3000);
  };

  return (
    <aside className="fixed lg:relative right-0 top-14 lg:top-0 w-80 sm:w-84 border-l border-white/[0.08] bg-studio-900/95 backdrop-blur-xl flex flex-col h-[calc(100vh-3.5rem-5rem)] select-none z-30 shadow-2xl lg:shadow-xl">
      {/* 1. Tab Navigation Header */}
      <div className="grid grid-cols-6 border-b border-white/[0.08] bg-studio-950/80 p-1.5 gap-1 text-[11px] font-mono">
        {[
          { id: 'xy', label: 'XY PRO', icon: Orbit, bold: true },
          { id: 'mode', label: 'WAVE', icon: Sliders },
          { id: 'reactivity', label: 'AUDIO', icon: Radio },
          { id: 'colors', label: 'COLOR', icon: Palette },
          { id: 'effects', label: 'FX', icon: Sparkles },
          { id: 'presets', label: 'PRESET', icon: Bookmark },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`py-2 px-1 rounded-lg flex flex-col items-center justify-center gap-1 transition-all cursor-pointer border ${
                isActive
                  ? 'bg-gradient-to-b from-cyan-950 to-studio-850 text-cyan-300 border-cyan-400 shadow-[0_0_10px_rgba(0,240,255,0.2)]'
                  : 'text-slate-400 hover:text-white hover:bg-studio-850/60 border-transparent'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${tab.bold ? 'text-cyan-400' : ''}`} />
              <span className={`truncate text-[9px] ${tab.bold ? 'font-bold' : ''}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* 2. Tab Content Panel */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
        {/* ================= FLAGSHIP TAB: XY OSCILLOSCOPE ================= */}
        {activeTab === 'xy' && <XYControlsPanel />}

        {/* ================= TAB 1: WAVE GEOMETRY ================= */}
        {activeTab === 'mode' && (
          <div className="space-y-4">
            <label className="flex items-center justify-between cursor-pointer p-2.5 rounded-xl bg-cyan-950/30 border border-cyan-500/30 text-cyan-200 text-[11px]">
              <span className="font-medium">Zero-Crossing Trigger Lock</span>
              <input
                type="checkbox"
                checked={oscilloscopeConfig.triggerStabilize !== false}
                onChange={(e) => updateOscilloscopeConfig({ triggerStabilize: e.target.checked })}
                className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
              />
            </label>

            <div className="p-3 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-slate-300 font-medium">Wave Height / Amplitude</label>
                <span className="font-mono text-cyan-300 text-[10px] px-2 py-0.5 rounded bg-studio-950 border border-white/[0.08]">
                  {oscilloscopeConfig.waveHeight.toFixed(1)}×
                </span>
              </div>
              <input
                type="range"
                min="0.2"
                max="4.0"
                step="0.1"
                value={oscilloscopeConfig.waveHeight}
                onChange={(e) =>
                  updateOscilloscopeConfig({ waveHeight: parseFloat(e.target.value) })
                }
                className="w-full"
              />
            </div>

            <div className="p-3 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-slate-300 font-medium">Line Thickness</label>
                <span className="font-mono text-cyan-300 text-[10px] px-2 py-0.5 rounded bg-studio-950 border border-white/[0.08]">
                  {oscilloscopeConfig.thickness.toFixed(1)} px
                </span>
              </div>
              <input
                type="range"
                min="1.0"
                max="12.0"
                step="0.5"
                value={oscilloscopeConfig.thickness}
                onChange={(e) =>
                  updateOscilloscopeConfig({ thickness: parseFloat(e.target.value) })
                }
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-slate-300 font-medium text-[11px]">Sample Step</label>
                  <span className="font-mono text-cyan-300 text-[10px]">
                    {oscilloscopeConfig.density}px
                  </span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="6"
                  step="1"
                  value={oscilloscopeConfig.density}
                  onChange={(e) =>
                    updateOscilloscopeConfig({ density: parseInt(e.target.value, 10) })
                  }
                  className="w-full"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-slate-300 font-medium text-[11px]">Radial R</label>
                  <span className="font-mono text-cyan-300 text-[10px]">
                    {oscilloscopeConfig.radialRadius}
                  </span>
                </div>
                <input
                  type="range"
                  min="60"
                  max="320"
                  step="10"
                  value={oscilloscopeConfig.radialRadius}
                  onChange={(e) =>
                    updateOscilloscopeConfig({ radialRadius: parseInt(e.target.value, 10) })
                  }
                  className="w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-slate-300 font-medium text-[11px]">Spiral Tight</label>
                  <span className="font-mono text-cyan-300 text-[10px]">
                    {oscilloscopeConfig.spiralTightness.toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.4"
                  max="2.5"
                  step="0.1"
                  value={oscilloscopeConfig.spiralTightness}
                  onChange={(e) =>
                    updateOscilloscopeConfig({ spiralTightness: parseFloat(e.target.value) })
                  }
                  className="w-full"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-slate-300 font-medium text-[11px]">Wave Glow</label>
                  <span className="font-mono text-cyan-300 text-[10px]">
                    {oscilloscopeConfig.glowStrength.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="3.0"
                  step="0.1"
                  value={oscilloscopeConfig.glowStrength}
                  onChange={(e) =>
                    updateOscilloscopeConfig({ glowStrength: parseFloat(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
            </div>

            {/* Translucent Envelope Fill */}
            <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-2">
              <label className="flex items-center justify-between cursor-pointer text-slate-300 text-[11px]">
                <span className="font-medium">Translucent Envelope Fill</span>
                <input
                  type="checkbox"
                  checked={oscilloscopeConfig.fill}
                  onChange={(e) => updateOscilloscopeConfig({ fill: e.target.checked })}
                  className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
                />
              </label>
              {oscilloscopeConfig.fill && (
                <input
                  type="range"
                  min="0.05"
                  max="0.6"
                  step="0.05"
                  value={oscilloscopeConfig.fillOpacity}
                  onChange={(e) =>
                    updateOscilloscopeConfig({ fillOpacity: parseFloat(e.target.value) })
                  }
                  className="w-full"
                />
              )}
            </div>

            {/* Waveform Layers Sub-deck */}
            <div className="pt-3 border-t border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-300 flex items-center gap-1.5 font-mono text-[11px] uppercase">
                  <Layers className="w-3.5 h-3.5 text-cyan-400" />
                  Waveform Layers
                </span>
                <button
                  onClick={addLayer}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs transition-all active:scale-95 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Layer</span>
                </button>
              </div>

              {oscilloscopeConfig.layers.map((layer) => (
                <div
                  key={layer.id}
                  className="p-3 rounded-xl bg-studio-900/80 border border-white/[0.08] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateLayer(layer.id, { enabled: !layer.enabled })}
                        className="text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        {layer.enabled ? (
                          <Eye className="w-3.5 h-3.5 text-cyan-400" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-slate-600" />
                        )}
                      </button>
                      <span className="font-medium text-slate-200 text-xs">{layer.name}</span>
                    </div>
                    <button
                      onClick={() => removeLayer(layer.id)}
                      className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer"
                      title="Delete layer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[10px]">
                    <div>
                      <label className="text-slate-400 block mb-1">Color</label>
                      <input
                        type="color"
                        value={layer.color}
                        onChange={(e) => updateLayer(layer.id, { color: e.target.value })}
                        className="w-full h-7 rounded border border-white/[0.1] bg-transparent cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1">Driver</label>
                      <select
                        value={layer.type}
                        onChange={(e) =>
                          updateLayer(layer.id, {
                            type: e.target.value as WaveformLayer['type'],
                          })
                        }
                        className="w-full h-7 bg-studio-950 border border-white/[0.1] rounded px-1 text-slate-200 text-[10px]"
                      >
                        <option value="waveform">Wave</option>
                        <option value="bass">Bass</option>
                        <option value="treble">Treble</option>
                        <option value="beat">Beat</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1">Amp</label>
                      <input
                        type="range"
                        min="0.2"
                        max="3.0"
                        step="0.1"
                        value={layer.amplitude}
                        onChange={(e) =>
                          updateLayer(layer.id, { amplitude: parseFloat(e.target.value) })
                        }
                        className="w-full mt-2"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 2: AUDIO REACTIVITY ================= */}
        {activeTab === 'reactivity' && (
          <div className="space-y-3.5">
            {[
              {
                label: 'Master Input Sensitivity',
                val: `${reactivity.sensitivity.toFixed(1)}×`,
                min: 0.2,
                max: 3.0,
                step: 0.1,
                raw: reactivity.sensitivity,
                onChange: (v: number) => updateReactivity({ sensitivity: v }),
              },
              {
                label: 'FFT & Envelope Smoothing',
                val: `${Math.round(reactivity.smoothing * 100)}%`,
                min: 0.05,
                max: 0.92,
                step: 0.05,
                raw: reactivity.smoothing,
                onChange: (v: number) => updateReactivity({ smoothing: v }),
              },
              {
                label: 'Bass Band Influence (20–150Hz)',
                val: `${reactivity.bassInfluence.toFixed(1)}×`,
                min: 0.0,
                max: 3.0,
                step: 0.1,
                raw: reactivity.bassInfluence,
                onChange: (v: number) => updateReactivity({ bassInfluence: v }),
              },
              {
                label: 'Midrange Influence (150Hz–2kHz)',
                val: `${reactivity.midInfluence.toFixed(1)}×`,
                min: 0.0,
                max: 3.0,
                step: 0.1,
                raw: reactivity.midInfluence,
                onChange: (v: number) => updateReactivity({ midInfluence: v }),
              },
              {
                label: 'Treble Air Influence (2k–20kHz)',
                val: `${reactivity.trebleInfluence.toFixed(1)}×`,
                min: 0.0,
                max: 3.0,
                step: 0.1,
                raw: reactivity.trebleInfluence,
                onChange: (v: number) => updateReactivity({ trebleInfluence: v }),
              },
              {
                label: 'Beat Transient Punch',
                val: `${reactivity.beatInfluence.toFixed(1)}×`,
                min: 0.0,
                max: 3.0,
                step: 0.1,
                raw: reactivity.beatInfluence,
                onChange: (v: number) => updateReactivity({ beatInfluence: v }),
              },
            ].map((item) => (
              <div
                key={item.label}
                className="p-3 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1.5"
              >
                <div className="flex justify-between items-center">
                  <label className="text-slate-300 font-medium">{item.label}</label>
                  <span className="font-mono text-cyan-300 text-[10px] px-2 py-0.5 rounded bg-studio-950 border border-white/[0.08]">
                    {item.val}
                  </span>
                </div>
                <input
                  type="range"
                  min={item.min}
                  max={item.max}
                  step={item.step}
                  value={item.raw}
                  onChange={(e) => item.onChange(parseFloat(e.target.value))}
                  className="w-full"
                />
              </div>
            ))}

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-slate-300 font-medium text-[11px]">Attack</label>
                  <span className="font-mono text-cyan-300 text-[10px]">
                    {Math.round(reactivity.attack * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={reactivity.attack}
                  onChange={(e) => updateReactivity({ attack: parseFloat(e.target.value) })}
                  className="w-full"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-slate-300 font-medium text-[11px]">Release</label>
                  <span className="font-mono text-cyan-300 text-[10px]">
                    {Math.round(reactivity.decay * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.05"
                  max="0.95"
                  step="0.05"
                  value={reactivity.decay}
                  onChange={(e) => updateReactivity({ decay: parseFloat(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 3: COLORS ================= */}
        {activeTab === 'colors' && (
          <div className="space-y-4">
            <div>
              <span className="text-[10px] font-mono uppercase text-slate-400 tracking-wider block mb-2 font-bold">
                Curated Color Palettes
              </span>
              <div className="grid grid-cols-2 gap-2">
                {Object.values(PALETTES).map((pal) => (
                  <button
                    key={pal.name}
                    onClick={() => setColors(pal)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      colors.name === pal.name
                        ? 'border-cyan-400 bg-cyan-950/60 text-cyan-200 shadow-[0_0_12px_rgba(0,240,255,0.2)]'
                        : 'border-white/[0.08] bg-studio-900/80 hover:bg-studio-850 text-slate-300'
                    }`}
                  >
                    <div className="font-semibold text-xs mb-1.5">{pal.name}</div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/[0.2]"
                        style={{ backgroundColor: pal.primary }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/[0.2]"
                        style={{ backgroundColor: pal.secondary }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/[0.2]"
                        style={{ backgroundColor: pal.accent }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.08] space-y-2">
              <span className="text-[10px] font-mono uppercase text-slate-400 tracking-wider block font-bold">
                Custom Color Adjustments
              </span>

              {(
                [
                  ['primary', 'Primary Wave Color'],
                  ['secondary', 'Secondary Accent'],
                  ['accent', 'Highlight / Peak Cap'],
                  ['glow', 'Phosphor Glow Aura'],
                  ['background', 'Stage Background'],
                ] as const
              ).map(([key, label]) => (
                <div
                  key={key}
                  className="flex items-center justify-between p-2 rounded-lg bg-studio-900/60 border border-white/[0.06]"
                >
                  <span className="text-slate-300">{label}</span>
                  <input
                    type="color"
                    value={colors[key]}
                    onChange={(e) => updateCustomColor(key, e.target.value)}
                    className="w-7 h-7 rounded border border-white/[0.1] bg-transparent cursor-pointer"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= TAB 4: EFFECTS ================= */}
        {activeTab === 'effects' && (
          <div className="space-y-3.5">
            <div className="p-3 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-slate-300 font-medium">Glow / Bloom</label>
                <span className="font-mono text-cyan-300 text-[10px] px-2 py-0.5 rounded bg-studio-950 border border-white/[0.08]">
                  {Math.round(effects.glow * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.0"
                max="1.0"
                step="0.05"
                value={effects.glow}
                onChange={(e) => updateEffects({ glow: parseFloat(e.target.value) })}
                className="w-full"
              />
            </div>

            <div className="p-3 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-slate-300 font-medium">Motion Trails (Persistence)</label>
                <span className="font-mono text-cyan-300 text-[10px] px-2 py-0.5 rounded bg-studio-950 border border-white/[0.08]">
                  {Math.round(effects.trail * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0.0"
                max="0.95"
                step="0.05"
                value={effects.trail}
                onChange={(e) => updateEffects({ trail: parseFloat(e.target.value) })}
                className="w-full"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-slate-300 font-medium text-[11px]">Beat Pulse</label>
                  <span className="font-mono text-cyan-300 text-[10px]">
                    {effects.pulseIntensity.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="2.5"
                  step="0.1"
                  value={effects.pulseIntensity}
                  onChange={(e) => updateEffects({ pulseIntensity: parseFloat(e.target.value) })}
                  className="w-full"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-slate-300 font-medium text-[11px]">Rotation</label>
                  <span className="font-mono text-cyan-300 text-[10px]">
                    {effects.rotationSpeed.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="-1.5"
                  max="1.5"
                  step="0.05"
                  value={effects.rotationSpeed}
                  onChange={(e) => updateEffects({ rotationSpeed: parseFloat(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>

            {/* Radial Symmetry for Standard Visualizers */}
            <div>
              <label className="text-slate-300 text-[11px] block mb-1.5 font-medium">
                Radial Symmetry Folding
              </label>
              <div className="grid grid-cols-5 gap-1.5 font-mono">
                {[1, 2, 4, 6, 8].map((sym) => (
                  <button
                    key={sym}
                    onClick={() => updateEffects({ symmetry: sym })}
                    className={`py-1.5 rounded-lg border text-xs cursor-pointer transition-all ${
                      effects.symmetry === sym
                        ? 'border-cyan-400 bg-cyan-950 text-cyan-300 font-bold'
                        : 'border-white/[0.08] bg-studio-900/80 text-slate-400 hover:text-white'
                    }`}
                  >
                    {sym}×
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-slate-300 font-medium text-[11px]">Chromatic</label>
                  <span className="font-mono text-cyan-300 text-[10px]">
                    {Math.round(effects.chromaticAberration * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="1.0"
                  step="0.05"
                  value={effects.chromaticAberration}
                  onChange={(e) =>
                    updateEffects({ chromaticAberration: parseFloat(e.target.value) })
                  }
                  className="w-full"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-studio-900/60 border border-white/[0.06] space-y-1">
                <div className="flex justify-between items-center">
                  <label className="text-slate-300 font-medium text-[11px]">CRT Scanlines</label>
                  <span className="font-mono text-cyan-300 text-[10px]">
                    {Math.round(effects.noise * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="0.6"
                  step="0.05"
                  value={effects.noise}
                  onChange={(e) => updateEffects({ noise: parseFloat(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-cyan-950/25 border border-cyan-500/30 space-y-2">
              <label className="flex items-center justify-between cursor-pointer text-cyan-200 text-[11px]">
                <span className="font-semibold font-mono text-[10px] uppercase">
                  WebGL2 GPU Shader Pipeline
                </span>
                <input
                  type="checkbox"
                  checked={effects.webglShaders !== false}
                  onChange={(e) => updateEffects({ webglShaders: e.target.checked })}
                  className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
                />
              </label>
              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-slate-300 text-[11px]">CRT Barrel Curvature</span>
                  <span className="font-mono text-cyan-300 text-[10px]">
                    {Math.round((effects.crtCurvature || 0) * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.0"
                  max="0.45"
                  step="0.05"
                  value={effects.crtCurvature || 0}
                  onChange={(e) =>
                    updateEffects({ crtCurvature: parseFloat(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.08] space-y-2">
              <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-studio-900/60 border border-white/[0.06] text-slate-300 text-[11px] hover:border-cyan-500/30">
                <input
                  type="checkbox"
                  checked={effects.cameraShake}
                  onChange={(e) => updateEffects({ cameraShake: e.target.checked })}
                  className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
                />
                <span>Camera Shake on Heavy Kick</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-studio-900/60 border border-white/[0.06] text-slate-300 text-[11px] hover:border-cyan-500/30">
                <input
                  type="checkbox"
                  checked={effects.particles}
                  onChange={(e) => updateEffects({ particles: e.target.checked })}
                  className="rounded bg-studio-800 border-white/[0.1] text-cyan-500 focus:ring-0"
                />
                <span>Atmospheric Particles</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer p-2 rounded-lg bg-studio-900/60 border border-emerald-500/30 text-emerald-400 text-[11px] hover:border-emerald-500/60 font-medium">
                <input
                  type="checkbox"
                  checked={effects.transparentBg}
                  onChange={(e) => updateEffects({ transparentBg: e.target.checked })}
                  className="rounded bg-studio-800 border-white/[0.1] text-emerald-500 focus:ring-0"
                />
                <span>Transparent Background (Alpha Video)</span>
              </label>
            </div>
          </div>
        )}

        {/* ================= TAB 5: PRESETS ================= */}
        {activeTab === 'presets' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-300 font-mono text-[11px] uppercase">
                Preset Vault
              </span>
              <div className="flex items-center gap-1">
                <input
                  ref={presetFileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportPresets}
                  className="hidden"
                />
                <button
                  onClick={() => presetFileInputRef.current?.click()}
                  className="p-1.5 rounded-lg bg-studio-900 hover:bg-studio-800 border border-white/[0.08] text-slate-300 hover:text-cyan-300 cursor-pointer"
                  title="Import Presets JSON"
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleExportPresets}
                  className="p-1.5 rounded-lg bg-studio-900 hover:bg-studio-800 border border-white/[0.08] text-slate-300 hover:text-cyan-300 cursor-pointer"
                  title="Export Custom Presets & State JSON"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setShowSavePreset(!showSavePreset)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
            </div>

            {presetMessage && (
              <div className="p-2 rounded-lg bg-cyan-950/60 border border-cyan-500/40 text-cyan-200 text-[10px] font-mono text-center">
                {presetMessage}
              </div>
            )}

            {showSavePreset && (
              <div className="p-3.5 rounded-xl bg-studio-900/90 border border-cyan-500/50 space-y-2 shadow-lg">
                <input
                  type="text"
                  placeholder="Preset Name (saves XY & Wave state)"
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  className="w-full bg-studio-950 border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-slate-200 text-xs focus:outline-none focus:border-cyan-500/60"
                />
                <input
                  type="text"
                  placeholder="Short description..."
                  value={newPresetDesc}
                  onChange={(e) => setNewPresetDesc(e.target.value)}
                  className="w-full bg-studio-950 border border-white/[0.1] rounded-lg px-2.5 py-1.5 text-slate-200 text-xs focus:outline-none focus:border-cyan-500/60"
                />
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    onClick={() => setShowSavePreset(false)}
                    className="px-2.5 py-1 rounded-lg text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      if (newPresetName.trim()) {
                        saveCustomPreset(newPresetName, newPresetDesc);
                        setNewPresetName('');
                        setNewPresetDesc('');
                        setShowSavePreset(false);
                      }
                    }}
                    className="px-3 py-1 rounded-lg bg-cyan-500 text-slate-950 font-bold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              {presets.map((preset) => {
                const isActive = preset.id === activePresetId;
                const isCustom = preset.id.startsWith('custom_');

                return (
                  <div
                    key={preset.id}
                    onClick={() => loadPreset(preset.id)}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all flex items-start justify-between gap-2 ${
                      isActive
                        ? 'border-cyan-400 bg-cyan-950/60 text-cyan-200 shadow-[0_0_12px_rgba(0,240,255,0.2)]'
                        : 'border-white/[0.08] bg-studio-900/80 hover:bg-studio-850 hover:border-white/[0.14]'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-xs font-semibold ${
                            isActive ? 'text-white' : 'text-slate-300'
                          }`}
                        >
                          {preset.name}
                        </span>
                        {isCustom && (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-amber-950 text-amber-300 border border-amber-800">
                            USER
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-2 font-mono">
                        {preset.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      {isCustom && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteCustomPreset(preset.id);
                          }}
                          className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          title="Delete custom preset"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {isActive && <Check className="w-4 h-4 text-cyan-400" />}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-white/[0.08]">
              <button
                onClick={resetCurrent}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-studio-900 hover:bg-studio-850 text-slate-300 hover:text-white border border-white/[0.08] transition-all text-xs font-mono cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Preset Default</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
