'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { 
  IconPhoto, 
  IconVideo, 
  IconFileText, 
  IconMapPin,
  IconLoader2 
} from '@tabler/icons-react';

interface ExportPanelProps {
  canExport: boolean;
  onExportPNG: () => void;
  onExportGPX: () => void;
  onExportCSV: () => void;
  onExportVideo: (format: 'webm' | 'mp4') => Promise<void>;
}

export function ExportPanel({
  canExport,
  onExportPNG,
  onExportGPX,
  onExportCSV,
  onExportVideo,
}: ExportPanelProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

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

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Export</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {isExporting && (
          <div className="space-y-2">
            <Progress value={exportProgress} />
            <p className="text-xs text-muted-foreground text-center">
              Exporting... {exportProgress}%
            </p>
          </div>
        )}
        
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
