export interface AudioAnalysis {
  waveform: Float32Array;
  waveformLeft?: Float32Array;
  waveformRight?: Float32Array;
  frequencyData: Uint8Array;
  frequencyDataNormalized: Float32Array;

  bass: number;              // 20Hz - 150Hz (0.0 -> 1.0)
  lowMid: number;            // 150Hz - 400Hz (0.0 -> 1.0)
  mid: number;               // 400Hz - 2000Hz (0.0 -> 1.0)
  highMid: number;           // 2000Hz - 6000Hz (0.0 -> 1.0)
  treble: number;            // 6000Hz - 20000Hz (0.0 -> 1.0)

  volume: number;            // Instantaneous peak/volume (0.0 -> 1.0)
  rms: number;               // Root Mean Square loudness (0.0 -> 1.0)
  rmsLeft?: number;          // True Left channel RMS (0.0 -> 1.0)
  rmsRight?: number;         // True Right channel RMS (0.0 -> 1.0)
  stereoCorrelation?: number;// Phase correlation (-1.0 out-of-phase -> +1.0 mono)
  spectralCentroid?: number; // Brightness center of mass (0.0 -> 1.0)

  beat: boolean;             // Instantaneous beat onset flag
  beatStrength: number;      // Normalized beat transient intensity (0.0 -> 1.0)

  timestamp: number;         // Performance timing / audio playback time
}

export type DemoTrackId = 'synthwave' | 'xy-harmonics' | 'bass-lab';

export type VisualizerType =
  | 'xy-oscilloscope'     // FLAGSHIP: Dedicated XY Oscilloscope / Lissajous Visualizer
  | 'oscilloscope'
  | 'circular-oscilloscope'
  | 'radial'
  | 'spectrum-bars'
  | 'circular-spectrum'
  | 'spectrogram'         // NEW: Real-time Waterfall Frequency Sonogram
  | 'goniometer'          // NEW: Broadcast M/S Stereo Phase Vectorscope
  | 'harmonic-mandala'    // NEW: Cymatic Chladni Standing-Wave Interference
  | 'particle-field'
  | 'lissajous'
  | 'wave-tunnel'
  | 'frequency-rings'
  | 'reactive-grid'
  | 'fluid-wave'
  | 'orbital';

export type OscilloscopeMode =
  | 'classic'
  | 'mirror'
  | 'double'
  | 'circular'
  | 'radial'
  | 'spiral'
  | 'tunnel'
  | 'lissajous'
  | 'orbital'
  | 'fluid';

// ======================== FLAGSHIP XY OSCILLOSCOPE TYPES ========================

export type XYSignalSource =
  | 'stereo'         // True Stereo: Left -> X, Right -> Y
  | 'left'
  | 'right'
  | 'mono'
  | 'bass-treble'    // Bass -> X, Treble -> Y
  | 'mid-high'       // Mid -> X, High-Mid -> Y
  | 'bass-mid'       // Bass -> X, Mid -> Y
  | 'synthesized'    // Audio-driven mathematical Lissajous synthesis
  | 'custom';

export type XYBeamStyle =
  | 'neon'           // High-intensity multi-pass phosphor bloom
  | 'solid'          // Razor sharp precision analog beam
  | 'soft'           // Soft diffused electron beam
  | 'gradient'       // Trajectory rainbow / spectral gradient
  | 'multiline'      // Parallel beam harmonics
  | 'particle';      // Particle stream along trajectory

export type XYDistortionType =
  | 'none'
  | 'radial'         // Distance-based displacement
  | 'wave'           // Sinusoidal perturbation
  | 'noise'          // Procedural continuous noise
  | 'frequency';     // Audio frequency harmonics

export type XYSymmetryMode = 1 | 2 | 3 | 4 | 6 | 8 | 12 | 16;

export interface XYLayerConfig {
  id: string;
  name: string;
  enabled: boolean;
  xSource: XYSignalSource;
  ySource: XYSignalSource;
  color: string;
  scale: number;
  thickness: number;
  opacity: number;
  rotation: number;
  phaseOffset: number;
  freqRatioX: number;
  freqRatioY: number;
}

export interface XYOscilloscopeConfig {
  sourceMode: XYSignalSource;
  beamStyle: XYBeamStyle;

  // Mathematical Lissajous Parameters
  freqRatioX: number;
  freqRatioY: number;
  ratioPreset: string;
  reactiveFrequencyRatio: boolean;

