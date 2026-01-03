'use client';

import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle, useMemo } from 'react';
import { FloatingHUD } from './FloatingHUD';
import { Map, MapMarker, MarkerContent, MapRoute, useMap } from '@/components/ui/map';
import { cn } from '@/lib/utils';
import type { TeslaCamEvent, SeiMetadata } from '@/types/telemetry';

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
}

export const ContentMode = forwardRef<ContentModeRef, ContentModeProps>(
  function ContentMode({ event, metadata, path, nightSightEnabled, playbackRate = 1, onTimeUpdate, onDurationChange }, ref) {
    const frontVideoRef = useRef<HTMLVideoElement>(null);
    const backVideoRef = useRef<HTMLVideoElement>(null);
    const leftPillarVideoRef = useRef<HTMLVideoElement>(null);
    const rightPillarVideoRef = useRef<HTMLVideoElement>(null);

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
          <div className="relative flex-1 min-h-0">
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
