import React, { useEffect, useRef, useState } from 'react';

interface LiveBenchSectionProps {
  onOpenStudioWithRatio?: (rx: number, ry: number) => void;
}

const BENCH_RATIOS = [
  { label: '1:2 OCTAVE', rx: 1, ry: 2 },
  { label: '2:3 FIFTH', rx: 2, ry: 3 },
  { label: '3:4 FOURTH', rx: 3, ry: 4 },
  { label: '3:5 SIXTH', rx: 3, ry: 5 },
  { label: '5:7 SEPTIMAL', rx: 5, ry: 7 },
];

export const LiveBenchSection: React.FC<LiveBenchSectionProps> = ({ onOpenStudioWithRatio }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedRatio, setSelectedRatio] = useState(BENCH_RATIOS[1]);
  const [livePhaseDeg, setLivePhaseDeg] = useState(90);
  const pointerPhaseRef = useRef<{ offset: number; active: boolean }>({ offset: 0, active: false });
  const ratioRef = useRef(selectedRatio);
  ratioRef.current = selectedRatio;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId: number;
    let phase = Math.PI / 2;
    let frame = 0;

    const render = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(280, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      // Phosphor persistence clear on #0D0D0F ink plate
      ctx.fillStyle = 'rgba(13, 13, 15, 0.24)';
      ctx.fillRect(0, 0, w, h);

      // Hairline reticle crosshairs
      const cx = w / 2;
      const cy = h / 2;
      const r = Math.min(w, h) * 0.37;

      ctx.strokeStyle = 'rgba(239, 239, 238, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      if (!isReduced) {
        phase += pointerPhaseRef.current.active ? 0.008 : 0.018;
      }
      const effPhase = phase + pointerPhaseRef.current.offset;
      const { rx, ry } = ratioRef.current;

      frame++;
      if (frame % 6 === 0) {
        setLivePhaseDeg(Math.round(((effPhase * 180) / Math.PI) % 360));
      }

      // Outer signal glow trace (#2F5BFF / #7C97FF)
      const steps = 520;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.shadowBlur = 18;
      ctx.shadowColor = '#2F5BFF';
      ctx.strokeStyle = '#7C97FF';
      ctx.lineWidth = 2.4;

      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const px = cx + Math.sin(t * rx + effPhase) * r;
        const py = cy + Math.sin(t * ry) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Crisp inner cathode filament
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#EFEFEE';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.restore();

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * Math.PI * 2;
    pointerPhaseRef.current = { offset: nx, active: true };
  };

  return (
    <section
      id="bench"
      className="relative w-full bg-[#0D0D0F] text-[#EFEFEE] py-24 px-6 md:px-12 border-b border-[#EFEFEE]/12 overflow-hidden isolate"
    >
      <div className="absolute top-6 left-6 md:left-12 font-mono text-[10px] tracking-[0.16em] uppercase text-[#6E6F76] flex items-center gap-3">
        <span className="w-1.5 h-1.5 rounded-full bg-[#7C97FF]"></span>
        <span>LIVE BENCH</span>
        <span className="text-[#EFEFEE]/20">/</span>
        <span>INTERACTIVE XY LISSAJOUS CALIBRATOR</span>
      </div>

      <div className="absolute top-6 right-6 md:right-12 font-mono text-[10px] tracking-[0.16em] uppercase text-[#7C97FF] hidden md:block">
        PHASE Δφ // {String(Math.abs(livePhaseDeg)).padStart(3, '0')}°
      </div>

      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center mt-6">
        <div className="lg:col-span-5 flex flex-col gap-5 reveal-init">
          <div className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#7C97FF]">
            REAL-TIME VECTOR SYNTHESIS
          </div>
          <h2
            className="font-display font-black uppercase tracking-[-0.045em] text-[#EFEFEE]"
            style={{ fontSize: 'clamp(28px, 4vw, 52px)', lineHeight: 0.92 }}
          >
            Test harmonic ratios on the <span className="text-[#7C97FF]">live CRT plate.</span>
          </h2>
          <p className="text-sm text-[#EFEFEE]/70 leading-relaxed max-w-[40ch]">
            Select an acoustic frequency interval below or sweep your cursor across the reticle to inspect phase-locked orthogonal trajectories before launching the full 20-preset studio.
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {BENCH_RATIOS.map((item) => {
              const active = item.label === selectedRatio.label;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setSelectedRatio(item)}
                  className={`px-3.5 py-2 rounded-full font-mono text-[10px] tracking-[0.14em] uppercase transition-all cursor-pointer border ${
                    active
                      ? 'bg-[#EFEFEE] text-[#0D0D0F] border-[#EFEFEE] font-semibold'
                      : 'bg-transparent text-[#EFEFEE]/75 border-[#EFEFEE]/20 hover:border-[#7C97FF] hover:text-[#EFEFEE]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="pt-3">
            <button
              type="button"
              onClick={() => onOpenStudioWithRatio?.(selectedRatio.rx, selectedRatio.ry)}
              className="rounded-full px-6 py-3 bg-[#2F5BFF] text-[#EFEFEE] font-mono text-[11px] tracking-[0.14em] uppercase hover:bg-[#7C97FF] hover:text-[#0D0D0F] transition-colors inline-flex items-center gap-2.5 cursor-pointer"
            >
              <span>OPEN {selectedRatio.rx}:{selectedRatio.ry} PATCH IN STUDIO</span>
              <span>→</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 reveal-init delay-150">
          <div className="border border-[#EFEFEE]/15 bg-[#0D0D0F] p-4 md:p-6">
            <div className="flex justify-between items-center pb-3 mb-3 border-b border-[#EFEFEE]/10 font-mono text-[10px] tracking-[0.14em] uppercase text-[#6E6F76]">
              <span className="text-[#EFEFEE]">
                RATIO {selectedRatio.rx}:{selectedRatio.ry} // X(t) = SIN({selectedRatio.rx}ωt + φ)
              </span>
              <span>HOVER TO SCRUB PHASE</span>
            </div>
            <div className="w-full aspect-[16/10] relative">
              <canvas
                ref={canvasRef}
                onPointerMove={handlePointerMove}
                onPointerLeave={() => {
                  pointerPhaseRef.current.active = false;
                }}
                className="w-full h-full block cursor-crosshair"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
