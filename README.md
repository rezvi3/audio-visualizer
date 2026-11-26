# OSCILLO — Audio-Reactive XY Oscilloscope Studio (v2.0)

A dual-mode creative engineering platform combining an **achromatic, poster-scale technical transducer showcase** with a **broadcast-grade, real-time audio-reactive XY Lissajous & oscilloscope visualizer studio**.

**Live Studio:** https://rezvi3.github.io/audio-visualizer/

Built with **React 19**, **TypeScript 5.9**, **Tailwind CSS**, **Zustand 5**, and the **Web Audio API**.

---

## 🏛️ Achromatic Technical Presentation System

The landing presentation implements a high-precision editorial technical-product design specification:
- **Strict Achromatic Palette**: Ground `#EFEFEE`, Dimmer Stage `#E4E4E2`, Ink `#0D0D0F`, Secondary Ink `#43444A`, Muted `#6E6F76`, and Signal Accent `#2F5BFF` (with `#7C97FF` lift on dark grounds).
- **Display & Monospaced Typography**: Display headers set in **Archivo 700–900** with tight negative tracking (`-0.045em` to `-0.055em`) and line heights down to `0.78`. Technical telemetry and metrology labels set in **IBM Plex Mono**.
- **Type & Subject Occlusion Weave**: Poster-scale wordmark `OSCILLO` rendered in two aligned flexbox layers sandwiching the aluminum transducer cut-out at `z-index: 2` (`O S C I L [hidden] O` behind, `[hidden]… L [hidden]` in front) with scroll-driven parting parallax.
- **7 Alternating Engineering Sections**:
  1. **Showcase Navigation**: Fixed 64px backdrop-blurred header with anchor navigation and instant Studio launcher.
  2. **Hero Section**: Left-anchored 38ch lede, display headline, 3-column spec matrix, and occlusion-woven transducer.
  3. **Empirical Calibration Proof**: Inverted ink `#0D0D0F` stage with tabular `0.0028% RMS DEVIATION` readout and live interferometric SVG dual-trace comparison (`prefers-reduced-motion` aware).
  4. **Pinned Counter-Travel Stage**: 320vh sticky viewport rotating a machined rotor disc $360^\circ$ against a counter-traveling marquee with live angular & RPM telemetry.
  5. **Technical CAD Diagram**: Subsystem topology paired with a to-scale orthogonal SVG cross-section and fiducial leader callouts.
  6. **Chassis Field-Swap Picker**: Live 4-finish material environment switcher (Raw Aluminum, Dimmer Stage, Deep Graphite, Inverted Ink).
  7. **Specification Matrix & Metrology Gate**: 12-row laboratory tolerance grid and baseline-cropped bookend `OSCILLO` wordmark.

---

## ⚡ Flagship Feature: XY Oscilloscope / Lissajous Vector Studio

The **XY Oscilloscope** models an analog cathode-ray vector monitor plotting continuous two-dimensional trajectories $X(t) \text{ vs } Y(t)$:

- **True Stereo XY Routing**: Discrete Left and Right channels split via Web Audio `ChannelSplitterNode` into dedicated `AnalyserNode`s for authentic stereo vector imaging and real-time stereo phase correlation (`-1` to `+1`).
- **6 Electron Beam Shaders**:
  - **Neon Bloom**: 3-pass additive phosphor halo + saturated glow + ultra-hot `#ffffff` cathode core (compatible with 3-stop trajectory gradients).
  - **Spectral Gradient**: Continuous 3-stop interpolated color trajectory along the curve.
  - **Multi-Phase Beam**: Triple parallel harmonic traces.
  - **Soft Diffused**: Layered Gaussian-style atmospheric electron mist.
  - **Particle Stream**: Discrete quantum electron dots modulated by velocity dwell.
  - **Solid Vector**: Precision single-pass analog oscilloscope beam.