  // Phase & Amplitude
  phaseX: number;
  phaseY: number;
  phaseSpeed: number;
  reactivePhase: boolean;

  ampX: number;
  ampY: number;
  overallScale: number;

  // Dynamics & Velocity
  thickness: number;
  reactiveLineWidth: boolean;
  velocityModulation: boolean;

  // Distortion & Geometry
  distortionType: XYDistortionType;
  distortionAmount: number;
  polarMode: boolean;
  polarRings: number;

  // Symmetry & Kaleidoscope
  symmetry: XYSymmetryMode;
  kaleidoscope: boolean;

  // Visual Effects & Beam
  glowIntensity: number;
  glowRadius: number;
  trailPersistence: number;
  beamDecay: number;

  // Color & Gradient
  gradientAlongCurve: boolean;
  gradientStartColor: string;
  gradientMidColor: string;
  gradientEndColor: string;

  // Particle Emission
  particleEmission: boolean;
  particleRate: number;

  // Camera / View Transform
  zoom: number;
  panX: number;
  panY: number;
  rotation: number;
  rotationSpeed: number;
  beatRotationImpulse: boolean;

  // Multi-layer
  layers: XYLayerConfig[];

  // Generative Morphing
  generativeMode: boolean;
  generativeMorphSpeed: number;
}

export interface ColorPalette {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  background: string;
  glow: string;
  accent: string;
}

export interface EffectsConfig {
  glow: number;                // 0.0 -> 1.0
  trail: number;               // 0.0 -> 1.0 (persistence / ghosting)
  blur: number;                // 0 -> 20 px
  chromaticAberration: number; // 0.0 -> 1.0
  distortion: number;          // 0.0 -> 1.0
  noise: number;               // 0.0 -> 1.0 (CRT scanlines & grain)
  webglShaders?: boolean;      // Hardware-accelerated WebGL2 CRT bloom & dispersion
  crtCurvature?: number;       // 0.0 -> 0.5 analog CRT barrel lens warp
  particles: boolean;          // overlay particles
  particleCount: number;       // 50 -> 500
  symmetry: number;            // 1, 2, 4, 6, 8
  rotationSpeed: number;       // -2.0 -> 2.0
  pulseIntensity: number;      // 0.0 -> 2.0
  cameraShake: boolean;        // beat-triggered micro shake
  transparentBg: boolean;      // for video overlays / post-production
}

export interface AudioReactivityConfig {
  smoothing: number;        // 0.0 -> 0.95
  sensitivity: number;      // 0.1 -> 3.0
  bassInfluence: number;    // 0.0 -> 3.0
  midInfluence: number;     // 0.0 -> 3.0
  trebleInfluence: number;  // 0.0 -> 3.0
  beatInfluence: number;    // 0.0 -> 3.0
  attack: number;           // 0.01 -> 1.0
  decay: number;            // 0.01 -> 1.0
}

export interface WaveformLayer {
  id: string;
  name: string;
  enabled: boolean;
  type: 'waveform' | 'bass' | 'treble' | 'beat';
  color: string;
  thickness: number;
  amplitude: number;
  verticalOffset: number;
  rotation: number;
  opacity: number;
}

export interface OscilloscopeConfig {
  mode: OscilloscopeMode;
  waveHeight: number;
  thickness: number;
  density: number;
  triggerStabilize?: boolean;
  layers: WaveformLayer[];
  fill: boolean;
  fillOpacity: number;
  glowStrength: number;
  radialRadius: number;
  spiralTightness: number;
}

export interface VisualPreset {
  id: string;
  name: string;
  description: string;
  visualizer: VisualizerType;
  oscilloscopeConfig: OscilloscopeConfig;
  xyConfig?: Partial<XYOscilloscopeConfig>;
  colors: ColorPalette;
  effects: EffectsConfig;
  reactivity: AudioReactivityConfig;
}

export interface AudioTrackInfo {
  name: string;
  duration: number;
  sampleRate: number;
  channels: number;
  sourceType: 'file' | 'synth' | 'mic' | 'tab';
  demoId?: DemoTrackId;
}

export interface ExportSettings {
  resolution: { width: number; height: number; label: string; aspect: string };
  fps: 24 | 30 | 60;
  format: 'webm' | 'mp4';
  bitrateMbps?: number;
  duration: number;
  transparent: boolean;
}
