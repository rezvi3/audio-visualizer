import { AudioAnalysis, AudioReactivityConfig } from '../types';

export class AudioAnalysisEngine {
  private analyser: AnalyserNode;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  private fftSize: number;
  private sampleRate: number;

  // Cached buffers to prevent GC allocation in 60fps loop
  private timeDomainBuffer: Float32Array;
  private timeDomainBufferL: Float32Array;
  private timeDomainBufferR: Float32Array;
  private frequencyBuffer: Uint8Array;
  private normalizedFreqBuffer: Float32Array;

  // Smoothed feature values
  private smoothedBass = 0;
  private smoothedLowMid = 0;
  private smoothedMid = 0;
  private smoothedHighMid = 0;
  private smoothedTreble = 0;
  private smoothedVolume = 0;
  private smoothedRms = 0;
  private smoothedRmsL = 0;
  private smoothedRmsR = 0;
  private smoothedCorrelation = 0;
  private smoothedCentroid = 0;

  // Beat detector state
  private energyHistory: number[] = [];
  private readonly historySize = 45; // ~0.75 second history buffer at 60fps
  private currentBeatStrength = 0;
  private lastBeatTime = -1000;

  // Frequency band bin indexes
  private bassStartBin = 0;
  private bassEndBin = 0;
  private lowMidStartBin = 0;
  private lowMidEndBin = 0;
  private midStartBin = 0;
  private midEndBin = 0;
  private highMidStartBin = 0;
  private highMidEndBin = 0;
  private trebleStartBin = 0;
  private trebleEndBin = 0;

  constructor(
    analyser: AnalyserNode,
    sampleRate = 44100,
    analyserL?: AnalyserNode,
    analyserR?: AnalyserNode
  ) {
    this.analyser = analyser;
    if (!this.analyser.fftSize) {
      this.analyser.fftSize = 2048;
    }
    this.analyser.smoothingTimeConstant = 0.4;
    this.fftSize = this.analyser.fftSize;
    this.sampleRate = sampleRate;

    this.analyserL = analyserL || null;
    this.analyserR = analyserR || null;

    const binCount = this.analyser.frequencyBinCount;
    const binCountL = this.analyserL ? this.analyserL.frequencyBinCount : binCount;
    const binCountR = this.analyserR ? this.analyserR.frequencyBinCount : binCount;
    this.timeDomainBuffer = new Float32Array(binCount);
    this.timeDomainBufferL = new Float32Array(binCountL);
    this.timeDomainBufferR = new Float32Array(binCountR);
    this.frequencyBuffer = new Uint8Array(binCount);
    this.normalizedFreqBuffer = new Float32Array(binCount);

    this.calculateFrequencyBins();
  }

  public setStereoAnalysers(analyserL: AnalyserNode, analyserR: AnalyserNode) {
    this.analyserL = analyserL;
    this.analyserR = analyserR;
    this.timeDomainBufferL = new Float32Array(analyserL.frequencyBinCount);
    this.timeDomainBufferR = new Float32Array(analyserR.frequencyBinCount);
  }

  public updateSampleRate(sampleRate: number) {
    if (sampleRate > 0 && sampleRate !== this.sampleRate) {
      this.sampleRate = sampleRate;
      this.calculateFrequencyBins();
    }
  }

  private calculateFrequencyBins() {
    const binCount = this.analyser.frequencyBinCount;
    const freqPerBin = this.sampleRate / this.fftSize;

    const getBin = (freq: number) => {
      const b = Math.floor(freq / freqPerBin);
      return Math.max(0, Math.min(binCount - 1, b));
    };

    // Sub & Bass: 20 - 150 Hz
    this.bassStartBin = getBin(20);
    this.bassEndBin = Math.max(this.bassStartBin + 1, getBin(150));

    // Low Mid: 150 - 400 Hz
    this.lowMidStartBin = this.bassEndBin;
    this.lowMidEndBin = Math.max(this.lowMidStartBin + 1, getBin(400));

    // Mid: 400 - 2000 Hz
    this.midStartBin = this.lowMidEndBin;
    this.midEndBin = Math.max(this.midStartBin + 1, getBin(2000));

    // High Mid: 2000 - 6000 Hz
    this.highMidStartBin = this.midEndBin;
    this.highMidEndBin = Math.max(this.highMidStartBin + 1, getBin(6000));

    // Treble: 6000 - 20000 Hz
    this.trebleStartBin = this.highMidEndBin;
    this.trebleEndBin = Math.max(this.trebleStartBin + 1, getBin(20000));
  }

  private getBandEnergy(startBin: number, endBin: number): number {
    let sum = 0;
    const count = endBin - startBin + 1;
    if (count <= 0) return 0;

    for (let i = startBin; i <= endBin; i++) {
      sum += this.frequencyBuffer[i];
    }
    return sum / (count * 255);
  }

