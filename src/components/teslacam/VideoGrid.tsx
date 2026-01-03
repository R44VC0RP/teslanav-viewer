'use client';

import { useRef, useEffect, useCallback, useState, forwardRef, useImperativeHandle } from 'react';
import { cn } from '@/lib/utils';
import type { TeslaCamEvent, CameraPosition, LayoutMode, SeiMetadata } from '@/types/telemetry';
import { LAYOUT_PRESETS } from '@/types/telemetry';

interface VideoGridProps {
  event: TeslaCamEvent | null;
  layout: LayoutMode;
  privacyEnabled: boolean;
  nightSightEnabled: boolean;
  playbackRate?: number;
  onTimeUpdate?: (time: number) => void;
  onDurationChange?: (duration: number) => void;
}

export interface VideoGridRef {
  play: () => void;
  pause: () => void;
  seek: (time: number) => void;
  setPlaybackRate: (rate: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  isPlaying: () => boolean;
  drawToCanvas: (canvas: HTMLCanvasElement, metadata: SeiMetadata | null) => void;
}

const CAMERA_LABELS: Record<CameraPosition, string> = {
  front: 'FRONT',
  back: 'BACK',
  left_repeater: 'LEFT REPEATER',
  right_repeater: 'RIGHT REPEATER',
  left_pillar: 'LEFT PILLAR',
  right_pillar: 'RIGHT PILLAR',
};

export const VideoGrid = forwardRef<VideoGridRef, VideoGridProps>(function VideoGrid(
  { event, layout, privacyEnabled, nightSightEnabled, playbackRate = 1, onTimeUpdate, onDurationChange },
  ref
) {
  const videoRefs = useRef<Record<CameraPosition, HTMLVideoElement | null>>({
    front: null,
    back: null,
    left_repeater: null,
    right_repeater: null,
    left_pillar: null,
    right_pillar: null,
  });
  
  const [zoomedCamera, setZoomedCamera] = useState<CameraPosition | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const animationFrameRef = useRef<number | null>(null);
  const masterVideo = videoRefs.current.front;

  // Sync loop
  const syncLoop = useCallback(() => {
    const master = videoRefs.current.front;
    if (!master || master.paused) {
      setIsPlaying(false);
      return;
    }

    const t = master.currentTime;
    onTimeUpdate?.(t);

    // Sync other videos
    Object.entries(videoRefs.current).forEach(([key, video]) => {
      if (video && key !== 'front' && video.src && !video.paused) {
        if (Math.abs(video.currentTime - t) > 0.15) {
          video.currentTime = t;
        }
      }
    });

    animationFrameRef.current = requestAnimationFrame(syncLoop);
  }, [onTimeUpdate]);

  // Load event
  useEffect(() => {
    if (!event) return;

    // Reset all videos
    Object.values(videoRefs.current).forEach(video => {
      if (video) video.src = '';
    });

    // Load available files
    Object.entries(event.files).forEach(([cam, file]) => {
      const video = videoRefs.current[cam as CameraPosition];
      if (video && file) {
        const url = URL.createObjectURL(file);
        video.src = url;
      }
    });
  }, [event]);

  // Handle master video metadata load
  useEffect(() => {
    const master = videoRefs.current.front;
    if (!master) return;

    const handleMetadata = () => {
      onDurationChange?.(master.duration);
    };

    master.addEventListener('loadedmetadata', handleMetadata);
    return () => master.removeEventListener('loadedmetadata', handleMetadata);
  }, [onDurationChange]);

  // Expose methods via ref
  useImperativeHandle(ref, () => ({
    play: () => {
      setIsPlaying(true);
      Object.values(videoRefs.current).forEach(video => {
        if (video?.src) video.play().catch(() => {});
      });
      syncLoop();
    },
    pause: () => {
      setIsPlaying(false);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      Object.values(videoRefs.current).forEach(video => {
        if (video?.src) video.pause();
      });
    },
    seek: (time: number) => {
      Object.values(videoRefs.current).forEach(video => {
        if (video?.src && Number.isFinite(time)) {
          video.currentTime = time;
        }
      });
      onTimeUpdate?.(time);
    },
    setPlaybackRate: (rate: number) => {
      Object.values(videoRefs.current).forEach(video => {
        if (video) video.playbackRate = rate;
      });
    },
    getCurrentTime: () => videoRefs.current.front?.currentTime || 0,
    getDuration: () => videoRefs.current.front?.duration || 0,
    isPlaying: () => isPlaying,
    drawToCanvas: (canvas: HTMLCanvasElement, metadata: SeiMetadata | null) => {
      drawVideosToCanvas(canvas, metadata);
    },
  }), [isPlaying, syncLoop, onTimeUpdate]);
  
  // Update playback rate when prop changes
  useEffect(() => {
    Object.values(videoRefs.current).forEach(video => {
      if (video) video.playbackRate = playbackRate;
    });
  }, [playbackRate]);

  const drawVideosToCanvas = (canvas: HTMLCanvasElement, metadata: SeiMetadata | null) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);

    const layoutOrder = LAYOUT_PRESETS[layout];

    if (zoomedCamera) {
      // Single camera mode
      const video = videoRefs.current[zoomedCamera];
      if (video?.src && video.readyState >= 2) {
        const vw = video.videoWidth || 1280;
        const vh = video.videoHeight || 960;
        const scale = Math.min(w / vw, h / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        const dx = (w - dw) / 2;
        const dy = (h - dh) / 2;

        ctx.drawImage(video, dx, dy, dw, dh);

        // Privacy mask
        if (zoomedCamera === 'back' && privacyEnabled) {
          ctx.fillStyle = '#000';
          ctx.fillRect(dx, dy + dh * 0.75, dw, dh * 0.25);
        }
      }
    } else if (layout === 'front-focus') {
      // Front focus layout
      drawCam(ctx, 'front', 0, 0, w, h);

      const pipW = w * 0.18;
      const pipH = h * 0.22;
      const pipBackW = w * 0.22;
      const margin = 10;

      drawCam(ctx, 'left_pillar', margin, margin, pipW, pipH);
      drawCam(ctx, 'right_pillar', w - pipW - margin, margin, pipW, pipH);
      drawCam(ctx, 'left_repeater', margin, h - pipH - margin, pipW, pipH);
      drawCam(ctx, 'right_repeater', w - pipW - margin, h - pipH - margin, pipW, pipH);

      const backX = (w - pipBackW) / 2;
      drawCam(ctx, 'back', backX, h - pipH - margin, pipBackW, pipH);

      if (privacyEnabled) {
        ctx.fillStyle = '#000';
        ctx.fillRect(backX, h - pipH - margin + pipH * 0.75, pipBackW, pipH * 0.25);
      }
    } else {
      // Standard 3x2 grid
      const cw = w / 3;
      const ch = h / 2;

      const positions = [
        { x: 0, y: 0 },
        { x: cw, y: 0 },
        { x: cw * 2, y: 0 },
        { x: 0, y: ch },
        { x: cw, y: ch },
        { x: cw * 2, y: ch },
      ];

      layoutOrder.forEach((cam, i) => {
        const pos = positions[i];
        drawCam(ctx, cam, pos.x, pos.y, cw, ch);

        if (cam === 'back' && privacyEnabled) {
          ctx.fillStyle = '#000';
          ctx.fillRect(pos.x, pos.y + ch * 0.75, cw, ch * 0.25);
        }
      });
    }

    // Draw HUD overlay
    if (metadata) {
      drawHUD(ctx, w, h, metadata);
    }
  };

  const drawCam = (
    ctx: CanvasRenderingContext2D, 
    cam: CameraPosition, 
    x: number, 
    y: number, 
    w: number, 
    h: number
  ) => {
    const video = videoRefs.current[cam];
    if (video?.src && video.readyState >= 2) {
      ctx.drawImage(video, x, y, w, h);
    } else {
      ctx.fillStyle = '#111';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#333';
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(CAMERA_LABELS[cam], x + w / 2, y + h / 2);
    }
  };

  const drawHUD = (
    ctx: CanvasRenderingContext2D, 
    w: number, 
    h: number, 
    data: SeiMetadata
  ) => {
    ctx.save();
    ctx.shadowColor = 'black';
    ctx.shadowBlur = 4;

    const speed = Math.round((data.vehicleSpeedMps || 0) * 2.23694);
    const gear = ['P', 'D', 'R', 'N'][data.gearState || 0] || '?';
    const apState = ['MANUAL', 'FSD', 'STEER', 'TACC'][data.autopilotState || 0] || 'MANUAL';

    const boxW = 540;
    const boxH = 100;
    const boxX = (w - boxW) / 2;
    const boxY = h - boxH - 20;

    // Background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(boxX, boxY, boxW, boxH);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const contentY = boxY + boxH / 2;

    // Speed
    ctx.fillStyle = 'white';
    ctx.font = 'bold 45px sans-serif';
    ctx.fillText(`${speed}`, boxX + 115, contentY - 8);

    ctx.font = 'bold 12px sans-serif';
    ctx.fillStyle = '#aaa';
    ctx.fillText('MPH', boxX + 115, contentY + 24);

    // Gear
    ctx.fillStyle = '#00f3ff';
    ctx.font = 'bold 35px monospace';
    ctx.fillText(gear, boxX + 335, contentY);

    // AP Status
    let apColor = '#888';
    if (data.autopilotState === 1) apColor = '#ffd700';
    else if ((data.autopilotState || 0) >= 2) apColor = '#00f3ff';

    ctx.fillStyle = apColor;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(apState, boxX + 490, contentY);

    ctx.restore();
  };

  const handleCameraClick = (camera: CameraPosition) => {
    setZoomedCamera(prev => prev === camera ? null : camera);
  };

  const cameras: CameraPosition[] = ['left_pillar', 'front', 'right_pillar', 'left_repeater', 'back', 'right_repeater'];

  return (
    <div 
      className={cn(
        'grid gap-1 w-full aspect-[16/9] bg-black rounded-lg overflow-hidden',
        layout === 'front-focus' ? 'grid-cols-1' : 'grid-cols-3 grid-rows-2',
        nightSightEnabled && 'brightness-150 contrast-125'
      )}
    >
      {cameras.map((camera) => (
        <div
          key={camera}
          className={cn(
            'relative bg-zinc-900 cursor-pointer transition-all',
            zoomedCamera === camera && 'col-span-3 row-span-2',
            zoomedCamera && zoomedCamera !== camera && 'hidden'
          )}
          onClick={() => handleCameraClick(camera)}
        >
          <video
            ref={(el) => { videoRefs.current[camera] = el; }}
            className="w-full h-full object-cover"
            muted
            playsInline
          />
          <div className="absolute bottom-2 left-2 text-xs text-white/70 bg-black/50 px-2 py-1 rounded">
            {CAMERA_LABELS[camera]}
          </div>
          {camera === 'back' && privacyEnabled && (
            <div className="absolute bottom-0 left-0 right-0 h-1/4 bg-black" />
          )}
        </div>
      ))}
    </div>
  );
});
