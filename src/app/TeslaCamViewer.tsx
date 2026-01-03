'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useQueryState, parseAsBoolean, parseAsStringLiteral, parseAsString, parseAsFloat } from 'nuqs';
import { Button } from '@/components/ui/button';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { 
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { 
  IconFolderOpen, 
  IconEye, 
  IconEyeOff, 
  IconSun, 
  IconMoon,
  IconBrandGithub,
  IconCar,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarRightCollapse,
  IconLayoutSidebarLeftExpand,
  IconLayoutSidebarRightExpand,
  IconVideo,
  IconLayoutGrid,
} from '@tabler/icons-react';
import { useFileSystem } from '@/hooks/useFileSystem';
import { useTelemetry } from '@/hooks/useTelemetry';
import { VideoGrid, VideoGridRef } from '@/components/teslacam/VideoGrid';
import { PlaybackControls } from '@/components/teslacam/PlaybackControls';
import { TelemetryHUD } from '@/components/teslacam/TelemetryHUD';
import { EventCalendar } from '@/components/teslacam/EventCalendar';
import { MiniMap } from '@/components/teslacam/MiniMap';
import { ExportPanel } from '@/components/teslacam/ExportPanel';
import { ContentMode, ContentModeRef } from '@/components/teslacam/ContentMode';
import { cn } from '@/lib/utils';
import type { TeslaCamEvent, LayoutMode, EventBadge } from '@/types/telemetry';

const layoutOptions = ['default', 'mirrored', 'front-focus'] as const;

export default function TeslaCamViewer() {
  const fileSystem = useFileSystem();
  const telemetry = useTelemetry();
  
  const videoGridRef = useRef<VideoGridRef>(null);
  const contentModeRef = useRef<ContentModeRef>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Persisted settings with nuqs (URL state)
  const [layout, setLayout] = useQueryState(
    'layout',
    parseAsStringLiteral(layoutOptions).withDefault('default')
  );
  const [privacyEnabled, setPrivacyEnabled] = useQueryState(
    'privacy',
    parseAsBoolean.withDefault(true)
  );
  const [nightSightEnabled, setNightSightEnabled] = useQueryState(
    'nightsight',
    parseAsBoolean.withDefault(false)
  );
  const [leftSidebarCollapsed, setLeftSidebarCollapsed] = useQueryState(
    'leftCollapsed',
    parseAsBoolean.withDefault(false)
  );
  const [rightSidebarCollapsed, setRightSidebarCollapsed] = useQueryState(
    'rightCollapsed',
    parseAsBoolean.withDefault(false)
  );
  const [contentMode, setContentMode] = useQueryState(
    'contentMode',
    parseAsBoolean.withDefault(false)
  );
  
  // Persist selected event timestamp and playback time in URL
  const [selectedTimestamp, setSelectedTimestamp] = useQueryState(
    'event',
    parseAsString.withDefault('')
  );
  const [urlTime, setUrlTime] = useQueryState(
    't',
    parseAsFloat.withDefault(0).withOptions({ throttleMs: 2000 })
  );
  
  const [selectedEvent, setSelectedEvent] = useState<TeslaCamEvent | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [classifications, setClassifications] = useState<Map<string, EventBadge[]>>(new Map());
  const initialLoadRef = useRef(false);
  const backgroundAnalysisRef = useRef(false);
  const [analysisProgress, setAnalysisProgress] = useState<{ current: number; total: number } | null>(null);

  // Restore selected event from URL when events are loaded
  useEffect(() => {
    if (initialLoadRef.current || fileSystem.events.length === 0 || !selectedTimestamp) return;
    
    const eventToRestore = fileSystem.events.find(e => e.timestamp === selectedTimestamp);
    if (eventToRestore) {
      initialLoadRef.current = true;
      handleSelectEvent(eventToRestore, urlTime);
    }
  }, [fileSystem.events, selectedTimestamp, urlTime]);

  // Automatic background analysis when folder is loaded
  useEffect(() => {
    if (backgroundAnalysisRef.current || fileSystem.events.length === 0) return;
    backgroundAnalysisRef.current = true;

    const analyzeAllInBackground = async () => {
      const events = fileSystem.events;
      setAnalysisProgress({ current: 0, total: events.length });

      for (let i = 0; i < events.length; i++) {
        const event = events[i];
        // Skip if already classified
        if (classifications.has(event.timestamp)) {
          setAnalysisProgress({ current: i + 1, total: events.length });
          continue;
        }

        try {
          const badges = await telemetry.classifyEvent(event);
          setClassifications(prev => {
            const next = new Map(prev);
            next.set(event.timestamp, badges);
            return next;
          });
        } catch (err) {
          console.warn('Failed to analyze event:', event.timestamp, err);
        }

        setAnalysisProgress({ current: i + 1, total: events.length });
        
        // Small delay to prevent UI blocking
        await new Promise(resolve => setTimeout(resolve, 50));
      }

      setAnalysisProgress(null);
    };

    analyzeAllInBackground();
  }, [fileSystem.events, telemetry]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;

      switch (e.code) {
        case 'Space':
        case 'KeyK':
          e.preventDefault();
          handlePlayPause();
          break;
        case 'ArrowLeft':
        case 'KeyJ':
          e.preventDefault();
          handleSeek(Math.max(0, currentTime - 5));
          break;
        case 'ArrowRight':
        case 'KeyL':
          e.preventDefault();
          handleSeek(Math.min(duration, currentTime + 5));
          break;
        case 'BracketLeft':
          e.preventDefault();
          setLeftSidebarCollapsed(!leftSidebarCollapsed);
          break;
        case 'BracketRight':
          e.preventDefault();
          setRightSidebarCollapsed(!rightSidebarCollapsed);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentTime, duration, leftSidebarCollapsed, rightSidebarCollapsed, setLeftSidebarCollapsed, setRightSidebarCollapsed]);

  const handleOpenFolder = async () => {
    await fileSystem.openDirectory();
  };

  const handleSelectEvent = async (event: TeslaCamEvent, initialTime?: number) => {
    setSelectedEvent(event);
    setSelectedTimestamp(event.timestamp);
    setCurrentTime(initialTime ?? 0);
    
    // Load telemetry from front camera
    if (event.files.front) {
      await telemetry.loadTelemetry(event.files.front);
    }
    
    // Auto-play after a short delay to let videos load
    setTimeout(() => {
      const activeRef = contentMode ? contentModeRef : videoGridRef;
      if (initialTime && initialTime > 0) {
        activeRef.current?.seek(initialTime);
      }
      activeRef.current?.play();
      setIsPlaying(true);
    }, 500);
  };

  const handlePlayPause = () => {
    const activeRef = contentMode ? contentModeRef : videoGridRef;
    if (isPlaying) {
      activeRef.current?.pause();
      setIsPlaying(false);
    } else {
      activeRef.current?.play();
      setIsPlaying(true);
    }
  };

  const handleSeek = (time: number) => {
    const activeRef = contentMode ? contentModeRef : videoGridRef;
    activeRef.current?.seek(time);
    setCurrentTime(time);
    setUrlTime(Math.round(time));
  };

  const handleTimeUpdate = useCallback((time: number) => {
    setCurrentTime(time);
    telemetry.updateTime(time);
    // nuqs throttles this automatically via throttleMs option
    setUrlTime(Math.round(time));
  }, [telemetry, setUrlTime]);

  const handleDurationChange = useCallback((dur: number) => {
    setDuration(dur);
  }, []);

  // Export handlers
  const handleExportPNG = () => {
    if (!canvasRef.current || !videoGridRef.current) return;
    
    const canvas = canvasRef.current;
    canvas.width = 1920;
    canvas.height = 1080;
    
    videoGridRef.current.drawToCanvas(canvas, telemetry.currentMetadata);
    
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `teslacam-snapshot-${Date.now()}.png`;
    a.click();
  };

  const handleExportVideo = async (format: 'webm' | 'mp4') => {
    alert(`Video export (${format}) coming soon!`);
  };

  const currentPosition = telemetry.currentMetadata ? {
    lat: telemetry.currentMetadata.latitudeDeg || 0,
    lng: telemetry.currentMetadata.longitudeDeg || 0,
    heading: telemetry.currentMetadata.headingDeg || 0,
  } : null;

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        {/* Header */}
        <header className="border-b px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src="/TeslaNavFavicon.png" alt="TeslaNav" className="h-7 w-7" />
            <h1 className="text-lg font-semibold">TeslaNav Viewer</h1>
            {analysisProgress && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: `${(analysisProgress.current / analysisProgress.total) * 100}%` }}
                  />
                </div>
                <span>Analyzing {analysisProgress.current}/{analysisProgress.total}</span>
              </div>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            <Button variant="default" onClick={handleOpenFolder}>
              <IconFolderOpen className="h-4 w-4 mr-2" />
              {fileSystem.folderName || 'Open Folder'}
            </Button>
            
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={privacyEnabled ? 'default' : 'outline'}
                  size="icon"
                  onClick={() => setPrivacyEnabled(!privacyEnabled)}
                >
                  {privacyEnabled ? <IconEye className="h-4 w-4" /> : <IconEyeOff className="h-4 w-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-medium">Privacy Mode: {privacyEnabled ? 'ON' : 'OFF'}</p>
                <p className="text-xs text-muted-foreground">Masks the rear camera license plate area</p>
              </TooltipContent>
            </Tooltip>
            
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={nightSightEnabled ? 'default' : 'outline'}
                  size="icon"
                  onClick={() => setNightSightEnabled(!nightSightEnabled)}
                >
                  {nightSightEnabled ? <IconSun className="h-4 w-4" /> : <IconMoon className="h-4 w-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-medium">Night Sight: {nightSightEnabled ? 'ON' : 'OFF'}</p>
                <p className="text-xs text-muted-foreground">Enhances brightness for dark sentry clips</p>
              </TooltipContent>
            </Tooltip>
            
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={contentMode ? 'default' : 'outline'}
                  size="icon"
                  onClick={() => setContentMode(!contentMode)}
                >
                  {contentMode ? <IconVideo className="h-4 w-4" /> : <IconLayoutGrid className="h-4 w-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-medium">{contentMode ? 'Content Mode' : 'Grid Mode'}</p>
                <p className="text-xs text-muted-foreground">
                  {contentMode ? 'Single camera with map overlay' : '6-camera grid view'}
                </p>
              </TooltipContent>
            </Tooltip>
            
            <Tooltip>
              <TooltipTrigger asChild>
                <Select 
                  value={layout} 
                  onValueChange={(v) => setLayout(v as LayoutMode)}
                  disabled={contentMode}
                >
                  <SelectTrigger className={cn(
                    "w-32 transition-opacity",
                    contentMode && "opacity-50 cursor-not-allowed"
                  )}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">Default</SelectItem>
                    <SelectItem value="mirrored">Mirrored</SelectItem>
                    <SelectItem value="front-focus">Front Focus</SelectItem>
                  </SelectContent>
                </Select>
              </TooltipTrigger>
              <TooltipContent>
                <p className="font-medium">Camera Layout</p>
                <p className="text-xs text-muted-foreground">
                  {contentMode ? 'Not available in Content Mode' : 'Change how cameras are arranged'}
                </p>
              </TooltipContent>
            </Tooltip>
            
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" asChild>
                  <a href="https://github.com/R44VC0RP/teslanav-viewer" target="_blank" rel="noopener noreferrer">
                    <IconBrandGithub className="h-4 w-4" />
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent>View on GitHub</TooltipContent>
            </Tooltip>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex h-[calc(100vh-57px)]">
          {/* Left Sidebar - Event Calendar */}
          <aside 
            className={cn(
              "border-r flex flex-col transition-all duration-300 ease-in-out overflow-hidden",
              leftSidebarCollapsed ? "w-12" : "w-72"
            )}
          >
            <div className="p-2 border-b flex justify-end">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setLeftSidebarCollapsed(!leftSidebarCollapsed)}
                  >
                    {leftSidebarCollapsed ? (
                      <IconLayoutSidebarLeftExpand className="h-4 w-4" />
                    ) : (
                      <IconLayoutSidebarLeftCollapse className="h-4 w-4" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  <p>{leftSidebarCollapsed ? 'Expand' : 'Collapse'} sidebar</p>
                  <p className="text-xs text-muted-foreground">Press [ to toggle</p>
                </TooltipContent>
              </Tooltip>
            </div>
            {!leftSidebarCollapsed && (
              <div className="flex-1 p-4 overflow-hidden">
                <EventCalendar
                  events={fileSystem.events}
                  selectedEvent={selectedEvent}
                  onSelectEvent={handleSelectEvent}
                  classifications={classifications}
                />
              </div>
            )}
          </aside>

          {/* Main Video Area */}
          <main className={cn(
            "flex-1 flex flex-col overflow-hidden relative",
            !contentMode && "p-4 gap-4"
          )}>
            {fileSystem.events.length === 0 ? (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center space-y-4">
                  <IconCar className="h-16 w-16 mx-auto text-muted-foreground" />
                  <h2 className="text-xl font-semibold">Welcome to Ultimate TeslaCam Viewer</h2>
                  <p className="text-muted-foreground max-w-md">
                    Open your TeslaCam folder to view synchronized 6-camera playback 
                    with real-time telemetry visualization.
                  </p>
                  <Button size="lg" onClick={handleOpenFolder}>
                    <IconFolderOpen className="h-5 w-5 mr-2" />
                    Open TeslaCam Folder
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Works best in Chrome or Edge browsers
                  </p>
                </div>
              </div>
            ) : contentMode ? (
              <div className="flex-1 flex flex-col items-center justify-center gap-4 p-4">
                <ContentMode
                  ref={contentModeRef}
                  event={selectedEvent}
                  metadata={telemetry.currentMetadata}
                  path={telemetry.path}
                  nightSightEnabled={nightSightEnabled}
                  playbackRate={playbackRate}
                  onTimeUpdate={handleTimeUpdate}
                  onDurationChange={handleDurationChange}
                />
                
                <PlaybackControls
                  isPlaying={isPlaying}
                  currentTime={currentTime}
                  duration={duration}
                  playbackRate={playbackRate}
                  onPlayPause={handlePlayPause}
                  onSeek={handleSeek}
                  onPlaybackRateChange={setPlaybackRate}
                />
              </div>
            ) : (
              <>
                <VideoGrid
                  ref={videoGridRef}
                  event={selectedEvent}
                  layout={layout}
                  privacyEnabled={privacyEnabled}
                  nightSightEnabled={nightSightEnabled}
                  playbackRate={playbackRate}
                  onTimeUpdate={handleTimeUpdate}
                  onDurationChange={handleDurationChange}
                />
                
                <PlaybackControls
                  isPlaying={isPlaying}
                  currentTime={currentTime}
                  duration={duration}
                  playbackRate={playbackRate}
                  onPlayPause={handlePlayPause}
                  onSeek={handleSeek}
                  onPlaybackRateChange={setPlaybackRate}
                />
              </>
            )}
          </main>

          {/* Right Sidebar - Telemetry */}
          <aside 
            className={cn(
              "border-l flex flex-col transition-all duration-300 ease-in-out overflow-hidden",
              rightSidebarCollapsed ? "w-12" : "w-72"
            )}
          >
            <div className="p-2 border-b flex justify-start">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setRightSidebarCollapsed(!rightSidebarCollapsed)}
                  >
                    {rightSidebarCollapsed ? (
                      <IconLayoutSidebarRightExpand className="h-4 w-4" />
                    ) : (
                      <IconLayoutSidebarRightCollapse className="h-4 w-4" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left">
                  <p>{rightSidebarCollapsed ? 'Expand' : 'Collapse'} sidebar</p>
                  <p className="text-xs text-muted-foreground">Press ] to toggle</p>
                </TooltipContent>
              </Tooltip>
            </div>
            {!rightSidebarCollapsed && (
              <div className="flex-1 p-4 space-y-4 overflow-y-auto">
                <TelemetryHUD metadata={telemetry.currentMetadata} />
                <MiniMap path={telemetry.path} currentPosition={currentPosition} />
                <ExportPanel
                  canExport={!!selectedEvent}
                  contentMode={contentMode}
                  onExportPNG={handleExportPNG}
                  onExportGPX={telemetry.downloadGPX}
                  onExportCSV={telemetry.downloadCSV}
                  onExportVideo={handleExportVideo}
                  onExportContentVideo={contentMode ? async (options, onProgress) => {
                    await contentModeRef.current?.exportVideo(options, onProgress);
                  } : undefined}
                />
              </div>
            )}
          </aside>
        </div>

        {/* Hidden canvas for exports */}
        <canvas ref={canvasRef} className="hidden" />
      </div>
    </TooltipProvider>
  );
}
