import { IVisualizerRenderer, RenderContext } from '../../rendering/types';

/**
 * Broadcast Mastering Stereo Phase Goniometer & Mid/Side Vectorscope.
 * Rotates stereo (L, R) by 45 degrees so vertical = Mid (Mono) and horizontal = Side (Stereo Width).
 */
export class GoniometerRenderer implements IVisualizerRenderer {
  public render(rc: RenderContext): void {
    const { ctx, width, height, analysis, colors, effects } = rc;
    const { waveform, waveformLeft, waveformRight, stereoCorrelation = 0, beatStrength } = analysis;

    const cx = width / 2;
    const cy = height * 0.47;
    const radius = Math.min(width, height) * 0.36;
    const waveL = waveformLeft || waveform;
    const waveR = waveformRight || waveform;
    const len = Math.min(waveL.length, waveR.length);

    ctx.save();

    // 1. Precision Polar Graticule Rings & M/S + L/R Axes
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    [0.33, 0.66, 1.0].forEach((scale) => {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * scale, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Mid (Vertical) & Side (Horizontal) Axes
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius * 1.06);
    ctx.lineTo(cx, cy + radius * 1.06);
    ctx.moveTo(cx - radius * 1.06, cy);
    ctx.lineTo(cx + radius * 1.06, cy);
    ctx.stroke();

    // Diagonal +L (-45°) and +R (+45°) Axes
    const diag = radius * 0.75;
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(cx - diag, cy - diag);
    ctx.lineTo(cx + diag, cy + diag);
    ctx.moveTo(cx + diag, cy - diag);
    ctx.lineTo(cx - diag, cy + diag);
    ctx.stroke();

    // Axis Labels (if fillText supported on context)
    if (typeof ctx.fillText === 'function') {
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
      ctx.textAlign = 'center';
      ctx.fillText('M (MONO)', cx, cy - radius * 1.1);
      ctx.fillText('+S', cx - radius * 1.13, cy + 3);
      ctx.fillText('-S', cx + radius * 1.13, cy + 3);
      ctx.fillStyle = colors.primary;
      ctx.fillText('L', cx - diag - 12, cy - diag - 6);
      ctx.fillText('R', cx + diag + 12, cy - diag - 6);
    }

    // 2. Luminous Mid/Side Vector Trace
    const invSqrt2 = 0.70710678;
    const scaleFactor = radius * (0.95 + beatStrength * 0.12);

    if (effects.glow > 0.05) {
      ctx.shadowBlur = effects.glow * 24;
      ctx.shadowColor = colors.glow || colors.primary;
    }

    // Outer phosphor halo pass
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalCompositeOperation = 'screen';
    ctx.strokeStyle = colors.secondary;
    ctx.lineWidth = 4.0;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    const step = Math.max(1, Math.floor(len / 720));
    for (let i = 0; i < len; i += step) {
      const l = waveL[i];
      const r = waveR[i];
      const side = (r - l) * invSqrt2;
      const mid = (l + r) * invSqrt2;
      const px = cx + side * scaleFactor;
      const py = cy - mid * scaleFactor;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Crisp core electron beam pass
    ctx.strokeStyle = colors.primary;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.92;
    ctx.stroke();

    // Hot white center trace
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.65;
    ctx.globalAlpha = 0.75;
    ctx.stroke();

    // 3. Bottom Horizontal Stereo Phase Correlation Bar (-1 .. 0 .. +1)
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1.0;

    const barW = Math.min(340, width * 0.55);
    const barH = 6;
    const barX = cx - barW / 2;
    const barY = height * 0.9;

    if (typeof ctx.fillRect === 'function') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(barX, barY, barW, barH);

      const zeroX = cx;
      const corrX = cx + Math.max(-1, Math.min(1, stereoCorrelation)) * (barW / 2);
      ctx.fillStyle = stereoCorrelation < 0 ? '#f43f5e' : colors.accent || '#00ff88';
      const leftEdge = Math.min(zeroX, corrX);
      const fillW = Math.max(2, Math.abs(corrX - zeroX));
      ctx.fillRect(leftEdge, barY, fillW, barH);

      if (typeof ctx.fillText === 'function') {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
        ctx.font = '500 9px "IBM Plex Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText('-1 ANTI', barX, barY - 5);
        ctx.textAlign = 'center';
        ctx.fillText(
          `CORR ${stereoCorrelation >= 0 ? '+' : ''}${stereoCorrelation.toFixed(2)}`,
          cx,
          barY - 5
        );
        ctx.textAlign = 'right';
        ctx.fillText('+1 MONO', barX + barW, barY - 5);
      }
    }

    ctx.restore();
  }
}
