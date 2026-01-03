'use client';

import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle, useMemo } from 'react';
import { FloatingHUD } from './FloatingHUD';
import { Map, MapMarker, MarkerContent, MapRoute, useMap } from '@/components/ui/map';
import { cn } from '@/lib/utils';
import type { TeslaCamEvent, SeiMetadata } from '@/types/telemetry';
import { createVideoExporter, downloadBlob, isWebCodecsSupported, type ExportProgress, type ExportOptions } from '@/lib/video-exporter';
import { renderHUDToCanvas } from '@/lib/hud-canvas-renderer';

interface ContentModeProps {
  event: TeslaCamEvent | null;
  metadata: SeiMetadata | null;
  path: [number, number][];
  nightSightEnabled?: boolean;
  playbackRate?: number;
  onTimeUpdate?: (time: number) => void;
  onDurationChange?: (duration: number) => void;
}

export interface ContentModeRef {
  play: () => void;
  pause: () => void;
  seek: (time: number) => void;
  setPlaybackRate: (rate: number) => void;
  exportVideo: (options: ExportOptions, onProgress?: (progress: ExportProgress) => void) => Promise<void>;
  getDuration: () => number;
}

export const ContentMode = forwardRef<ContentModeRef, ContentModeProps>(
  function ContentMode({ event, metadata, path, nightSightEnabled, playbackRate = 1, onTimeUpdate, onDurationChange }, ref) {
    const frontVideoRef = useRef<HTMLVideoElement>(null);
    const backVideoRef = useRef<HTMLVideoElement>(null);
    const leftPillarVideoRef = useRef<HTMLVideoElement>(null);
    const rightPillarVideoRef = useRef<HTMLVideoElement>(null);
    const viewerContainerRef = useRef<HTMLDivElement>(null);
    const mapContainerRef = useRef<HTMLDivElement>(null);

    // Determine which camera to show based on gear (reverse = back camera)
    const isReversing = metadata?.gearState === 2; // GearState.REVERSE
    
    // Turn signals
    const leftBlinker = metadata?.blinkerOnLeft || false;
    const rightBlinker = metadata?.blinkerOnRight || false;

    // Current position
    const lat = metadata?.latitudeDeg || 0;
    const lng = metadata?.longitudeDeg || 0;
    const heading = metadata?.headingDeg || 0;
    const speedMph = (metadata?.vehicleSpeedMps || 0) * 2.23694;
    
    const hasValidPosition = Math.abs(lat) > 0.1 || Math.abs(lng) > 0.1;

    // Dynamic zoom based on speed
    const zoom = useMemo(() => {
      if (speedMph < 5) return 18;
      if (speedMph < 15) return 17;
      if (speedMph < 30) return 16;
      if (speedMph < 50) return 15;
      return 14;
    }, [speedMph]);

    // Convert path from [lat, lng] to [lng, lat] for MapLibre
    const routeCoordinates = useMemo(() => {
      return path.map(([lat, lng]) => [lng, lat] as [number, number]);
    }, [path]);



    // Expose controls via ref
    useImperativeHandle(ref, () => ({
      play: () => {
        frontVideoRef.current?.play();
        backVideoRef.current?.play();
        leftPillarVideoRef.current?.play();
        rightPillarVideoRef.current?.play();
      },
      pause: () => {
        frontVideoRef.current?.pause();
        backVideoRef.current?.pause();
        leftPillarVideoRef.current?.pause();
        rightPillarVideoRef.current?.pause();
      },
      seek: (time: number) => {
        if (frontVideoRef.current) frontVideoRef.current.currentTime = time;
        if (backVideoRef.current) backVideoRef.current.currentTime = time;
        if (leftPillarVideoRef.current) leftPillarVideoRef.current.currentTime = time;
        if (rightPillarVideoRef.current) rightPillarVideoRef.current.currentTime = time;
      },
      setPlaybackRate: (rate: number) => {
        if (frontVideoRef.current) frontVideoRef.current.playbackRate = rate;
        if (backVideoRef.current) backVideoRef.current.playbackRate = rate;
        if (leftPillarVideoRef.current) leftPillarVideoRef.current.playbackRate = rate;
        if (rightPillarVideoRef.current) rightPillarVideoRef.current.playbackRate = rate;
      },
      getDuration: () => {
        return frontVideoRef.current?.duration || 0;
      },
      exportVideo: async (options: ExportOptions, onProgress?: (progress: ExportProgress) => void) => {
        if (!frontVideoRef.current) {
          throw new Error('No video loaded');
        }

        // Check WebCodecs support
        if (!isWebCodecsSupported()) {
          throw new Error('WebCodecs not supported. Please use Chrome or Edge browser.');
        }

        const duration = frontVideoRef.current.duration;
        const frameInterval = 1 / options.fps;
        const totalFrames = Math.ceil(duration * options.fps);
        const { width, height } = options.resolution;

        // Pause playback during export
        frontVideoRef.current.pause();
        backVideoRef.current?.pause();
        leftPillarVideoRef.current?.pause();
        rightPillarVideoRef.current?.pause();

        onProgress?.({
          stage: 'capturing',
          progress: 0,
          message: 'Initializing encoder...',
        });

        // Create the video exporter
        const exporter = await createVideoExporter(options, onProgress);

        // Create offscreen canvas for compositing
        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext('2d', { willReadFrequently: false })!;

        // Get map canvas reference
        const mapCanvas = mapContainerRef.current?.querySelector('.maplibregl-canvas') as HTMLCanvasElement | null;

        // Capture frames by seeking through the video
        for (let i = 0; i < totalFrames; i++) {
          const time = i * frameInterval;
          
          // Seek all videos to the same time
          frontVideoRef.current.currentTime = time;
          if (backVideoRef.current) backVideoRef.current.currentTime = time;
          if (leftPillarVideoRef.current) leftPillarVideoRef.current.currentTime = time;
          if (rightPillarVideoRef.current) rightPillarVideoRef.current.currentTime = time;

          // Wait for seek to complete
          await new Promise<void>((resolve) => {
            const onSeeked = () => {
              frontVideoRef.current?.removeEventListener('seeked', onSeeked);
              resolve();
            };
            frontVideoRef.current?.addEventListener('seeked', onSeeked);
          });

          // Get current telemetry for this frame (approximation - uses current metadata)
          // In a perfect implementation, we'd have frame-by-frame telemetry
          const frameMetadata = metadata;

          // Determine which video to show based on gear state at this frame
          const showBackCamera = frameMetadata?.gearState === 2;
          const activeVideo = showBackCamera ? backVideoRef.current : frontVideoRef.current;
          const showLeftPillar = frameMetadata?.blinkerOnLeft || false;
          const showRightPillar = frameMetadata?.blinkerOnRight || false;

          // Clear canvas
          ctx.fillStyle = '#000000';
          ctx.fillRect(0, 0, width, height);

          // === Draw Video Section (Top Half) ===
          const videoHeight = height / 2;
          
          if (activeVideo && activeVideo.readyState >= 2) {
            // Draw main video (cover fit)
            const videoAspect = activeVideo.videoWidth / activeVideo.videoHeight;
            const targetAspect = width / videoHeight;
            
            let sx = 0, sy = 0, sw = activeVideo.videoWidth, sh = activeVideo.videoHeight;
            
            if (videoAspect > targetAspect) {
              // Video is wider - crop sides
              sw = activeVideo.videoHeight * targetAspect;
              sx = (activeVideo.videoWidth - sw) / 2;
            } else {
              // Video is taller - crop top/bottom
              sh = activeVideo.videoWidth / targetAspect;
              sy = (activeVideo.videoHeight - sh) / 2;
            }
            
            // Apply night sight filter if enabled
            if (nightSightEnabled) {
              ctx.filter = 'brightness(1.5) contrast(1.1)';
            }
            
            ctx.drawImage(activeVideo, sx, sy, sw, sh, 0, 0, width, videoHeight);
            ctx.filter = 'none';
          }

          // Draw pillar cameras if blinkers are on
          const pillarWidth = width * 0.30;
          const pillarHeight = pillarWidth * (9/16); // 16:9 aspect
          const pillarY = videoHeight - pillarHeight - 12;
          const pillarPadding = 12;

          if (showLeftPillar && leftPillarVideoRef.current && leftPillarVideoRef.current.readyState >= 2) {
            ctx.save();
            // Draw rounded rect background
            ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            roundedRect(ctx, pillarPadding - 2, pillarY - 2, pillarWidth + 4, pillarHeight + 4, 8);
            ctx.fill();
            
            // Clip to rounded rect and draw video
            ctx.beginPath();
            roundedRect(ctx, pillarPadding, pillarY, pillarWidth, pillarHeight, 6);
            ctx.clip();
            
            if (nightSightEnabled) ctx.filter = 'brightness(1.5) contrast(1.1)';
            ctx.drawImage(leftPillarVideoRef.current, pillarPadding, pillarY, pillarWidth, pillarHeight);
            ctx.filter = 'none';
            ctx.restore();
          }

          if (showRightPillar && rightPillarVideoRef.current && rightPillarVideoRef.current.readyState >= 2) {
            ctx.save();
            const pillarX = width - pillarWidth - pillarPadding;
            
            ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            roundedRect(ctx, pillarX - 2, pillarY - 2, pillarWidth + 4, pillarHeight + 4, 8);
            ctx.fill();
            
            ctx.beginPath();
            roundedRect(ctx, pillarX, pillarY, pillarWidth, pillarHeight, 6);
            ctx.clip();
            
            if (nightSightEnabled) ctx.filter = 'brightness(1.5) contrast(1.1)';
            ctx.drawImage(rightPillarVideoRef.current, pillarX, pillarY, pillarWidth, pillarHeight);
            ctx.filter = 'none';
            ctx.restore();
          }

          // Draw camera label
          ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
          roundedRect(ctx, 12, 12, 60, 24, 4);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
          ctx.font = '600 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(showBackCamera ? 'REAR' : 'FRONT', 42, 24);

          // === Draw Map Section (Bottom Half) ===
          if (mapCanvas) {
            try {
              // Draw the map canvas to bottom half
              ctx.drawImage(mapCanvas, 0, videoHeight, width, height - videoHeight);
            } catch (e) {
              // Map canvas might not be ready, fill with dark background
              ctx.fillStyle = '#1a1a2e';
              ctx.fillRect(0, videoHeight, width, height - videoHeight);
            }
          } else {
            // No map available, fill with dark background
            ctx.fillStyle = '#1a1a2e';
            ctx.fillRect(0, videoHeight, width, height - videoHeight);
          }

          // === Draw HUD Overlay (positioned at junction of video/map) ===
          renderHUDToCanvas(ctx, frameMetadata, width, height, { scale: width / 1080 });

          // Add frame to encoder
          await exporter.addFrame(canvas);

          onProgress?.({
            stage: 'capturing',
            progress: Math.round(((i + 1) / totalFrames) * 80),
            message: `Capturing frame ${i + 1}/${totalFrames}...`,
          });
        }

        // Finish encoding and get the MP4
        onProgress?.({
          stage: 'encoding',
          progress: 85,
          message: 'Finalizing video...',
        });

        const mp4Blob = await exporter.finish();

        // Download the file
        const timestamp = event?.timestamp || Date.now();
        downloadBlob(mp4Blob, `teslacam-export-${timestamp}.mp4`);

        onProgress?.({
          stage: 'finalizing',
          progress: 100,
          message: 'Complete!',
        });
      },
    }));
    
    // Update playback rate when prop changes
    useEffect(() => {
      if (frontVideoRef.current) frontVideoRef.current.playbackRate = playbackRate;
      if (backVideoRef.current) backVideoRef.current.playbackRate = playbackRate;
      if (leftPillarVideoRef.current) leftPillarVideoRef.current.playbackRate = playbackRate;
      if (rightPillarVideoRef.current) rightPillarVideoRef.current.playbackRate = playbackRate;
    }, [playbackRate]);

    // Load videos when event changes
    useEffect(() => {
      if (!event) return;

      const loadVideo = async (video: HTMLVideoElement, file: File | undefined) => {
        if (!file) return;
        const url = URL.createObjectURL(file);
        video.src = url;
        return () => URL.revokeObjectURL(url);
      };

      const cleanups: (() => void)[] = [];

      if (frontVideoRef.current && event.files.front) {
        loadVideo(frontVideoRef.current, event.files.front).then(cleanup => {
          if (cleanup) cleanups.push(cleanup);
        });
      }

      if (backVideoRef.current && event.files.back) {
        loadVideo(backVideoRef.current, event.files.back).then(cleanup => {
          if (cleanup) cleanups.push(cleanup);
        });
      }

      if (leftPillarVideoRef.current && event.files.left_pillar) {
        loadVideo(leftPillarVideoRef.current, event.files.left_pillar).then(cleanup => {
          if (cleanup) cleanups.push(cleanup);
        });
      }

      if (rightPillarVideoRef.current && event.files.right_pillar) {
        loadVideo(rightPillarVideoRef.current, event.files.right_pillar).then(cleanup => {
          if (cleanup) cleanups.push(cleanup);
        });
      }

      return () => cleanups.forEach(fn => fn());
    }, [event]);

    // Time update handler (front video is master)
    const handleTimeUpdate = useCallback(() => {
      if (frontVideoRef.current && onTimeUpdate) {
        onTimeUpdate(frontVideoRef.current.currentTime);
      }
    }, [onTimeUpdate]);

    // Duration change handler
    const handleDurationChange = useCallback(() => {
      if (frontVideoRef.current && onDurationChange) {
        onDurationChange(frontVideoRef.current.duration);
      }
    }, [onDurationChange]);

    return (
      <div className="flex items-center justify-center overflow-hidden bg-black rounded-lg">
        {/* Viewer Container - 1:1 ratio, sized to fit available space */}
        <div 
          ref={viewerContainerRef}
          className="relative aspect-square flex flex-col overflow-hidden"
          style={{ height: 'min(70vh, calc(100vh - 200px))', maxWidth: '100%' }}
        >
          {/* Video Section - Top Half */}
          <div className="relative flex-1 min-h-0">
            {/* Front Camera */}
            <video
              ref={frontVideoRef}
              className={cn(
                'absolute inset-0 w-full h-full object-cover transition-opacity duration-300',
                isReversing ? 'opacity-0' : 'opacity-100',
                nightSightEnabled && 'brightness-150 contrast-110'
              )}
              muted
              playsInline
              onTimeUpdate={handleTimeUpdate}
              onDurationChange={handleDurationChange}
            />
            
            {/* Back Camera */}
            <video
              ref={backVideoRef}
              className={cn(
                'absolute inset-0 w-full h-full object-cover transition-opacity duration-300',
                isReversing ? 'opacity-100' : 'opacity-0',
                nightSightEnabled && 'brightness-150 contrast-110'
              )}
              muted
              playsInline
            />

            {/* Left Pillar Camera - Shows when left blinker is on */}
            <div 
              className={cn(
                'absolute left-3 bottom-3 w-[30%] aspect-video rounded-lg overflow-hidden border-2 border-white/20 shadow-lg transition-all duration-300',
                leftBlinker ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4 pointer-events-none'
              )}
            >
              <video
                ref={leftPillarVideoRef}
                className={cn(
                  'w-full h-full object-cover',
                  nightSightEnabled && 'brightness-150 contrast-110'
                )}
                muted
                playsInline
              />
            </div>

            {/* Right Pillar Camera - Shows when right blinker is on */}
            <div 
              className={cn(
                'absolute right-3 bottom-3 w-[30%] aspect-video rounded-lg overflow-hidden border-2 border-white/20 shadow-lg transition-all duration-300',
                rightBlinker ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-4 pointer-events-none'
              )}
            >
              <video
                ref={rightPillarVideoRef}
                className={cn(
                  'w-full h-full object-cover',
                  nightSightEnabled && 'brightness-150 contrast-110'
                )}
                muted
                playsInline
              />
            </div>

            {/* Camera Label */}
            <div className="absolute top-3 left-3 px-2 py-1 rounded bg-black/50 text-white/80 text-xs font-medium">
              {isReversing ? 'REAR' : 'FRONT'}
            </div>

            {/* No event selected placeholder */}
            {!event && (
              <div className="absolute inset-0 flex items-center justify-center bg-zinc-900">
                <p className="text-muted-foreground">Select an event to view</p>
              </div>
            )}
          </div>

          {/* Map Section - Bottom Half */}
          <div ref={mapContainerRef} className="relative flex-1 min-h-0">
            <Map
              center={hasValidPosition ? [lng, lat] : [-122.4, 37.8]}
              zoom={zoom}
              interactive={false}
            >
              {/* Route line */}
              {routeCoordinates.length >= 2 && (
                <MapRoute 
                  coordinates={routeCoordinates} 
                  color="#ef4444" 
                  width={4} 
                  opacity={0.9} 
                />
              )}
              
              {/* Current position marker */}
              {hasValidPosition && (
                <MapMarker longitude={lng} latitude={lat}>
                  <MarkerContent>
                    <img 
                      src="/nav-item.png" 
                      alt="Position"
                      className="w-12 h-12 drop-shadow-lg"
                      style={{ 
                        transform: `rotate(${heading}deg)`,
                        transition: 'transform 0.3s ease-out'
                      }}
                    />
                  </MarkerContent>
                </MapMarker>
              )}
              
              {/* Map follower component */}
              <MapFollower lat={lat} lng={lng} zoom={zoom} hasValidPosition={hasValidPosition} />
            </Map>
            
            {/* HUD Overlay - Positioned at top of map */}
            <div className="absolute inset-x-0 top-0 z-10 -translate-y-1/2 pointer-events-none">
              <FloatingHUD metadata={metadata} />
            </div>
          </div>
        </div>
      </div>
    );
  }
);

