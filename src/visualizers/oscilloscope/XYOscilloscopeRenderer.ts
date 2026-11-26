import { IVisualizerRenderer, RenderContext } from '../../rendering/types';
import {
  XYOscilloscopeConfig,
  XYLayerConfig,
  XYSignalSource,
  AudioAnalysis,
  ColorPalette,
} from '../../types';

interface XYParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export class XYOscilloscopeRenderer implements IVisualizerRenderer {
  // Pre-allocated typed arrays to prevent GC allocation in 60fps render loop
  private readonly maxPoints = 2048;
  private ptsX = new Float32Array(this.maxPoints);
  private ptsY = new Float32Array(this.maxPoints);
  private ptsV = new Float32Array(this.maxPoints); // instantaneous segment velocity

  // Dynamic phase & animation state
  private phaseX = 0;
  private phaseY = 0;
  private autoRotation = 0;
  private beatRotation = 0;
  private morphRatio = 1.0;
  private targetRatio = 1.0;
  private generativeTime = 0;

  // Particle emission pool
  private particles: XYParticle[] = [];
  private readonly maxParticles = 320;

  constructor() {
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 60,
        color: '#00f0ff',
        size: 2,
      });
    }
  }

  public reset(): void {
    this.phaseX = 0;
    this.phaseY = 0;
    this.autoRotation = 0;
    this.beatRotation = 0;
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].life = 0;
    }
  }

  public render(rc: RenderContext): void {
    const { ctx, width, height, analysis, colors, effects, deltaTime } = rc;
    const xyConfig: XYOscilloscopeConfig = {
      ...this.getDefaultXYConfig(),
      ...(rc.xyConfig || {}),
    };

    const {
      sourceMode,
      beamStyle,
      freqRatioX,
      freqRatioY,
      reactiveFrequencyRatio,
      phaseSpeed,
      reactivePhase,
      ampX,
      ampY,
      overallScale,
      thickness,
      reactiveLineWidth,
      velocityModulation,
      distortionType,
      distortionAmount,
      polarMode,
      polarRings,
      symmetry,
      glowIntensity,
      glowRadius,
      gradientAlongCurve,
      gradientStartColor,
      gradientMidColor,
      gradientEndColor,
      particleEmission,
      particleRate,
      zoom,
      panX,
      panY,
      rotation,
      rotationSpeed,
      beatRotationImpulse,
      layers,
      generativeMode,
      generativeMorphSpeed,
    } = xyConfig;

    const { waveform, waveformLeft, waveformRight, bass, mid, treble, beat, beatStrength } =
      analysis;

    // 1. Dynamic Phase, Generative Morphing & Ratio Updates
    const morphSpd = generativeMorphSpeed ?? 0.5;
    if (generativeMode) {
      this.generativeTime += deltaTime * morphSpd;
    }

    const pSpeed = phaseSpeed ?? 0.4;
    const pAdvance =
      deltaTime * pSpeed +
      (reactivePhase ? bass * deltaTime * 3.0 : 0) +
      (generativeMode ? Math.sin(this.generativeTime * 0.7) * deltaTime * 0.6 : 0);

    this.phaseX = (this.phaseX + pAdvance) % (Math.PI * 2);
    this.phaseY =
      (this.phaseY + pAdvance * (freqRatioY / Math.max(0.1, freqRatioX))) % (Math.PI * 2);

    const effPhaseX = this.phaseX + (xyConfig.phaseX || 0);
    const effPhaseY = this.phaseY + (xyConfig.phaseY || 0);

    if (generativeMode) {
      // Smooth continuous harmonic sweep across consonant ratios
      this.targetRatio =
        1.0 +
        (freqRatioY / Math.max(0.1, freqRatioX)) *
          (0.65 + 0.55 * (0.5 + 0.5 * Math.sin(this.generativeTime * 0.45)));
    } else if (reactiveFrequencyRatio) {
      this.targetRatio =
        (freqRatioY / Math.max(0.1, freqRatioX)) + Math.floor(bass * 4) * 0.25;
    } else {
      this.targetRatio = freqRatioY / Math.max(0.1, freqRatioX);
    }
    this.morphRatio += (this.targetRatio - this.morphRatio) * Math.min(1.0, deltaTime * 3.0);

    // Rotation updates
    this.autoRotation += deltaTime * (rotationSpeed ?? 0.1);
    if (beatRotationImpulse && beat && beatStrength > 0.3) {
      this.beatRotation += beatStrength * 0.15;
    }
    this.beatRotation *= 0.94;

    const totalRotation =
      ((rotation || 0) * Math.PI) / 180 + this.autoRotation + this.beatRotation;

    // View Center & Scale
    const cx = width / 2 + (panX || 0);
    const cy = height / 2 + (panY || 0);
    const baseRadius =
      Math.min(width, height) * 0.38 * (overallScale || 1.0) * (zoom || 1.0);
    const pulseFactor =
      1.0 + (beat ? beatStrength * 0.25 * (effects.pulseIntensity ?? 1.0) : 0);

    // 2. Trajectory Points Generation
    const numPoints = Math.min(this.maxPoints, 960);
    const waveL = waveformLeft || waveform;
    const waveR = waveformRight || waveform;

    let prevX = 0;
    let prevY = 0;
    let velocitySum = 0;

    for (let i = 0; i < numPoints; i++) {
      const t = i / numPoints;
      const angle = t * Math.PI * 2;
      const [rawX, rawY] = this.sampleXYPair(
        sourceMode,
        t,
        angle,
        effPhaseX,
        effPhaseY,
        freqRatioX || 1,
        this.morphRatio * (freqRatioX || 1),
        waveform,
        waveL,
        waveR,
        analysis
      );

      // Apply Amplitude and Scaling
      let px = rawX * (ampX || 1.0) * baseRadius * pulseFactor;
      let py = rawY * (ampY || 1.0) * baseRadius * pulseFactor;

      // 3. Distortion Pipeline (including generative organic breathing)
      const activeDistType =
        distortionType !== 'none'
          ? distortionType
          : generativeMode
            ? 'radial'
            : 'none';

      if (activeDistType && activeDistType !== 'none') {
        const baseDist =
          distortionType !== 'none'
            ? distortionAmount ?? 0.2
            : 0.14 * (0.5 + 0.5 * Math.sin(this.generativeTime * 0.8));
        const dAmt = baseDist * (1.0 + mid * 1.4);

        if (activeDistType === 'radial') {
          const r = Math.sqrt(px * px + py * py);
          const disp = Math.sin(r * 0.045 - effPhaseX * 2) * dAmt * 38;
          const theta = Math.atan2(py, px);
          px += Math.cos(theta) * disp;
          py += Math.sin(theta) * disp;
        } else if (activeDistType === 'wave') {
          const origPx = px;
          px += Math.sin(py * 0.03 + effPhaseX) * dAmt * 30;
          py += Math.cos(origPx * 0.03 + effPhaseY) * dAmt * 30;
        } else if (activeDistType === 'noise') {
          // Smooth band-limited deterministic harmonic noise (no harsh random spikes)
          const noiseX =
            Math.sin(t * Math.PI * 24 + effPhaseX * 3) * 0.6 +
            Math.cos(t * Math.PI * 52 - effPhaseY * 2) * 0.4;
          const noiseY =
            Math.cos(t * Math.PI * 28 + effPhaseY * 3) * 0.6 +
            Math.sin(t * Math.PI * 48 + effPhaseX * 2) * 0.4;
          px += noiseX * dAmt * 22 * (1 + treble);
          py += noiseY * dAmt * 22 * (1 + treble);
        } else if (activeDistType === 'frequency') {
          const binIdx = Math.min(
            analysis.frequencyDataNormalized.length - 1,
            Math.floor(t * analysis.frequencyDataNormalized.length * 0.65)
          );
          const freqMag = analysis.frequencyDataNormalized[binIdx] || 0;
          px *= 1.0 + freqMag * dAmt * 0.85;
          py *= 1.0 + freqMag * dAmt * 0.85;
        }
      }

      // 4. Optional Polar Transformation
      if (polarMode) {
        const rings = Math.max(1, polarRings || 1);
        const normR = Math.sqrt(px * px + py * py) / Math.max(1, baseRadius);
        const normAngle = Math.atan2(py, px) * rings + angle;
        const radiusMapped = baseRadius * (0.35 + normR * 0.62);
        px = Math.cos(normAngle) * radiusMapped;
        py = Math.sin(normAngle) * radiusMapped;
      }

      this.ptsX[i] = px;
      this.ptsY[i] = py;

      if (i > 0) {
        const dx = px - prevX;
        const dy = py - prevY;
        const v = Math.sqrt(dx * dx + dy * dy);
        this.ptsV[i] = v;
        velocitySum += v;
      } else {
        this.ptsV[i] = 0;
      }
      prevX = px;
      prevY = py;
    }
    this.ptsV[0] = this.ptsV[1] || 1;
    const avgVelocity = Math.max(0.5, velocitySum / Math.max(1, numPoints - 1));

    // 5. Render Trajectory with Symmetry & Authentic Beam Shaders
    ctx.save();
    ctx.translate(cx, cy);
    if (totalRotation !== 0) {
      ctx.rotate(totalRotation);
    }

    let currentThickness = thickness || 3.0;
    if (reactiveLineWidth) {
      currentThickness += bass * 3.8 + (beat ? beatStrength * 2.8 : 0);
    }

    const glowAmt = (glowIntensity ?? 1.0) * (effects.glow ?? 0.8);
    const gRadius = glowRadius || 25;
    if (glowAmt > 0.05) {
      ctx.shadowBlur = glowAmt * gRadius;
      ctx.shadowColor = colors.glow || colors.primary;
    } else {
      ctx.shadowBlur = 0;
    }

    const symCount = Math.max(1, symmetry || 1);
    const symAngle = (Math.PI * 2) / symCount;

    for (let s = 0; s < symCount; s++) {
      ctx.save();
      if (s > 0) {
        ctx.rotate(s * symAngle);
        if (s % 2 === 1 && xyConfig.kaleidoscope) {
          ctx.scale(1, -1);
        }
      }

      this.renderBeamTrajectory(
        ctx,
        numPoints,
        currentThickness,
        beamStyle || 'neon',
        Boolean(gradientAlongCurve),
        colors,
        gradientStartColor,
        gradientMidColor,
        gradientEndColor,
        Boolean(velocityModulation),
        avgVelocity
      );

      ctx.restore();
    }

    ctx.restore();

    // 6. Particle Emission along trajectory
    if (particleEmission || effects.particles) {
      this.renderParticles(
        ctx,
        cx,
        cy,
        totalRotation,
        numPoints,
        bass,
        beat,
        beatStrength,
        particleRate || 60,
        colors,
        deltaTime
      );
    }

    // 7. Multi-Layer XY Curves
    if (layers && layers.length > 0) {
      for (const layer of layers) {
        if (layer.enabled) {
          this.renderLayer(
            rc,
            layer,
            cx,
            cy,
            baseRadius,
            pulseFactor,
            totalRotation,
            effPhaseX,
            effPhaseY
          );
        }
      }
    }
  }

  private sampleXYPair(
    sourceMode: XYSignalSource,
    t: number,
    angle: number,
    phaseX: number,
    phaseY: number,
    fx: number,
    fy: number,
    waveform: Float32Array,
    waveL: Float32Array,
    waveR: Float32Array,
    analysis: AudioAnalysis
  ): [number, number] {
    const waveLen = waveL.length || 1;
    const monoLen = waveform.length || 1;
    const { bass, mid, highMid, treble } = analysis;

    switch (sourceMode) {
      case 'stereo': {
        const sIdx = Math.min(waveLen - 1, Math.floor(t * waveLen));
        return [waveL[sIdx] * 1.45, waveR[sIdx] * 1.45];
      }
      case 'left': {
        const sIdx1 = Math.min(waveLen - 1, Math.floor(t * waveLen));
        const sIdx2 = (sIdx1 + Math.floor(waveLen * 0.25)) % waveLen;
        return [waveL[sIdx1] * 1.35, waveL[sIdx2] * 1.35];
      }
      case 'right': {
        const sIdx1 = Math.min(waveLen - 1, Math.floor(t * waveLen));
        const sIdx2 = (sIdx1 + Math.floor(waveLen * 0.25)) % waveLen;
        return [waveR[sIdx1] * 1.35, waveR[sIdx2] * 1.35];
      }
      case 'mono': {
        const sIdx = Math.min(monoLen - 1, Math.floor(t * monoLen));
        const sIdxLag = (sIdx + Math.floor(monoLen * 0.25)) % monoLen;
        return [waveform[sIdx] * 1.35, waveform[sIdxLag] * 1.35];
      }
      case 'bass-treble': {
        const sIdx = Math.min(monoLen - 1, Math.floor(t * monoLen));
        const rx = Math.sin(angle * fx + phaseX) * (0.62 + bass * 0.9) + waveform[sIdx] * 0.38;
        const ry =
          Math.cos(angle * Math.max(1, fy) + phaseY) * (0.62 + treble * 1.15) +
          waveform[(sIdx + 64) % monoLen] * 0.38;
        return [rx, ry];
      }
      case 'mid-high': {
        const sIdx = Math.min(monoLen - 1, Math.floor(t * monoLen));
        const rx = Math.sin(angle * fx + phaseX) * (0.68 + mid * 0.85) + waveform[sIdx] * 0.32;
        const ry =
          Math.cos(angle * Math.max(1, fy) + phaseY) * (0.68 + (highMid + treble) * 0.55) +
          waveform[(sIdx + 128) % monoLen] * 0.32;
        return [rx, ry];
      }
      case 'bass-mid': {
        const sIdx = Math.min(monoLen - 1, Math.floor(t * monoLen));
        const rx = Math.sin(angle * fx + phaseX) * (0.68 + bass * 0.95) + waveform[sIdx] * 0.32;
        const ry =
          Math.sin(angle * Math.max(1, fy) + phaseY) * (0.68 + mid * 0.95) +
          waveform[(sIdx + 80) % monoLen] * 0.32;
        return [rx, ry];
      }
      case 'synthesized':
      case 'custom':
      default: {
        const sIdx = Math.min(monoLen - 1, Math.floor(t * monoLen));
        const audioDisplacement = waveform[sIdx] * 0.32 * (1 + bass * 0.65);
        const rx = Math.sin(angle * fx + phaseX) + audioDisplacement;
        const ry = Math.sin(angle * fy + phaseY) + audioDisplacement * 0.82;
        return [rx, ry];
      }
    }
  }

  private getCurveColor(
    t: number,
    useGradient: boolean,
    fallback: string,
    gStart: string,
    gMid: string,
    gEnd: string
  ): string {
    if (!useGradient) return fallback;
    return t < 0.5
      ? this.lerpColor(gStart, gMid, t * 2)
      : this.lerpColor(gMid, gEnd, (t - 0.5) * 2);
  }

  /**
   * Computes authentic CRT electron-beam dwell factor:
   * Slower beam movement concentrates phosphor energy (brighter/wider),
   * while high-velocity jumps attenuate cleanly.
   */
  private getSegmentDwell(startIdx: number, endIdx: number, avgVelocity: number): number {
    let sum = 0;
    const count = Math.max(1, endIdx - startIdx);
    for (let i = startIdx; i < endIdx; i++) {
      sum += this.ptsV[i];
    }
    const segV = sum / count;
    const ratio = avgVelocity / (segV + avgVelocity * 0.45);
    return Math.max(0.42, Math.min(1.55, ratio));
  }

  private strokeFullPath(ctx: CanvasRenderingContext2D, numPoints: number, offset = 0) {
    ctx.beginPath();
    for (let i = 0; i < numPoints; i++) {
      const x = this.ptsX[i] + offset;
      const y = this.ptsY[i] + offset;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  private renderBeamTrajectory(
    ctx: CanvasRenderingContext2D,
    numPoints: number,
    baseThickness: number,
    style: string,
    useGradient: boolean,
    colors: ColorPalette,
    gradStart?: string,
    gradMid?: string,
    gradEnd?: string,
    velocityMod?: boolean,
    avgVelocity = 4
  ) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const gStart = gradStart || colors.primary || '#00f0ff';
    const gMid = gradMid || colors.accent || '#a855f7';
    const gEnd = gradEnd || colors.secondary || '#ff007f';

    // 1. PARTICLE STREAM BEAM STYLE
    if (style === 'particle') {
      ctx.save();
      const step = 3;
      for (let i = 0; i < numPoints; i += step) {
        const t = i / numPoints;
        const dwell = velocityMod
          ? Math.max(0.5, Math.min(1.7, avgVelocity / (this.ptsV[i] + avgVelocity * 0.4)))
          : 1.0;
        ctx.fillStyle = this.getCurveColor(t, useGradient, colors.primary, gStart, gMid, gEnd);
        ctx.globalAlpha = Math.min(1.0, 0.55 * dwell);
        ctx.beginPath();
        ctx.arc(this.ptsX[i], this.ptsY[i], Math.max(1.0, baseThickness * 0.52 * dwell), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // 2. MULTI-LINE HARMONIC BEAM STYLE
    if (style === 'multiline') {
      const offsets = [-4.5, 0, 4.5];
      offsets.forEach((off, idx) => {
        ctx.save();
        ctx.lineWidth = Math.max(1, baseThickness * (idx === 1 ? 1.0 : 0.52));
        ctx.globalAlpha = idx === 1 ? 0.95 : 0.62;
        const fallback = idx === 0 ? colors.secondary : idx === 1 ? colors.primary : colors.accent;
        if (useGradient && idx === 1) {
          this.strokeSegmented(ctx, numPoints, ctx.lineWidth, true, fallback, gStart, gMid, gEnd, velocityMod, avgVelocity);
        } else {
          ctx.strokeStyle = fallback;
          this.strokeFullPath(ctx, numPoints, off);
        }
        ctx.restore();
      });
      return;
    }

    // 3. SOFT DIFFUSED ELECTRON MIST STYLE
    if (style === 'soft') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const layers = [
        { mult: 3.6, alpha: 0.14 },
        { mult: 2.0, alpha: 0.32 },
        { mult: 0.95, alpha: 0.72 },
      ];
      for (const l of layers) {
        ctx.globalAlpha = l.alpha;
        this.strokeSegmented(
          ctx,
          numPoints,
          baseThickness * l.mult,
          useGradient,
          colors.primary,
          gStart,
          gMid,
          gEnd,
          velocityMod,
          avgVelocity
        );
      }
      ctx.restore();
      return;
    }

    // 4. NEON MULTI-PASS PHOSPHOR BLOOM + ELECTRON CORE (Supports Gradient + Velocity Dwell!)
    if (style === 'neon') {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // Pass 1: Wide outer phosphor bloom halo
      ctx.globalAlpha = 0.32;
      this.strokeSegmented(
        ctx,
        numPoints,
        baseThickness * 2.9,
        useGradient,
        colors.secondary || '#ff007f',
        gStart,
        gMid,
        gEnd,
        velocityMod,
        avgVelocity
      );

      // Pass 2: Saturated primary electron beam
      ctx.globalAlpha = 0.86;
      this.strokeSegmented(
        ctx,
        numPoints,
        baseThickness * 1.4,
        useGradient,
        colors.primary || '#00f0ff',
        gStart,
        gMid,
        gEnd,
        velocityMod,
        avgVelocity
      );

      // Pass 3: Ultra-hot white cathode core
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.9, baseThickness * 0.42);
      this.strokeFullPath(ctx, numPoints, 0);

      ctx.restore();
      return;
    }

    // 5. SPECTRAL GRADIENT STYLE
    if (style === 'gradient' || useGradient) {
      this.strokeSegmented(
        ctx,
        numPoints,
        baseThickness,
        true,
        colors.primary,
        gStart,
        gMid,
        gEnd,
        velocityMod,
        avgVelocity
      );
      return;
    }

    // 6. SOLID ANALOG VECTOR TRACE
    if (velocityMod) {
      this.strokeSegmented(
        ctx,
        numPoints,
        baseThickness,
        false,
        colors.primary,
        gStart,
        gMid,
        gEnd,
        true,
        avgVelocity
      );
    } else {
      ctx.lineWidth = baseThickness;
      ctx.strokeStyle = colors.primary;
      this.strokeFullPath(ctx, numPoints, 0);
    }
  }

  private strokeSegmented(
    ctx: CanvasRenderingContext2D,
    numPoints: number,
    baseWidth: number,
    useGradient: boolean,
    fallbackColor: string,
    gStart: string,
    gMid: string,
    gEnd: string,
    velocityMod?: boolean,
    avgVelocity = 4
  ) {
    if (!useGradient && !velocityMod) {
      ctx.strokeStyle = fallbackColor;
      ctx.lineWidth = baseWidth;
      this.strokeFullPath(ctx, numPoints, 0);
      return;
    }

    const segments = 24;
    const ptsPerSeg = Math.max(2, Math.floor(numPoints / segments));
    const baseAlpha = ctx.globalAlpha ?? 1.0;

    for (let seg = 0; seg < segments; seg++) {
      const segT = seg / segments;
      const startIdx = seg * ptsPerSeg;
      const endIdx = seg === segments - 1 ? numPoints - 1 : Math.min(numPoints - 1, startIdx + ptsPerSeg);
      if (endIdx <= startIdx) continue;

      const dwell = velocityMod ? this.getSegmentDwell(startIdx, endIdx, avgVelocity) : 1.0;
      ctx.strokeStyle = this.getCurveColor(segT, useGradient, fallbackColor, gStart, gMid, gEnd);
      ctx.lineWidth = Math.max(0.8, baseWidth * (velocityMod ? 0.72 + dwell * 0.35 : 1.0));
      if (velocityMod) {
        ctx.globalAlpha = Math.min(1.0, baseAlpha * (0.58 + dwell * 0.42));
      }

      ctx.beginPath();
      for (let i = startIdx; i <= endIdx; i++) {
        if (i === startIdx) ctx.moveTo(this.ptsX[i], this.ptsY[i]);
        else ctx.lineTo(this.ptsX[i], this.ptsY[i]);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = baseAlpha;
  }

  private renderParticles(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rot: number,
    numPoints: number,
    bass: number,
    beat: boolean,
    beatStrength: number,
    particleRate: number,
    colors: ColorPalette,
    deltaTime: number
  ) {
    ctx.save();
    ctx.translate(cx, cy);
    if (rot !== 0) ctx.rotate(rot);

    const baseSpawn = Math.max(1, Math.round((particleRate || 60) / 30));
    const spawnCount = beat ? baseSpawn * 3 : baseSpawn;

    for (let s = 0; s < spawnCount; s++) {
      const idx = Math.floor(Math.random() * numPoints);
      const px = this.ptsX[idx];
      const py = this.ptsY[idx];
      const p = this.particles.find((item) => item.life <= 0);

      if (p) {
        p.x = px;
        p.y = py;
        const angle = Math.random() * Math.PI * 2;
        const spd = (0.4 + Math.random() * 1.9) * (1 + bass * 2.2);
        p.vx = Math.cos(angle) * spd;
        p.vy = Math.sin(angle) * spd;
        p.life = 1;
        p.maxLife = 28 + Math.random() * 42;
        p.color = Math.random() > 0.4 ? colors.primary : colors.accent;
        p.size = 1.3 + Math.random() * 2.2 * (1 + beatStrength);
      }
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.life > 0) {
        p.life += deltaTime * 50;
        p.x += p.vx;
        p.y += p.vy;

        const progress = p.life / p.maxLife;
        if (progress >= 1.0) {
          p.life = 0;
          continue;
        }

        ctx.fillStyle = p.color;
        ctx.globalAlpha = (1.0 - progress) * 0.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private renderLayer(
    rc: RenderContext,
    layer: XYLayerConfig,
    cx: number,
    cy: number,
    baseRadius: number,
    pulseFactor: number,
    totalRotation: number,
    phaseX: number,
    phaseY: number
  ) {
    const { ctx, analysis } = rc;
    const { waveform, waveformLeft, waveformRight } = analysis;
    const waveL = waveformLeft || waveform;
    const waveR = waveformRight || waveform;
    const numPoints = 420;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(totalRotation + (layer.rotation || 0));

    ctx.lineWidth = layer.thickness || 2;
    ctx.strokeStyle = layer.color;
    ctx.globalAlpha = layer.opacity ?? 0.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const r = baseRadius * (layer.scale || 1.0) * pulseFactor;
    const pOffset = layer.phaseOffset || 0;
    const fx = layer.freqRatioX || 1;
    const fy = layer.freqRatioY || 2;

    ctx.beginPath();
    for (let i = 0; i < numPoints; i++) {
      const t = i / numPoints;
      const angle = t * Math.PI * 2;
      const [rxX] = this.sampleXYPair(
        layer.xSource || 'synthesized',
        t,
        angle,
        phaseX + pOffset,
        phaseY + pOffset,
        fx,
        fy,
        waveform,
        waveL,
        waveR,
        analysis
      );
      const [, ryY] = this.sampleXYPair(
        layer.ySource || layer.xSource || 'synthesized',
        t,
        angle,
        phaseX + pOffset,
        phaseY + pOffset,
        fx,
        fy,
        waveform,
        waveL,
        waveR,
        analysis
      );

      const x = rxX * r;
      const y = ryY * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  private lerpColor(c1: string, c2: string, t: number): string {
    const clampedT = Math.max(0, Math.min(1, t));
    const hex1 = c1.startsWith('#') ? c1 : '#00f0ff';
    const hex2 = c2.startsWith('#') ? c2 : '#ff007f';

    const r1 = parseInt(hex1.substring(1, 3), 16) || 0;
    const g1 = parseInt(hex1.substring(3, 5), 16) || 0;
    const b1 = parseInt(hex1.substring(5, 7), 16) || 0;

    const r2 = parseInt(hex2.substring(1, 3), 16) || 255;
    const g2 = parseInt(hex2.substring(3, 5), 16) || 255;
    const b2 = parseInt(hex2.substring(5, 7), 16) || 255;

    const r = Math.round(r1 + (r2 - r1) * clampedT);
    const g = Math.round(g1 + (g2 - g1) * clampedT);
    const b = Math.round(b1 + (b2 - b1) * clampedT);

    return `rgb(${r},${g},${b})`;
  }

  private getDefaultXYConfig(): XYOscilloscopeConfig {
    return {
      sourceMode: 'stereo',
      beamStyle: 'neon',
      freqRatioX: 1,
      freqRatioY: 2,
      ratioPreset: '1:2',
      reactiveFrequencyRatio: true,
      phaseX: 0,
      phaseY: 0,
      phaseSpeed: 0.5,
      reactivePhase: true,
      ampX: 1.0,
      ampY: 1.0,
      overallScale: 1.0,
      thickness: 3.5,
      reactiveLineWidth: true,
      velocityModulation: true,
      distortionType: 'none',
      distortionAmount: 0.2,
      polarMode: false,
      polarRings: 1,
      symmetry: 1,
      kaleidoscope: false,
      glowIntensity: 1.2,
      glowRadius: 28,
      trailPersistence: 0.75,
      beamDecay: 0.8,
      gradientAlongCurve: true,
      gradientStartColor: '#00f0ff',
      gradientMidColor: '#a855f7',
      gradientEndColor: '#ff007f',
      particleEmission: true,
      particleRate: 60,
      zoom: 1.0,
      panX: 0,
      panY: 0,
      rotation: 0,
      rotationSpeed: 0.1,
      beatRotationImpulse: true,
      layers: [],
      generativeMode: false,
      generativeMorphSpeed: 0.5,
    };
  }
}
