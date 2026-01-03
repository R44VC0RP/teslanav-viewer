'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  IconPhoto, 
  IconVideo, 
  IconFileText, 
  IconMapPin,
  IconLoader2,
  IconMovie,
  IconAlertTriangle
} from '@tabler/icons-react';
import { isWebCodecsSupported, type ExportProgress, type ExportOptions } from '@/lib/video-exporter';

interface ExportPanelProps {
  canExport: boolean;
  contentMode?: boolean;
  onExportPNG: () => void;
  onExportGPX: () => void;
  onExportCSV: () => void;
  onExportVideo: (format: 'webm' | 'mp4') => Promise<void>;
  onExportContentVideo?: (options: ExportOptions, onProgress: (progress: ExportProgress) => void) => Promise<void>;
}

export function ExportPanel({
  canExport,
  contentMode,
  onExportPNG,
  onExportGPX,
  onExportCSV,
  onExportVideo,
  onExportContentVideo,
}: ExportPanelProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportMessage, setExportMessage] = useState('');
  const [exportFps, setExportFps] = useState<'30' | '60'>('30');
  const [exportQuality, setExportQuality] = useState<'high' | 'medium' | 'low'>('high');
  const [webCodecsSupported, setWebCodecsSupported] = useState(true);

  useEffect(() => {
    // Check WebCodecs support on mount (client-side only)
    setWebCodecsSupported(isWebCodecsSupported());
  }, []);

  const handleVideoExport = async (format: 'webm' | 'mp4') => {
    setIsExporting(true);
    setExportProgress(0);
    
    try {
      await onExportVideo(format);
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  };

  const handleContentVideoExport = async () => {
    if (!onExportContentVideo) return;
    
    setIsExporting(true);
    setExportProgress(0);
    setExportMessage('Starting export...');
    
    try {
      await onExportContentVideo(
        {
          fps: parseInt(exportFps) as 30 | 60,
          quality: exportQuality,
          resolution: { width: 1080, height: 1080 }, // 1:1 aspect ratio
        },
        (progress) => {
          setExportProgress(progress.progress);
          setExportMessage(progress.message);
        }
      );
    } catch (error) {
      console.error('Export failed:', error);
      setExportMessage('Export failed. See console for details.');
    } finally {
      setIsExporting(false);
      setExportProgress(0);
      setExportMessage('');
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Export</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isExporting && (
          <div className="space-y-2">
            <Progress value={exportProgress} />
            <p className="text-xs text-muted-foreground text-center">
              {exportMessage || `Exporting... ${exportProgress}%`}
            </p>
          </div>
        )}
        
        {/* Content Mode Video Export */}
        {contentMode && onExportContentVideo && (
          <div className="space-y-2 pb-2 border-b">
            <p className="text-xs font-medium text-muted-foreground">Video Export</p>
            
            {!webCodecsSupported && (
              <div className="flex items-start gap-2 p-2 rounded bg-yellow-500/10 border border-yellow-500/20">
                <IconAlertTriangle className="h-4 w-4 text-yellow-500 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-yellow-500">
                  MP4 export requires Chrome or Edge browser with WebCodecs support.
                </p>
              </div>
            )}
            
            <div className="grid grid-cols-2 gap-2">
              <Select value={exportFps} onValueChange={(v) => setExportFps(v as '30' | '60')} disabled={!webCodecsSupported}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="FPS" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30">30 FPS</SelectItem>
                  <SelectItem value="60">60 FPS</SelectItem>
                </SelectContent>
              </Select>
              
              <Select value={exportQuality} onValueChange={(v) => setExportQuality(v as 'high' | 'medium' | 'low')} disabled={!webCodecsSupported}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Quality" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="low">Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <Button
              variant="default"
              size="sm"
              disabled={!canExport || isExporting || !webCodecsSupported}
              onClick={handleContentVideoExport}
              className="w-full"
            >
              {isExporting ? (
                <IconLoader2 className="h-3 w-3 mr-2 animate-spin" />
              ) : (
                <IconMovie className="h-3 w-3 mr-2" />
              )}
              Export MP4
            </Button>
          </div>
        )}
        
        {/* Standard Exports */}
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!canExport || isExporting}
            onClick={onExportPNG}
            className="w-full"
          >
            <IconPhoto className="h-3 w-3 mr-2" />
            PNG
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            disabled={!canExport || isExporting}
            onClick={() => handleVideoExport('webm')}
            className="w-full"
          >
            {isExporting ? (
              <IconLoader2 className="h-3 w-3 mr-2 animate-spin" />
            ) : (
              <IconVideo className="h-3 w-3 mr-2" />
            )}
            WebM
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            disabled={!canExport || isExporting}
            onClick={onExportGPX}
            className="w-full"
          >
            <IconMapPin className="h-3 w-3 mr-2" />
            GPX
          </Button>
          
          <Button
            variant="outline"
            size="sm"
            disabled={!canExport || isExporting}
            onClick={onExportCSV}
            className="w-full"
          >
            <IconFileText className="h-3 w-3 mr-2" />
            CSV
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
