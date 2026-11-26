import { IVisualizerRenderer, RenderContext } from '../../rendering/types';

/**
 * Cymatic Chladni Nodal Plate & Sacred Harmonic Mandala Visualizer.
 * Computes coupled polar standing-wave interference patterns modulated by live spectral bands.
 */
export class HarmonicMandalaRenderer implements IVisualizerRenderer {
  private phase = 0;

  public render(rc: RenderContext): void {
    const { ctx, width, height, analysis, colors, effects, deltaTime } = rc;
    const {
      bass,
      lowMid,
      mid,
      treble,
      spectralCentroid = 0.3,
      beat,
      beatStrength,
      waveform,
    } = analysis;

    this.phase += deltaTime * (0.45 + bass * 0.9);

    const cx = width / 2;
    const cy = height / 2;
    const maxR = Math.min(width, height) * 0.41 * (1 + (beat ? beatStrength * 0.14 : 0));

    // Chladni integer mode numbers (n, m) selected smoothly by spectral centroid & mid energy
    const n = 4 + Math.floor(spectralCentroid * 4) * 2; // 4, 6, 8, 10
    const m = 3 + Math.floor((lowMid + mid) * 2.5);

    ctx.save();
    ctx.translate(cx, cy);
    if (effects.glow > 0.05) {
      ctx.shadowBlur = effects.glow * 24;
      ctx.shadowColor = colors.glow || colors.primary;
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const shells = 4;
    const steps = 360;

    for (let shell = 0; shell < shells; shell++) {
      const shellFrac = (shell + 1) / shells;
      const baseShellR = maxR * (0.28 + shellFrac * 0.68);
      const rotDir = shell % 2 === 0 ? 1 : -1;
      const shellPhase = this.phase * rotDir * (0.6 + shell * 0.25);

      ctx.strokeStyle =
        shell === 0
          ? '#ffffff'
          : shell === 1
            ? colors.primary
            : shell === 2
              ? colors.accent
              : colors.secondary;
      ctx.lineWidth = Math.max(1.2, 3.2 - shell * 0.5 + bass * 1.5);
      ctx.globalAlpha = 0.92 - shell * 0.14;

      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = (i % steps) / steps;
        const theta = t * Math.PI * 2;
        const waveSample = waveform[Math.floor(t * waveform.length)] || 0;

        // Coupled Chladni nodal standing wave equation
        const nodalA = Math.cos(n * theta + shellPhase) * Math.cos(m * theta - shellPhase * 0.5);
        const nodalB = Math.sin((n + 2) * theta - shellPhase * 0.8) * (0.35 + treble * 0.65);
        const r =
          baseShellR *
          (1 +
            nodalA * (0.18 + bass * 0.28) +
            nodalB * 0.12 +
            waveSample * 0.08);

        const x = Math.cos(theta) * r;
        const y = Math.sin(theta) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Sacred Geometric Chord Lattice connecting harmonic anti-nodes
    ctx.globalAlpha = 0.28 + beatStrength * 0.35;
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 1.0;
    const petals = n * 2;
    const chordR = maxR * 0.52;
    ctx.beginPath();
    for (let p = 0; p < petals; p++) {
      const a1 = (p / petals) * Math.PI * 2 + this.phase * 0.25;
      const a2 = (((p + 3) % petals) / petals) * Math.PI * 2 + this.phase * 0.25;
      ctx.moveTo(Math.cos(a1) * chordR, Math.sin(a1) * chordR);
      ctx.lineTo(Math.cos(a2) * chordR, Math.sin(a2) * chordR);
    }
    ctx.stroke();

    ctx.restore();
  }
}
