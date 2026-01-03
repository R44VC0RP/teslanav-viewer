'use client';

import { useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import 'leaflet/dist/leaflet.css';

// Dynamic import to avoid SSR issues with Leaflet
let L: typeof import('leaflet') | null = null;

interface MiniMapProps {
  path: [number, number][];
  currentPosition: { lat: number; lng: number; heading: number } | null;
}

// Create a rotatable divIcon with the nav image
function createRotatableIcon(leaflet: typeof import('leaflet'), heading: number) {
  return leaflet.divIcon({
    className: 'nav-marker-wrapper',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    html: `<img 
      src="/nav-item.png" 
      style="
        width: 32px; 
        height: 32px; 
        transform: rotate(${heading}deg);
        transform-origin: center;
        transition: transform 0.3s ease-out;
      " 
    />`,
  });
}

export function MiniMap({ path, currentPosition }: MiniMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<import('leaflet').Map | null>(null);
  const markerRef = useRef<import('leaflet').Marker | null>(null);
  const pathLayerRef = useRef<import('leaflet').Polyline | null>(null);
  const currentHeadingRef = useRef<number>(0);

  useEffect(() => {
    // Dynamic import Leaflet on client side only
    const initMap = async () => {
      if (typeof window === 'undefined' || !mapRef.current) return;
      
      if (!L) {
        L = await import('leaflet');
      }
      
      if (mapInstanceRef.current) return;

      const map = L.map(mapRef.current, {
        zoomControl: false,
        attributionControl: false,
      }).setView([0, 0], 15);

      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(map);

      // Use divIcon for rotation support
      const navIcon = createRotatableIcon(L, 0);
      markerRef.current = L.marker([0, 0], { icon: navIcon }).addTo(map);
      
      pathLayerRef.current = L.polyline([], { 
        color: '#ef4444', // Red to match the nav icon
        weight: 3, 
        opacity: 0.8 
      }).addTo(map);

      mapInstanceRef.current = map;
    };

    initMap();

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update path
  useEffect(() => {
    if (!pathLayerRef.current || !mapInstanceRef.current || path.length === 0) return;

    pathLayerRef.current.setLatLngs(path);
    mapInstanceRef.current.fitBounds(pathLayerRef.current.getBounds(), { 
      padding: [20, 20] 
    });
  }, [path]);

  // Update current position and heading
  useEffect(() => {
    if (!markerRef.current || !mapInstanceRef.current || !currentPosition || !L) return;
    if (Math.abs(currentPosition.lat) < 0.1 && Math.abs(currentPosition.lng) < 0.1) return;

    const pos: [number, number] = [currentPosition.lat, currentPosition.lng];
    markerRef.current.setLatLng(pos);

    if (!mapInstanceRef.current.getBounds().contains(pos)) {
      mapInstanceRef.current.panTo(pos);
    }

    // Update icon rotation by replacing the icon with new heading
    // Only update if heading changed significantly to avoid excessive DOM updates
    const headingDiff = Math.abs(currentPosition.heading - currentHeadingRef.current);
    if (headingDiff > 2) {
      currentHeadingRef.current = currentPosition.heading;
      markerRef.current.setIcon(createRotatableIcon(L, currentPosition.heading));
    }
  }, [currentPosition]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Map</CardTitle>
      </CardHeader>
      <CardContent>
        <div 
          ref={mapRef} 
          className="h-40 w-full rounded-md overflow-hidden bg-zinc-900"
        />
      </CardContent>
    </Card>
  );
}
