'use client';

import { useState, useCallback, useRef } from 'react';
import type { TeslaCamEvent, VideoFrame, SeiMetadata, EventBadge } from '@/types/telemetry';
import { parseTelemetry, classifyFrames, getMetadataAtTime, exportGPX, exportCSV } from '@/lib/telemetry-parser';

interface TelemetryState {
  frames: VideoFrame[];
  durations: number[];
  path: [number, number][];
  currentMetadata: SeiMetadata | null;
  isLoading: boolean;
}

export function useTelemetry() {
  const [state, setState] = useState<TelemetryState>({
    frames: [],
    durations: [],
    path: [],
    currentMetadata: null,
    isLoading: false,
  });

  const classificationCache = useRef<Map<string, EventBadge[]>>(new Map());

  const loadTelemetry = useCallback(async (file: File) => {
    setState(prev => ({ ...prev, isLoading: true }));
    
    try {
      const { frames, durations, path } = await parseTelemetry(file);
      setState({
        frames,
        durations,
        path,
        currentMetadata: null,
        isLoading: false,
      });
      return { frames, durations, path };
    } catch (err) {
      console.error('Failed to parse telemetry:', err);
      setState(prev => ({ ...prev, isLoading: false }));
      return null;
    }
  }, []);

  const updateTime = useCallback((currentTimeSeconds: number) => {
    const currentTimeMs = currentTimeSeconds * 1000;
    const metadata = getMetadataAtTime(state.frames, state.durations, currentTimeMs);
    if (metadata) {
      setState(prev => ({ ...prev, currentMetadata: metadata }));
    }
  }, [state.frames, state.durations]);

  const classifyEvent = useCallback(async (event: TeslaCamEvent): Promise<EventBadge[]> => {
    const cacheKey = event.timestamp;
    
    // Check cache first
    const cached = classificationCache.current.get(cacheKey);
    if (cached) return cached;
    
    const frontFile = event.files.front;
    if (!frontFile) return [];
    
    try {
      const { frames } = await parseTelemetry(frontFile);
      const badges = classifyFrames(frames);
      classificationCache.current.set(cacheKey, badges);
      return badges;
    } catch (err) {
      console.warn('Classification failed:', err);
      return [];
    }
  }, []);

  const downloadGPX = useCallback(() => {
    if (state.frames.length === 0) return;
    
    const gpx = exportGPX(state.frames, state.durations);
    const blob = new Blob([gpx], { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'teslacam.gpx';
    a.click();
    URL.revokeObjectURL(url);
  }, [state.frames, state.durations]);

  const downloadCSV = useCallback(() => {
    if (state.frames.length === 0) return;
    
    const csv = exportCSV(state.frames, state.durations);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'teslacam.csv';
    a.click();
    URL.revokeObjectURL(url);
  }, [state.frames, state.durations]);

  return {
    ...state,
    loadTelemetry,
    updateTime,
    classifyEvent,
    downloadGPX,
    downloadCSV,
  };
}
