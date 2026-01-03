import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

export interface ExportOptions {
  fps: 30 | 60;
  quality: 'high' | 'medium' | 'low';
  resolution: { width: number; height: number };
}

export interface ExportProgress {
  stage: 'capturing' | 'encoding' | 'finalizing';
  progress: number; // 0-100
  message: string;
}

// Quality -> bitrate mapping (bits per second)
const QUALITY_BITRATE = {
  high: 8_000_000,   // 8 Mbps
  medium: 4_000_000, // 4 Mbps
  low: 2_000_000,    // 2 Mbps
};

/**
 * Check if WebCodecs is supported in this browser
 */
export function isWebCodecsSupported(): boolean {
  return (
    typeof VideoEncoder !== 'undefined' &&
    typeof VideoFrame !== 'undefined'
  );
}

/**
 * Get the best supported H.264 codec string for the given resolution
 */
async function getSupportedH264Codec(width: number, height: number): Promise<string | null> {
  // List of H.264 codec strings to try, in order of preference
  // Format: avc1.PPCCLL where PP=profile, CC=constraints, LL=level
  const codecs = [
    'avc1.640028', // High Profile, Level 4.0 (up to 1080p30, 720p60)
    'avc1.64001f', // High Profile, Level 3.1 (up to 720p30)
    'avc1.4d0028', // Main Profile, Level 4.0
    'avc1.4d001f', // Main Profile, Level 3.1
    'avc1.42001f', // Baseline Profile, Level 3.1
    'avc1.42e01e', // Constrained Baseline, Level 3.0
  ];

  for (const codec of codecs) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate: 4_000_000,
        framerate: 30,
      });
      if (support.supported) {
        return codec;
      }
    } catch {
      // Try next codec
    }
  }

  return null;
}

export interface VideoExporter {
  addFrame(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<void>;
  finish(): Promise<Blob>;
}

/**
 * Create a video exporter using WebCodecs + mp4-muxer
 */
export async function createVideoExporter(
  options: ExportOptions,
  onProgress?: (progress: ExportProgress) => void
): Promise<VideoExporter> {
  const { fps, quality, resolution } = options;
  const { width, height } = resolution;

  // Find a supported codec
  const codec = await getSupportedH264Codec(width, height);
  if (!codec) {
    throw new Error('No supported H.264 codec found. Please use Chrome or Edge.');
  }

  const bitrate = QUALITY_BITRATE[quality];
  let frameCount = 0;
  let encodedFrameCount = 0;
  let totalFrames = 0;

  // Create the MP4 muxer
  const muxer = new Muxer({
    target: new ArrayBufferTarget(),
    video: {
      codec: 'avc',
      width,
      height,
    },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  // Create and configure the video encoder
  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      muxer.addVideoChunk(chunk, metadata);
      encodedFrameCount++;
      
      if (totalFrames > 0) {
        const progress = Math.round((encodedFrameCount / totalFrames) * 100);
        onProgress?.({
          stage: 'encoding',
          progress: Math.min(progress, 99),
          message: `Encoding frame ${encodedFrameCount}/${totalFrames}...`,
        });
      }
    },
    error: (error) => {
      console.error('VideoEncoder error:', error);
    },
  });

  await encoder.configure({
    codec,
    width,
    height,
    bitrate,
    framerate: fps,
    latencyMode: 'quality',
    // Use AVC format for better compatibility
    avc: { format: 'avc' },
  });

  return {
    async addFrame(canvas: HTMLCanvasElement | OffscreenCanvas) {
      // Handle encoder backpressure - wait if too many frames are queued
      while (encoder.encodeQueueSize > 5) {
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      // Calculate timestamp in microseconds
      const timestamp = (frameCount / fps) * 1_000_000;
      const duration = (1 / fps) * 1_000_000;

      // Create VideoFrame from canvas
      const frame = new VideoFrame(canvas, {
        timestamp,
        duration,
      });

      // Encode the frame (keyframe every 2 seconds)
      const isKeyFrame = frameCount % (fps * 2) === 0;
      encoder.encode(frame, { keyFrame: isKeyFrame });
      frame.close();

      frameCount++;
    },

    async finish() {
      totalFrames = frameCount;

      onProgress?.({
        stage: 'encoding',
        progress: 0,
        message: 'Flushing encoder...',
      });

      // Flush remaining frames
      await encoder.flush();
      encoder.close();

      onProgress?.({
        stage: 'finalizing',
        progress: 95,
        message: 'Finalizing MP4...',
      });

      // Finalize the muxer
      muxer.finalize();

      // Get the buffer and create a Blob
      const { buffer } = muxer.target as ArrayBufferTarget;

      onProgress?.({
        stage: 'finalizing',
        progress: 100,
        message: 'Complete!',
      });

      return new Blob([buffer], { type: 'video/mp4' });
    },
  };
}

/**
 * Download a blob as a file
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Legacy function for compatibility - now creates exporter internally
 * @deprecated Use createVideoExporter instead for better control
 */
export async function exportToMP4(
  frames: Blob[],
  options: ExportOptions,
  onProgress?: (progress: ExportProgress) => void
): Promise<Blob> {
  if (!isWebCodecsSupported()) {
    throw new Error('WebCodecs not supported. Please use Chrome or Edge browser.');
  }

  onProgress?.({
    stage: 'encoding',
    progress: 0,
    message: 'Initializing encoder...',
  });

  const exporter = await createVideoExporter(options, onProgress);
  
  // Create a temporary canvas to draw frames
  const canvas = new OffscreenCanvas(options.resolution.width, options.resolution.height);
  const ctx = canvas.getContext('2d')!;

  // Process each frame blob
  for (let i = 0; i < frames.length; i++) {
    const imageBitmap = await createImageBitmap(frames[i]);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imageBitmap, 0, 0);
    imageBitmap.close();

    await exporter.addFrame(canvas);

    onProgress?.({
      stage: 'capturing',
      progress: Math.round(((i + 1) / frames.length) * 50),
      message: `Processing frame ${i + 1}/${frames.length}...`,
    });
  }

  return exporter.finish();
}
