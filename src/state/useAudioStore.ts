import { create } from 'zustand';
import { AudioTrackInfo, DemoTrackId } from '../types';

interface AudioState {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
  isMuted: boolean;
  isLooping: boolean;
  trackInfo: AudioTrackInfo | null;
  audioSourceType: 'demo' | 'file' | 'mic' | 'tab';
  demoTrackId: DemoTrackId;
  isLoading: boolean;
  error: string | null;

  // Actions
  setIsPlaying: (isPlaying: boolean) => void;
  setCurrentTime: (time: number) => void;
  setDuration: (duration: number) => void;
  setVolume: (volume: number) => void;
  setPlaybackRate: (rate: number) => void;
  toggleMute: () => void;
  setIsLooping: (isLooping: boolean) => void;
  setTrackInfo: (trackInfo: AudioTrackInfo | null) => void;
  setAudioSourceType: (type: 'demo' | 'file' | 'mic' | 'tab') => void;
  setDemoTrackId: (id: DemoTrackId) => void;
  setIsLoading: (isLoading: boolean) => void;
  setError: (error: string | null) => void;
}

export const useAudioStore = create<AudioState>((set) => ({
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 0.85,
  playbackRate: 1.0,
  isMuted: false,
  isLooping: true,
  trackInfo: null,
  audioSourceType: 'demo',
  demoTrackId: 'synthwave',
  isLoading: false,
  error: null,

  setIsPlaying: (isPlaying) => set({ isPlaying }),
  setCurrentTime: (currentTime) => set({ currentTime }),
  setDuration: (duration) => set({ duration }),
  setVolume: (volume) => set({ volume }),
  setPlaybackRate: (playbackRate) => set({ playbackRate }),
  toggleMute: () => set((s) => ({ isMuted: !s.isMuted })),
  setIsLooping: (isLooping) => set({ isLooping }),
  setTrackInfo: (trackInfo) => set({ trackInfo }),
  setAudioSourceType: (audioSourceType) => set({ audioSourceType }),
  setDemoTrackId: (demoTrackId) => set({ demoTrackId }),
  setIsLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
}));