// Helper function to draw rounded rectangles
function roundedRect(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// Component to handle map following with smooth animation
function MapFollower({ lat, lng, zoom, hasValidPosition }: { lat: number; lng: number; zoom: number; hasValidPosition: boolean }) {
  const { map, isLoaded } = useMap();
  const targetRef = useRef({ lat, lng, zoom });
  const animatingRef = useRef(false);
  const initializedRef = useRef(false);

  // Update target position
  useEffect(() => {
    targetRef.current = { lat, lng, zoom };
  }, [lat, lng, zoom]);

  // Set initial position immediately (jump, no animation)
  useEffect(() => {
    if (!map || !isLoaded || !hasValidPosition || initializedRef.current) return;
    
    initializedRef.current = true;
    map.jumpTo({
      center: [lng, lat],
      zoom,
    });
  }, [map, isLoaded, hasValidPosition, lat, lng, zoom]);

  // Smooth animation loop
  useEffect(() => {
    if (!map || !isLoaded || !hasValidPosition) return;

    let animationId: number;

    const animate = () => {
      if (!map || animatingRef.current) {
        animationId = requestAnimationFrame(animate);
        return;
      }

      const target = targetRef.current;
      const currentCenter = map.getCenter();
      const currentZoom = map.getZoom();

      // Calculate distance to target
      const latDiff = Math.abs(currentCenter.lat - target.lat);
      const lngDiff = Math.abs(currentCenter.lng - target.lng);
      const zoomDiff = Math.abs(currentZoom - target.zoom);

      // Only animate if there's a meaningful difference
      const needsMove = latDiff > 0.00001 || lngDiff > 0.00001;
      const needsZoom = zoomDiff > 0.1;

      if (needsMove || needsZoom) {
        animatingRef.current = true;

        map.easeTo({
          center: [target.lng, target.lat],
          zoom: target.zoom,
          duration: 300,
          easing: (t) => t, // Linear easing for smooth continuous motion
        });

        // Reset animating flag after animation completes
        setTimeout(() => {
          animatingRef.current = false;
        }, 300);
      }

      animationId = requestAnimationFrame(animate);
    };

    animationId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [map, isLoaded, hasValidPosition]);

  return null;
}
