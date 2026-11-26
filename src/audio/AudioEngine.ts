import { AudioAnalysis, AudioReactivityConfig, AudioTrackInfo, DemoTrackId } from '../types';
import { AudioAnalysisEngine } from '../audio-analysis/AudioAnalysisEngine';
import { DEMO_TRACKS, generateDemoAudioBuffer } from './demoSynth';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  private splitter: ChannelSplitterNode | null = null;
  private gainNode: GainNode | null = null;
  private mediaStreamDest: MediaStreamAudioDestinationNode | null = null;
  private analysisEngine: AudioAnalysisEngine | null = null;

  // Source nodes
  private bufferSource: AudioBufferSourceNode | null = null;
  private currentBuffer: AudioBuffer | null = null;
  private externalStream: MediaStream | null = null;
  private externalSource: MediaStreamAudioSourceNode | null = null;

  // Playback tracking
  private isPlaying = false;
  private isLooping = true;
  private playbackRate = 1.0;
  private startCtxTime = 0;
  private startBufferOffset = 0;
  private pauseOffset = 0;
  private volume = 0.85;
  private isMuted = false;

  // Per-frame analysis cache so Canvas, VU Meters, and Diagnostics share one coherent tick
  private cachedAnalysis: AudioAnalysis | null = null;
  private lastAnalysisPerfTime = -100;

  // Listeners
  private onTimeUpdateCallbacks: Set<(time: number, duration: number) => void> = new Set();
  private onEndedCallbacks: Set<() => void> = new Set();

  private timeUpdateInterval: number | null = null;

  public init() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // 4096-point FFT yields TRUE 2048 frequency bins (~10.7Hz sub-bass precision)
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 4096;
      this.analyser.smoothingTimeConstant = 0.35;

      this.analyserL = this.ctx.createAnalyser();
      this.analyserL.fftSize = 4096;
      this.analyserL.smoothingTimeConstant = 0.2;

      this.analyserR = this.ctx.createAnalyser();
      this.analyserR.fftSize = 4096;
      this.analyserR.smoothingTimeConstant = 0.2;

      this.splitter = this.ctx.createChannelSplitter(2);
      this.splitter.connect(this.analyserL, 0);
      this.splitter.connect(this.analyserR, 1);

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);

      this.mediaStreamDest = this.ctx.createMediaStreamDestination();

      // Routing: Source -> Analyser -> Gain -> [Destination & MediaStreamDestination]
      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.ctx.destination);
      this.gainNode.connect(this.mediaStreamDest);

      this.analysisEngine = new AudioAnalysisEngine(
        this.analyser,
        this.ctx.sampleRate,
        this.analyserL,
        this.analyserR
      );
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public getContext(): AudioContext | null {
    return this.ctx;
  }

  public getMediaStream(): MediaStream | null {
    return this.mediaStreamDest ? this.mediaStreamDest.stream : null;
  }

  public async loadDemoTrack(trackId: DemoTrackId = 'synthwave'): Promise<AudioTrackInfo> {
    this.init();
    if (!this.ctx) throw new Error('AudioContext failed to initialize');

    this.disableExternalStream();
    this.stop();
    const spec = DEMO_TRACKS.find((d) => d.id === trackId) || DEMO_TRACKS[0];
    const demoBuffer = generateDemoAudioBuffer(this.ctx, spec.duration, spec.id);
    this.currentBuffer = demoBuffer;
    this.pauseOffset = 0;
    this.analysisEngine?.updateSampleRate(demoBuffer.sampleRate);

    return {
      name: spec.name,
      duration: demoBuffer.duration,
      sampleRate: demoBuffer.sampleRate,
      channels: demoBuffer.numberOfChannels,
      sourceType: 'synth',
      demoId: spec.id,
    };
  }

  public async loadAudioFile(file: File): Promise<AudioTrackInfo> {
    this.init();
    if (!this.ctx) throw new Error('AudioContext failed to initialize');

    this.disableExternalStream();
    this.stop();
    const arrayBuffer = await file.arrayBuffer();
    const decodedBuffer = await this.ctx.decodeAudioData(arrayBuffer);
    this.currentBuffer = decodedBuffer;
    this.pauseOffset = 0;
    this.analysisEngine?.updateSampleRate(decodedBuffer.sampleRate);

    return {
      name: file.name.replace(/\.[^/.]+$/, ''),
      duration: decodedBuffer.duration,
      sampleRate: decodedBuffer.sampleRate,
      channels: decodedBuffer.numberOfChannels,
      sourceType: 'file',
    };
  }

  public async enableMicrophone(): Promise<AudioTrackInfo> {
    this.init();
    if (!this.ctx || !this.analyser) throw new Error('AudioContext not ready');

    this.stop();
    this.disableExternalStream();
    this.currentBuffer = null;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
      video: false,
    });
    this.connectLiveStream(stream, false);

    return {
      name: 'Live Microphone Input',
      duration: 0,
      sampleRate: this.ctx.sampleRate,
      channels: stream.getAudioTracks()[0]?.getSettings()?.channelCount || 1,
      sourceType: 'mic',
    };
  }

  /**
   * Captures live stereo audio from another browser tab or system output (e.g., YouTube, Spotify, SoundCloud, DAW)
   * via getDisplayMedia without routing back to local speakers (preventing double-monitoring echo).
   */
  public async enableTabAudio(onStreamEnded?: () => void): Promise<AudioTrackInfo> {
    this.init();
    if (!this.ctx || !this.analyser) throw new Error('AudioContext not ready');
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error('Browser Tab Audio capture is not supported in this browser');
    }

    this.stop();
    this.disableExternalStream();
    this.currentBuffer = null;

    const rawStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      } as MediaTrackConstraints,
    });

    const audioTracks = rawStream.getAudioTracks();
    // Immediately stop video capture track to save CPU/GPU & respect privacy; we only need stereo audio!
    rawStream.getVideoTracks().forEach((vt) => vt.stop());

    if (audioTracks.length === 0) {
      throw new Error('No audio track shared — enable "Share tab audio" in the picker');
    }

    const audioOnlyStream = new MediaStream(audioTracks);
    audioTracks[0].onended = () => {
      this.disableExternalStream();
      this.onEndedCallbacks.forEach((cb) => cb());
      onStreamEnded?.();
    };

    this.connectLiveStream(audioOnlyStream, true);

    const trackLabel = audioTracks[0].label || 'System / Browser Tab Audio';
    return {
      name: trackLabel,
      duration: 0,
      sampleRate: this.ctx.sampleRate,
      channels: audioTracks[0].getSettings()?.channelCount || 2,
      sourceType: 'tab',
    };
  }

  private connectLiveStream(stream: MediaStream, routeToRecorder: boolean) {
    if (!this.ctx || !this.analyser) return;
    // Disconnect analyser -> gainNode while external live stream is active so local speakers don't echo/feedback!
    try {
      this.analyser.disconnect();
    } catch {
      // ignore
    }

    this.externalStream = stream;
    this.externalSource = this.ctx.createMediaStreamSource(stream);
    this.externalSource.connect(this.analyser);
    if (this.splitter) {
      this.externalSource.connect(this.splitter);
    }
    if (routeToRecorder && this.mediaStreamDest) {
      this.externalSource.connect(this.mediaStreamDest);
    }
    this.isPlaying = true;
  }

  private ensureMasterSpeakerRouting() {
    if (!this.analyser || !this.gainNode) return;
    try {
      this.analyser.disconnect();
    } catch {
      // ignore
    }
    this.analyser.connect(this.gainNode);
  }

  public disableMicrophone() {
    this.disableExternalStream();
  }

  public disableExternalStream() {
    if (this.externalStream) {
      this.externalStream.getTracks().forEach((track) => track.stop());
      this.externalStream = null;
    }
    if (this.externalSource) {
      try {
        this.externalSource.disconnect();
      } catch {
        // ignore
      }
      this.externalSource = null;
    }
    this.ensureMasterSpeakerRouting();
    this.isPlaying = false;
  }

  public play() {
    this.init();
    if (!this.ctx || !this.analyser || !this.currentBuffer) return;
    if (this.isPlaying) return;

    this.ensureMasterSpeakerRouting();

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const source = this.ctx.createBufferSource();
    source.buffer = this.currentBuffer;
    source.loop = this.isLooping;
    source.playbackRate.setValueAtTime(this.playbackRate, this.ctx.currentTime);
    source.connect(this.analyser);
    if (this.splitter) {
      source.connect(this.splitter);
    }

    const offset = this.pauseOffset % (this.currentBuffer.duration || 1);
    this.startCtxTime = this.ctx.currentTime;
    this.startBufferOffset = offset;
    source.start(0, offset);

    source.onended = () => {
      if (this.bufferSource === source && !this.isLooping && this.isPlaying) {
        this.isPlaying = false;
        this.pauseOffset = 0;
        this.stopTimeTracking();
        this.onEndedCallbacks.forEach((cb) => cb());
      }
    };

    this.bufferSource = source;
    this.isPlaying = true;
    this.startTimeTracking();
  }

  public pause() {
    if (!this.isPlaying) return;
    if (this.externalSource) return;
    this.pauseOffset = this.getCurrentTime();
    if (this.bufferSource) {
      const src = this.bufferSource;
      this.bufferSource = null;
      src.onended = null;
      try {
        src.stop();
        src.disconnect();
      } catch (e) {
        console.warn('BufferSource stop error', e);
      }
    }
    this.isPlaying = false;
    this.stopTimeTracking();
  }

  public stop() {
    if (this.externalSource) {
      this.disableExternalStream();
    } else {
      this.pause();
    }
    this.pauseOffset = 0;
    this.cachedAnalysis = null;
    this.analysisEngine?.reset();
    this.notifyTimeUpdate(0, this.getDuration());
  }

  public seek(targetSeconds: number) {
    const duration = this.getDuration();
    if (duration <= 0) return;

    const clampedTime = Math.max(0, Math.min(duration, targetSeconds));
    const wasPlaying = this.isPlaying;

    if (wasPlaying) {
      this.pause();
      this.pauseOffset = clampedTime;
      this.play();
      this.notifyTimeUpdate(clampedTime, duration);
    } else {
      this.pauseOffset = clampedTime;
      this.notifyTimeUpdate(clampedTime, duration);
    }
  }

  public setPlaybackRate(rate: number) {
    const clamped = Math.max(0.5, Math.min(2.0, rate));
    if (this.ctx && this.isPlaying && !this.externalSource) {
      this.startBufferOffset = this.getCurrentTime();
      this.startCtxTime = this.ctx.currentTime;
      if (this.bufferSource) {
        this.bufferSource.playbackRate.setValueAtTime(clamped, this.ctx.currentTime);
      }
    }
    this.playbackRate = clamped;
  }

  public getPlaybackRate(): number {
    return this.playbackRate;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.gainNode && this.ctx) {
      const target = this.isMuted ? 0 : this.volume;
      if (typeof this.gainNode.gain.setTargetAtTime === 'function') {
        this.gainNode.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
      } else {
        this.gainNode.gain.setValueAtTime(target, this.ctx.currentTime);
      }
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    this.setVolume(this.volume);
  }

  public setLooping(looping: boolean) {
    this.isLooping = looping;
    if (this.bufferSource) {
      this.bufferSource.loop = looping;
    }
  }

  public getCurrentTime(): number {
    if (this.externalSource) return 0;
    if (!this.ctx || !this.currentBuffer) return 0;

    if (this.isPlaying) {
      const elapsed =
        this.startBufferOffset + (this.ctx.currentTime - this.startCtxTime) * this.playbackRate;
      if (this.isLooping) {
        return elapsed % this.currentBuffer.duration;
      }
      return Math.min(elapsed, this.currentBuffer.duration);
    }
    return this.pauseOffset;
  }

  public getDuration(): number {
    return this.currentBuffer ? this.currentBuffer.duration : 0;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getAnalysis(config: AudioReactivityConfig): AudioAnalysis | null {
    if (!this.analysisEngine) return null;
    const now = performance.now();
    if (this.cachedAnalysis && now - this.lastAnalysisPerfTime < 10) {
      return this.cachedAnalysis;
    }
    this.lastAnalysisPerfTime = now;
    this.cachedAnalysis = this.analysisEngine.analyze(config, this.getCurrentTime());
    return this.cachedAnalysis;
  }

  public getLatestCachedAnalysis(): AudioAnalysis | null {
    return this.cachedAnalysis;
  }

  public extractWaveformPeaks(numBuckets = 300): number[] {
    if (!this.currentBuffer) return [];
    const leftData = this.currentBuffer.getChannelData(0);
    const rightData =
      this.currentBuffer.numberOfChannels > 1 ? this.currentBuffer.getChannelData(1) : leftData;
    const step = Math.max(1, Math.floor(leftData.length / numBuckets));
    const peaks: number[] = [];

    for (let i = 0; i < numBuckets; i++) {
      let max = 0;
      const start = i * step;
      const end = Math.min(start + step, leftData.length);
      const stride = Math.max(1, Math.floor((end - start) / 64));
      for (let j = start; j < end; j += stride) {
        const val = Math.max(Math.abs(leftData[j]), Math.abs(rightData[j]));
        if (val > max) max = val;
      }
      peaks.push(max);
    }
    return peaks;
  }

  public onTimeUpdate(cb: (time: number, duration: number) => void): () => void {
    this.onTimeUpdateCallbacks.add(cb);
    return () => this.onTimeUpdateCallbacks.delete(cb);
  }

  public onEnded(cb: () => void): () => void {
    this.onEndedCallbacks.add(cb);
    return () => this.onEndedCallbacks.delete(cb);
  }

  private startTimeTracking() {
    this.stopTimeTracking();
    this.timeUpdateInterval = window.setInterval(() => {
      this.notifyTimeUpdate(this.getCurrentTime(), this.getDuration());
    }, 60);
  }

  private stopTimeTracking() {
    if (this.timeUpdateInterval !== null) {
      clearInterval(this.timeUpdateInterval);
      this.timeUpdateInterval = null;
    }
  }

  private notifyTimeUpdate(time: number, duration: number) {
    this.onTimeUpdateCallbacks.forEach((cb) => cb(time, duration));
  }
}

export const audioEngine = new AudioEngine();