  private smoothValue(current: number, smoothed: number, attack: number, decay: number): number {
    if (current > smoothed) {
      return smoothed + (current - smoothed) * attack;
    }
    return smoothed + (current - smoothed) * decay;
  }

  public analyze(reactivityConfig: AudioReactivityConfig, playbackTime = 0): AudioAnalysis {
    // Sync Web Audio FFT smoothing constant from user reactivity config
    const targetSmoothing = Math.max(0.05, Math.min(0.92, reactivityConfig.smoothing ?? 0.65));
    if (typeof this.analyser.smoothingTimeConstant === 'number') {
      this.analyser.smoothingTimeConstant = targetSmoothing * 0.75;
    }

    const sensitivity = Math.max(0.1, Math.min(3.0, reactivityConfig.sensitivity ?? 1.0));
    // Map sensitivity subtly around 1.0 so default 1.0..1.4 presets stay balanced
    const gainScale = 0.75 + sensitivity * 0.25;

    // 1. Fetch raw data from Master AnalyserNode
    this.analyser.getFloatTimeDomainData(this.timeDomainBuffer as unknown as Float32Array<ArrayBuffer>);
    this.analyser.getByteFrequencyData(this.frequencyBuffer as unknown as Uint8Array<ArrayBuffer>);

    // Fetch True Stereo Left & Right channels if available
    if (this.analyserL && this.analyserR) {
      this.analyserL.getFloatTimeDomainData(this.timeDomainBufferL as unknown as Float32Array<ArrayBuffer>);
      this.analyserR.getFloatTimeDomainData(this.timeDomainBufferR as unknown as Float32Array<ArrayBuffer>);
    } else {
      // Fallback: copy mono waveform with 90-degree quadrature shift for Lissajous
      const len = this.timeDomainBuffer.length;
      const quarterShift = Math.floor(len * 0.25);
      for (let i = 0; i < len; i++) {
        this.timeDomainBufferL[i] = this.timeDomainBuffer[i];
        this.timeDomainBufferR[i] = this.timeDomainBuffer[(i + quarterShift) % len];
      }
    }

    // Normalize frequency buffer (0.0 -> 1.0) & compute Spectral Centroid
    let weightedFreqSum = 0;
    let totalFreqMag = 0;
    const freqLen = this.frequencyBuffer.length;
    for (let i = 0; i < freqLen; i++) {
      const mag = this.frequencyBuffer[i] / 255;
      this.normalizedFreqBuffer[i] = mag;
      weightedFreqSum += i * mag;
      totalFreqMag += mag;
    }
    const rawCentroid = totalFreqMag > 0.001
      ? Math.min(1.0, (weightedFreqSum / (totalFreqMag * freqLen)) * 2.5)
      : 0;

    // 2. Calculate Master RMS, Peak, Stereo L/R RMS, and Stereo Phase Correlation
    let sumSquares = 0;
    let sumSqL = 0;
    let sumSqR = 0;
    let dotLR = 0;
    let peak = 0;
    const len = this.timeDomainBuffer.length;
    const stereoLen = Math.min(len, this.timeDomainBufferL.length, this.timeDomainBufferR.length);

    for (let i = 0; i < len; i++) {
      const val = this.timeDomainBuffer[i];
      const absVal = Math.abs(val);
      if (absVal > peak) peak = absVal;
      sumSquares += val * val;
    }

    for (let i = 0; i < stereoLen; i++) {
      const valL = this.timeDomainBufferL[i];
      const valR = this.timeDomainBufferR[i];
      sumSqL += valL * valL;
      sumSqR += valR * valR;
      dotLR += valL * valR;
    }

    const rawRms = Math.min(1.0, Math.sqrt(sumSquares / len) * 2.0 * gainScale);
    const rawRmsL = Math.min(1.0, Math.sqrt(sumSqL / Math.max(1, stereoLen)) * 2.2 * gainScale);
    const rawRmsR = Math.min(1.0, Math.sqrt(sumSqR / Math.max(1, stereoLen)) * 2.2 * gainScale);
    const rawVolume = Math.min(1.0, peak * gainScale);

    const denomLR = Math.sqrt(sumSqL * sumSqR);
    const rawCorrelation = denomLR > 1e-6 ? Math.max(-1.0, Math.min(1.0, dotLR / denomLR)) : 0;

    // 3. Extract Raw Band Energies scaled by per-band influence & master sensitivity
    const bassInf = reactivityConfig.bassInfluence ?? 1.0;
    const midInf = reactivityConfig.midInfluence ?? 1.0;
    const trebleInf = reactivityConfig.trebleInfluence ?? 1.0;
    const beatInf = reactivityConfig.beatInfluence ?? 1.0;

    const rawBass = Math.min(1.0, this.getBandEnergy(this.bassStartBin, this.bassEndBin) * bassInf * gainScale);
    const rawLowMid = Math.min(1.0, this.getBandEnergy(this.lowMidStartBin, this.lowMidEndBin) * midInf * gainScale);
    const rawMid = Math.min(1.0, this.getBandEnergy(this.midStartBin, this.midEndBin) * midInf * gainScale);
    const rawHighMid = Math.min(1.0, this.getBandEnergy(this.highMidStartBin, this.highMidEndBin) * trebleInf * gainScale);
    const rawTreble = Math.min(1.0, this.getBandEnergy(this.trebleStartBin, this.trebleEndBin) * trebleInf * gainScale);

    // 4. Apply Dynamic Attack & Decay Smoothing (modulated by smoothing factor)
    const smoothFactor = 1.0 - targetSmoothing * 0.55;
    const atk = Math.max(0.02, Math.min(1.0, (reactivityConfig.attack ?? 0.8) * smoothFactor));
    const dec = Math.max(0.01, Math.min(1.0, (reactivityConfig.decay ?? 0.3) * smoothFactor));

    this.smoothedBass = this.smoothValue(rawBass, this.smoothedBass, atk, dec);
    this.smoothedLowMid = this.smoothValue(rawLowMid, this.smoothedLowMid, atk, dec);
    this.smoothedMid = this.smoothValue(rawMid, this.smoothedMid, atk, dec);
    this.smoothedHighMid = this.smoothValue(rawHighMid, this.smoothedHighMid, atk, dec);
    this.smoothedTreble = this.smoothValue(rawTreble, this.smoothedTreble, atk, dec);
    this.smoothedVolume = this.smoothValue(rawVolume, this.smoothedVolume, atk, dec);
    this.smoothedRms = this.smoothValue(rawRms, this.smoothedRms, atk, dec);
    this.smoothedRmsL = this.smoothValue(rawRmsL, this.smoothedRmsL, 0.45, 0.22);
    this.smoothedRmsR = this.smoothValue(rawRmsR, this.smoothedRmsR, 0.45, 0.22);
    this.smoothedCorrelation += (rawCorrelation - this.smoothedCorrelation) * 0.2;
    this.smoothedCentroid = this.smoothValue(rawCentroid, this.smoothedCentroid, atk, dec);

    // 5. Intelligent Beat & Onset Detection
    const instantBeatEnergy = rawBass * 0.75 + rawLowMid * 0.25;

    this.energyHistory.push(instantBeatEnergy);
    if (this.energyHistory.length > this.historySize) {
      this.energyHistory.shift();
    }

    let avgEnergy = 0;
    for (let i = 0; i < this.energyHistory.length; i++) {
      avgEnergy += this.energyHistory[i];
    }
    avgEnergy /= this.energyHistory.length || 1;

    let variance = 0;
    for (let i = 0; i < this.energyHistory.length; i++) {
      const diff = this.energyHistory[i] - avgEnergy;
      variance += diff * diff;
    }
    variance /= this.energyHistory.length || 1;

    const threshold = Math.max(1.12, Math.min(1.58, 1.42 - variance * 2.0));
    const now = performance.now();
    let isBeat = false;

    if (now - this.lastBeatTime > 145 && instantBeatEnergy > 0.1) {
      if (instantBeatEnergy > avgEnergy * threshold && instantBeatEnergy > 0.22) {
        isBeat = true;
        this.lastBeatTime = now;
        this.currentBeatStrength = Math.min(1.0, (instantBeatEnergy - avgEnergy) * 3.5 * beatInf);
      }
    }

    this.currentBeatStrength *= 0.88;
    if (this.currentBeatStrength < 0.01) {
      this.currentBeatStrength = 0;
    }

    return {
      waveform: this.timeDomainBuffer,
      waveformLeft: this.timeDomainBufferL,
      waveformRight: this.timeDomainBufferR,
      frequencyData: this.frequencyBuffer,
      frequencyDataNormalized: this.normalizedFreqBuffer,

      bass: this.smoothedBass,
      lowMid: this.smoothedLowMid,
      mid: this.smoothedMid,
      highMid: this.smoothedHighMid,
      treble: this.smoothedTreble,

      volume: this.smoothedVolume,
      rms: this.smoothedRms,
      rmsLeft: this.smoothedRmsL,
      rmsRight: this.smoothedRmsR,
      stereoCorrelation: this.smoothedCorrelation,
      spectralCentroid: this.smoothedCentroid,

      beat: isBeat,
      beatStrength: this.currentBeatStrength,

      timestamp: playbackTime,
    };
  }

  public reset() {
    this.energyHistory = [];
    this.smoothedBass = 0;
    this.smoothedLowMid = 0;
    this.smoothedMid = 0;
    this.smoothedHighMid = 0;
    this.smoothedTreble = 0;
    this.smoothedVolume = 0;
    this.smoothedRms = 0;
    this.smoothedRmsL = 0;
    this.smoothedRmsR = 0;
    this.smoothedCorrelation = 0;
    this.smoothedCentroid = 0;
    this.currentBeatStrength = 0;
  }
}
