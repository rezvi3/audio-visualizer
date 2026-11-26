# Oscillo Studio v2.0 — System Architecture

This document describes the internal engineering architecture of **OSCILLO Studio**, detailing the separation of concerns across audio synthesis/decoding, stereo DSP analysis, vector/waveform rendering, post-processing, and pixel-exact video export.

---

## 1. Architectural Philosophy

1. **Strict Decoupling**: Visualizers do not communicate directly with Web Audio nodes. They consume standardized, normalized `AudioAnalysis` snapshots.
2. **Single-Pass Coherent Frame Caching**: `AudioEngine.getAnalysis()` caches DSP results per animation frame (~10 ms window) so multiple simultaneous consumers (`VisualizerCanvas`, `PlaybackTimeline` Stereo VU Meters, and `AudioDebugPanel` FFT/Goniometer) never double-advance smoothing envelopes or beat decay.
3. **Dual-Mode Coexistence**: Seamless browser-history-aware switching between the **Achromatic Technical Metrology Showcase** and the **Audio-Reactive Visualizer Studio** with automatic audio transport pause when returning to the showcase.
4. **Flagship XY CRT Fidelity**: `XYOscilloscopeRenderer` models authentic cathode-ray phosphor dwell ($I \propto 1 / (v + \epsilon)$), 6 beam shaders (preserving hot `#ffffff` electron cores even under 3-stop trajectory gradients), generative ratio morphing, and multi-layer orbits.
5. **Hardware-Style Trigger Stabilization**: `OscilloscopeRenderer` aligns time-domain horizontal sweeps to rising-edge zero-crossings (`findTriggerOffset`) so periodic waveforms lock rock-steady without horizontal phase jitter.
6. **Zero-Allocation Render Loops**: Hot 60 FPS loops reuse pre-allocated typed arrays (`Float32Array`, `Uint8Array`) and pooled particle structs—including idle fallback states—eliminating garbage collection pauses.
7. **Pixel-Exact Video Export**: `VisualizerEngine.lockExportResolution(w, h)` decouples internal canvas pixel buffers (`3840×2160`, `1920×1080`, `1080×1920`, `1080×1080`) from responsive viewport layout during `MediaRecorder` capture.

---

## 2. Technical Presentation System (`src/components/showcase/`)

- **`ShowcaseNav`**: Fixed 64px header, 82% ground with 14px backdrop blur, 1px bottom hairline, display 800 brand mark with `#2F5BFF` accent dot, 6 section links (`TRANSDUCER`, `PROOF`, `STAGE`, `DIAGRAM`, `FINISHES`, `SPECIFICATION`), and Studio launch pill.
- **`HeroSection`**: 3-layer occlusion weave (`z-index: 1`, `2`, `3`) sandwiching `public/hero-transducer.png` between matching `OSCILLO` flexbox wordmarks with scroll-driven parting parallax.
- **`ProofSection`**: Inverted `#0D0D0F` ink stage with `0.0028% RMS DEVIATION` display and live interferometric SVG dual-trace comparison (`prefers-reduced-motion` aware).
- **`CounterTravelStage`**: 320vh scroll track with a sticky `100svh` stage rotating `public/rotor-disc.png` $360^\circ$ against a counter-traveling marquee with live degree, phase (rad), and RPM telemetry.
- **`TechnicalDiagramSection`**: Subsystem topology paired with a to-scale SVG CAD cross-section and `#2F5BFF` fiducial callouts.
- **`FieldSwapPickerSection`**: Runtime 4-finish material switcher (Raw Aluminum, Dimmer Stage, Deep Graphite, Inverted Ink).
- **`SpecTableSection` & `CloseSection`**: 12-row laboratory tolerance matrix and baseline-cropped bookend `OSCILLO` wordmark.

---

## 3. Audio Engine & Procedural Vector Synth (`src/audio/`)

```text
[AudioBufferSourceNode (3 Demo Suites / Dropped File) / MediaStream (Mic)]
                               │
                    ┌──────────┴──────────┐
                    ▼                     ▼
              [AnalyserNode]    [ChannelSplitterNode (2 Ch)]
              (Master FFT)                │
                    │              ┌──────┴──────┐
                    ▼              ▼             ▼
                [GainNode]    [Analyser L]  [Analyser R]
             (Click-Free Ramp) (Left Wave)  (Right Wave)
             ┌──────┴──────┐
             ▼             ▼
        [Speakers]  [MediaStreamDestination]
```

- **3 Procedural Demo Suites (`demoSynth.ts`)**:
  - `synthwave`: 124 BPM F-minor synthwave with quadrature sub-bass and ping-pong arpeggios.
  - `xy-harmonics`: True *Oscilloscope Music* stereo vector synthesis ($L = X(t), R = Y(t)$) cycling through 2:3 Lissajous knots, 5-petal polar roses, 1:4 epitrochoids, and rotated torus projections.
  - `bass-lab`: 140 BPM halftime sub-bass drops and sharp transients.
- **Click-Free Gain & Variable Playback Rate**: Uses `AudioParam.setTargetAtTime` smoothing and sample-accurate buffer offset tracking across `0.75×`–`1.5×` playback speeds.

---

## 4. Audio Analysis Engine (`src/audio-analysis/AudioAnalysisEngine.ts`)

Extracts normalized `[0.0, 1.0]` musical and stereo phase telemetry from 2048-point FFT & stereo time-domain buffers:
- **5 Frequency Bands**: Bass ($20\text{–}150\text{ Hz}$), Low-Mid ($150\text{–}400\text{ Hz}$), Mid ($400\text{–}2000\text{ Hz}$), High-Mid ($2\text{–}6\text{ kHz}$), Treble ($6\text{–}20\text{ kHz}$), scaled by per-band influence and master `sensitivity`.
- **True Stereo Telemetry**: Independent `rmsLeft`, `rmsRight`, and normalized inner-product **Stereo Phase Correlation** $\rho_{LR} \in [-1, +1]$:
  $$\rho_{LR} = \frac{\sum L_i R_i}{\sqrt{\sum L_i^2 \cdot \sum R_i^2} + \epsilon}$$
- **Spectral Centroid**: Brightness center-of-mass across FFT bins.
- **Adaptive Variance Beat Detector**: 45-frame rolling energy window with variance-modulated threshold and 145 ms refractory period.

---

## 5. Rendering & Post-Processing Pipeline (`src/rendering/` & `src/visualizers/`)

Every renderer implements `IVisualizerRenderer`:
- **`XYOscilloscopeRenderer`**: 9 signal sources, 6 beam styles (`neon`, `gradient`, `multiline`, `solid`, `soft`, `particle`), segment-wise CRT velocity dwell modulation, generative morph engine, polar ring projection, $1\times$–$16\times$ kaleidoscope symmetry, particle emitter, and multi-layer XY orbits.
- **`OscilloscopeRenderer`**: 10 modes (`classic`, `mirror`, `double`, `circular`, `radial`, `spiral`, `tunnel`, `lissajous`, `orbital`, `fluid`) with rising-edge trigger lock and smooth quadratic Bezier splines.
- **Studio Visualizers**: `SpectrumBarsRenderer`, `CircularSpectrumRenderer`, `ParticleFieldRenderer`, `WaveTunnelRenderer`, `FrequencyRingsRenderer`, and `ReactiveGridRenderer`.
- **Post-Processing (`VisualizerEngine`)**: Phosphor persistence trails, beat camera shake, radial kaleidoscope folding, ambient dust overlay, additive RGB chromatic aberration fringe shift, and CRT scanlines.