- **Authentic CRT Velocity-Modulated Dwell**: Computes instantaneous beam travel speed ($v = \sqrt{\Delta x^2 + \Delta y^2}$) so slow cusps concentrate phosphor luminance and width while fast jumps taper naturally.
- **Generative Auto-Morph & Non-Linear Warps**: Continuous harmonic ratio evolution, radial swirls, waveform ripples, band-limited harmonic noise, FFT deformation, Polar ($R/\theta$) ring projection, and $1\times$–$16\times$ Kaleidoscope symmetry.
- **Multi-Layer XY Orbits**: Stack independent secondary XY harmonic orbits with custom per-axis signal sources, colors, scales, and ratios.
- **Interactive Viewport Camera**: Direct mouse-drag panning, scroll-wheel zooming (`35%`–`300%`), and double-click camera reset right on the canvas, plus CRT Cyan/Green/Amber graticule reticles and `16:9` / `9:16` / `1:1` framing guides.
- **15 Curated Flagship XY Presets**: *Classic Lissajous, Neon Heart, Infinite Loop, Crystal, Aurora, Cyber Tunnel, Kaleidoscope, Electric Flower, Plasma Orbit, Quantum Wave, Bass Reactor, Stereo Pulse, Dream Spiral, Digital DNA,* and *Hyper Geometry*.

---

## 🎛️ Studio Audio, Visualizers & Video Export

- **3 Built-In Zero-Setup Procedural Synth Tracks**:
  1. **Cyber Horizon (124 BPM Synthwave)** — Punchy 808 kicks, quadrature bass, and stereo ping-pong arpeggios.
  2. **Oscilloscope Music (XY Vector Suite)** — True phase-locked stereo $X(t)/Y(t)$ harmonic synthesis where the audio signal itself draws rotating 3D Lissajous knots, 5-petal polar roses, epitrochoids, and torus projections in Stereo XY mode.
  3. **Sub-Bass Transient Lab (140 BPM)** — Halftime 808 sub-drops and sharp transient percussion for beat shockwave testing.
- **Drag-and-Drop Audio & Live Mic**: Drop any `MP3`, `WAV`, `FLAC`, `OGG`, or `AAC` file anywhere into the studio, adjust playback speed (`0.75×`–`1.5×`), or switch to zero-feedback Live Microphone input.
- **Triggered Time-Domain & 3D Visualizers**: 10 oscilloscope modes with **Rising-Edge Zero-Crossing Trigger stabilization** and smooth quadratic Bezier fluid splines, plus Master 64-Band Spectrum, Circular EQ, Particle Field, 3D Wave Tunnel, Frequency Rings, and Synthwave Horizon Grid.
- **Post-Processing FX & JSON Preset Vault**: Chromatic aberration, CRT scanlines, atmospheric dust, beat camera shake, custom preset saving (full XY + waveform state), and one-click JSON import/export.
- **Pixel-Exact Video Export Studio**: Locks internal canvas buffers to exact target dimensions (**4K UHD `3840×2160`**, **1080p Full HD `1920×1080`**, **Vertical `1080×1920`**, **Square `1080×1080`**) at `24/30/60 FPS` up to `28 Mbps` in **WebM (VP9 + Opus with optional Alpha Transparency)** or **MP4 (H.264)**.

---

## ⌨️ Studio Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Space` | Play / Pause audio transport |
| `R` | Randomize active visualizer / XY geometry |
| `G` | Cycle CRT Oscilloscope Graticule (`Off` → `Cyan` → `Green` → `Amber`) |
| `F` | Toggle Fullscreen canvas |
| `D` | Toggle Live FFT & Stereo Phase Correlation Diagnostics |
| `M` | Mute / Unmute master output |
| `[` / `]` | Collapse / Expand Left Library & Right Inspector |
| `?` | Open Keyboard Shortcuts overlay |

---

## 🚀 Quick Start

```bash
# Clone the repository
git clone https://github.com/rezvi3/audio-visualizer.git
cd audio-visualizer

# Install dependencies
npm install

# Start development server (http://localhost:5173)
npm run dev

# Run TypeScript check, test suite, and production build
npm run typecheck
npm test
npm run build
```

For architectural details, see [ARCHITECTURE.md](file:///home/rezvi/Documents/visualizer/ARCHITECTURE.md).
For extending visualizers and audio features, see [DEVELOPMENT.md](file:///home/rezvi/Documents/visualizer/DEVELOPMENT.md).
