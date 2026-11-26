import { ExportSettings } from '../types';
import { audioEngine } from '../audio/AudioEngine';
import { getActiveVisualizerEngine } from '../rendering/VisualizerEngine';
import { useAudioStore } from '../state/useAudioStore';

export class ExportEngine {
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRecording = false;
  private activeMimeType = 'video/webm';

  public static isMp4Supported(): boolean {
    if (typeof MediaRecorder === 'undefined') return false;
    return (
      MediaRecorder.isTypeSupported('video/mp4;codecs=avc1.42E01E,mp4a.40.2') ||
      MediaRecorder.isTypeSupported('video/mp4')
    );
  }

  public getOutputExtension(): 'webm' | 'mp4' {
    return this.activeMimeType.includes('mp4') ? 'mp4' : 'webm';
  }

  public async startRecording(
    canvas: HTMLCanvasElement,
    settings: ExportSettings
  ): Promise<void> {
    if (this.isRecording) return;
    this.recordedChunks = [];

    // Lock VisualizerEngine internal pixel dimensions to exact selected export resolution
    const engine = getActiveVisualizerEngine();
    engine?.lockExportResolution(settings.resolution.width, settings.resolution.height);

    // Capture canvas stream at specified FPS
    const canvasStream = canvas.captureStream(settings.fps);

    // Capture audio stream from AudioEngine
    const audioStream = audioEngine.getMediaStream();
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    if (audioStream && audioStream.getAudioTracks().length > 0) {
      combinedTracks.push(audioStream.getAudioTracks()[0]);
    }

    const combinedStream = new MediaStream(combinedTracks);

    // Negotiate optimal container & codec (note: alpha channel requires WebM VP9/VP8)
    const wantMp4 = settings.format === 'mp4' && !settings.transparent;
    const candidateMimes = wantMp4
      ? [
          'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
          'video/mp4',
          'video/webm;codecs=vp9,opus',
          'video/webm',
        ]
      : [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm',
        ];

    let selectedMime = '';
    for (const mime of candidateMimes) {
      if (MediaRecorder.isTypeSupported(mime)) {
        selectedMime = mime;
        break;
      }
    }
    this.activeMimeType = selectedMime || 'video/webm';

    const bps = (settings.bitrateMbps || 16) * 1_000_000;
    const options: MediaRecorderOptions = {
      mimeType: selectedMime || undefined,
      videoBitsPerSecond: bps,
    };

    try {
      this.mediaRecorder = new MediaRecorder(combinedStream, options);
    } catch (e) {
      console.warn('Fallback to default MediaRecorder options', e);
      this.mediaRecorder = new MediaRecorder(combinedStream);
      this.activeMimeType = this.mediaRecorder.mimeType || 'video/webm';
    }

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.recordedChunks.push(event.data);
      }
    };

    this.isRecording = true;
    this.mediaRecorder.start(250);

    // Restart audio from beginning and keep Zustand transport store synchronized
    if (useAudioStore.getState().audioSourceType !== 'mic') {
      audioEngine.seek(0);
      audioEngine.play();
      useAudioStore.getState().setIsPlaying(true);
    }
  }

  public stopRecording(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder || !this.isRecording) {
        getActiveVisualizerEngine()?.unlockExportResolution();
        return reject(new Error('No active recording'));
      }

      const recorder = this.mediaRecorder;
      recorder.onstop = () => {
        this.isRecording = false;
        getActiveVisualizerEngine()?.unlockExportResolution();
        if (useAudioStore.getState().audioSourceType !== 'mic') {
          audioEngine.pause();
          useAudioStore.getState().setIsPlaying(false);
        }
        const blob = new Blob(this.recordedChunks, {
          type: recorder.mimeType || this.activeMimeType || 'video/webm',
        });
        resolve(blob);
      };

      recorder.stop();
    });
  }

  public getIsRecording(): boolean {
    return this.isRecording;
  }
}

export const exportEngine = new ExportEngine();
