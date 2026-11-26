import React, { useEffect, useRef, useState } from 'react';
import { Activity, X, Zap } from 'lucide-react';
import { useVisualizerStore } from '../../state/useVisualizerStore';
import { audioEngine } from '../../audio/AudioEngine';
import { AudioAnalysis } from '../../types';

export const AudioDebugPanel: React.FC = () => {
  const { debugPanelOpen, toggleDebugPanel, reactivity } = useVisualizerStore();
  const [analysis, setAnalysis] = useState<AudioAnalysis | null>(null);
  const miniSpecRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!debugPanelOpen) return;

    let animId: number;
    const update = () => {
      const data = audioEngine.getLatestCachedAnalysis() || audioEngine.getAnalysis(reactivity);
      if (data) {
        setAnalysis({ ...data });

        // Draw live 48-bar mini FFT spectrum
        const canvas = miniSpecRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);
          const bars = 48;
          const bw = w / bars;
          for (let i = 0; i < bars; i++) {
            const idx = Math.min(
              data.frequencyDataNormalized.length - 1,
              Math.floor(Math.pow(i / bars, 1.6) * data.frequencyDataNormalized.length * 0.7)
            );
            const mag = data.frequencyDataNormalized[idx] || 0;
            const bh = Math.max(1, mag * h);
            ctx.fillStyle = i < 12 ? '#f43f5e' : i < 28 ? '#00f0ff' : '#a855f7';
            ctx.fillRect(i * bw, h - bh, Math.max(1, bw - 1), bh);
          }
        }
      }
      animId = requestAnimationFrame(update);
    };

    animId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animId);
  }, [debugPanelOpen, reactivity]);

  if (!debugPanelOpen) return null;

  const corr = analysis?.stereoCorrelation ?? 0;
  // Map -1..+1 to 0%..100%
  const corrPct = Math.max(0, Math.min(100, ((corr + 1) / 2) * 100));

  return (
    <div className="absolute top-14 left-3 lg:left-76 w-72 sm:w-80 bg-studio-900/95 backdrop-blur-2xl border border-white/[0.1] rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] p-4 z-40 select-none">
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-100 uppercase tracking-wider font-mono">
              FFT & Phase Telemetry
            </span>
            <span className="text-[9px] text-cyan-400/80 font-mono block">
              2048-Pt FFT · True Stereo Correlation
            </span>
          </div>
        </div>
        <button
          onClick={toggleDebugPanel}
          className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-studio-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-3 space-y-3 text-xs font-mono">
        {/* Live Mini FFT Spectrum */}
        <div className="p-2 rounded-xl bg-studio-950/90 border border-white/[0.08]">
          <canvas ref={miniSpecRef} width={280} height={42} className="w-full h-10 block" />
        </div>

        {/* Beat Transient Detector */}
        <div className="p-2.5 rounded-xl bg-studio-950/90 border border-white/[0.08] flex items-center justify-between shadow-inner">
          <div className="flex items-center gap-2">
            <Zap
              className={`w-4 h-4 ${
                analysis?.beat ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
              }`}
            />
            <span className="text-slate-300 font-semibold text-[11px]">Onset Transient:</span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                analysis?.beat
                  ? 'bg-amber-500/25 text-amber-300 border border-amber-500/60 shadow-[0_0_10px_rgba(245,158,11,0.4)]'
                  : 'bg-studio-900 text-slate-500 border border-white/[0.06]'
              }`}
            >
              {analysis?.beat ? 'TRIGGERED' : 'IDLE'}
            </span>
            <div
              className={`w-2.5 h-2.5 rounded-full transition-all duration-75 ${
                analysis?.beat
                  ? 'bg-amber-400 shadow-[0_0_10px_rgba(245,158,11,1)] scale-125'
                  : 'bg-studio-800'
              }`}
            />
          </div>
        </div>

        {/* Stereo Phase Correlation Meter (-1 .. 0 .. +1) */}
        <div className="space-y-1">
          <div className="flex justify-between text-[10px]">
            <span className="text-slate-400">Stereo Correlation (L/R)</span>
            <span className={corr < 0 ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'}>
              {corr >= 0 ? `+${corr.toFixed(2)}` : corr.toFixed(2)}
            </span>
          </div>
          <div className="relative h-2 w-full bg-studio-950 rounded-full border border-white/[0.08] overflow-hidden">
            <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-white/30" />
            <div
              className="absolute top-0 bottom-0 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(0,240,255,0.9)] -translate-x-1/2 transition-all duration-75"
              style={{ left: `${corrPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[8px] text-slate-500">
            <span>-1 ANTI</span>
            <span>0 WIDE XY</span>
            <span>+1 MONO</span>
          </div>
        </div>

        {/* Real-time Frequency Band Meters */}
        <div className="space-y-1.5">
          {[
            { label: 'Bass (20-150Hz)', val: analysis?.bass || 0, color: 'from-rose-500 to-red-400' },
            { label: 'Low-Mid (150-400Hz)', val: analysis?.lowMid || 0, color: 'from-amber-500 to-yellow-400' },
            { label: 'Midrange (400-2kHz)', val: analysis?.mid || 0, color: 'from-emerald-500 to-green-400' },
            { label: 'High-Mid (2-6kHz)', val: analysis?.highMid || 0, color: 'from-sky-500 to-cyan-400' },
            { label: 'Treble Air (6-20kHz)', val: analysis?.treble || 0, color: 'from-indigo-500 to-purple-400' },
            { label: 'Spectral Centroid', val: analysis?.spectralCentroid || 0, color: 'from-cyan-400 to-teal-300' },
            { label: 'RMS Loudness', val: analysis?.rms || 0, color: 'from-fuchsia-500 to-pink-400' },
          ].map((item) => (
            <div key={item.label} className="space-y-0.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-slate-400">{item.label}</span>
                <span className="text-cyan-300 font-bold">{Math.round(item.val * 100)}%</span>
              </div>
              <div className="h-1.5 w-full bg-studio-950 rounded-full overflow-hidden border border-white/[0.06]">
                <div
                  className={`h-full bg-gradient-to-r ${item.color} transition-all duration-75`}
                  style={{ width: `${Math.min(100, item.val * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
