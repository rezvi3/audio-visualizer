import { describe, it, expect } from 'vitest';
import { DEFAULT_PRESETS } from '../src/presets/defaultPresets';
import { PALETTES } from '../src/presets/palettes';
import { useVisualizerStore } from '../src/state/useVisualizerStore';

describe('Presets, XY State Persistence, and JSON Import/Export', () => {
  it('contains at least 10 polished presets', () => {
    expect(DEFAULT_PRESETS.length).toBeGreaterThanOrEqual(10);
  });

  it('verifies all presets have valid colors and configuration', () => {
    for (const preset of DEFAULT_PRESETS) {
      expect(preset.id).toBeTruthy();
      expect(preset.name).toBeTruthy();
      expect(preset.colors).toBeDefined();
      expect(preset.colors.primary).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(preset.colors.background).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(preset.effects.glow).toBeGreaterThanOrEqual(0);
      expect(preset.reactivity.smoothing).toBeGreaterThan(0);
    }
  });

  it('provides all standard and vintage CRT color palettes', () => {
    const requiredPalettes = [
      'neon',
      'p31',
      'amberCrt',
      'cyberpunk',
      'synthwave',
      'fire',
      'ice',
      'aurora',
      'acid',
      'monochrome',
      'sunset',
      'electric',
    ];
    for (const id of requiredPalettes) {
      expect(PALETTES[id]).toBeDefined();
      expect(PALETTES[id].primary).toBeDefined();
    }
  });

  it('can load presets, randomize, and round-trip custom XY presets via JSON', () => {
    const store = useVisualizerStore.getState();
    expect(store.visualizer).toBeDefined();

    // Load second preset
    const targetPreset = DEFAULT_PRESETS[1];
    store.loadPreset(targetPreset.id);
    expect(useVisualizerStore.getState().activePresetId).toBe(targetPreset.id);
    expect(useVisualizerStore.getState().colors.id).toBe(targetPreset.colors.id);

    // Configure custom XY settings + orbit layer and save preset
    store.setVisualizer('xy-oscilloscope');
    store.updateXYConfig({
      sourceMode: 'bass-treble',
      beamStyle: 'soft',
      freqRatioX: 5,
      freqRatioY: 7,
      zoom: 1.4,
      panX: 45,
    });
    store.addXYLayer();
    store.saveCustomPreset('My XY Masterpiece', '5:7 soft beam with orbit');

    const savedId = useVisualizerStore.getState().activePresetId;
    expect(savedId.startsWith('custom_')).toBe(true);

    // Mutate state away, then reload saved custom preset and verify xyConfig was restored!
    store.updateXYConfig({ sourceMode: 'mono', freqRatioX: 1, freqRatioY: 1 });
    store.loadPreset(savedId);
    const restored = useVisualizerStore.getState();
    expect(restored.xyConfig.sourceMode).toBe('bass-treble');
    expect(restored.xyConfig.beamStyle).toBe('soft');
    expect(restored.xyConfig.freqRatioX).toBe(5);
    expect(restored.xyConfig.freqRatioY).toBe(7);
    expect(restored.xyConfig.layers.length).toBeGreaterThanOrEqual(1);

    // Reset XY camera
    store.resetXYCamera();
    expect(useVisualizerStore.getState().xyConfig.zoom).toBe(1.0);
    expect(useVisualizerStore.getState().xyConfig.panX).toBe(0);

    // Export & Import JSON round-trip
    const exportedJson = store.exportCustomPresetsJSON();
    store.deleteCustomPreset(savedId);
    const importResult = store.importCustomPresetsJSON(exportedJson);
    expect(importResult.imported).toBeGreaterThanOrEqual(1);
    expect(importResult.error).toBeUndefined();

    // Shareable URL Patch token round-trip
    store.updateXYConfig({ freqRatioX: 7, freqRatioY: 8, beamStyle: 'particle' });
    const patchToken = store.encodeShareablePatch();
    expect(patchToken.length).toBeGreaterThan(20);
    store.updateXYConfig({ freqRatioX: 1, freqRatioY: 2, beamStyle: 'solid' });
    expect(store.applyShareablePatch(patchToken)).toBe(true);
    expect(useVisualizerStore.getState().xyConfig.freqRatioX).toBe(7);
    expect(useVisualizerStore.getState().xyConfig.freqRatioY).toBe(8);
    expect(useVisualizerStore.getState().xyConfig.beamStyle).toBe('particle');
  });
});
