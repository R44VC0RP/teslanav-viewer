'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { SeiMetadata, AutopilotState } from '@/types/telemetry';

interface TelemetryHUDProps {
  metadata: SeiMetadata | null;
}

const GEAR_LABELS = ['P', 'D', 'R', 'N'];
const AUTOPILOT_LABELS = ['MANUAL', 'FSD BETA', 'AUTOSTEER', 'TACC'];

export function TelemetryHUD({ metadata }: TelemetryHUDProps) {
  if (!metadata) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Telemetry</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No data available</p>
        </CardContent>
      </Card>
    );
  }

  const speedMph = Math.round((metadata.vehicleSpeedMps || 0) * 2.23694);
  const gear = GEAR_LABELS[metadata.gearState || 0] || '?';
  const apState = metadata.autopilotState || 0;
  const apLabel = AUTOPILOT_LABELS[apState] || 'MANUAL';
  const throttle = metadata.acceleratorPedalPosition || 0;
  const steeringAngle = metadata.steeringWheelAngle || 0;
  const accelX = metadata.linearAccelerationMps2X || 0;
  const accelY = metadata.linearAccelerationMps2Y || 0;
  const totalG = Math.sqrt(accelX * accelX + accelY * accelY) / 9.8;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center justify-between">
          Telemetry
          <Badge 
            variant={apState > 0 ? 'default' : 'secondary'}
            className={cn(
              apState === 1 && 'bg-yellow-500',
              apState >= 2 && 'bg-cyan-500'
            )}
          >
            {apLabel}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Speed & Gear */}
        <div className="flex items-center justify-between">
          <div className="text-center">
            <div className="text-4xl font-bold tabular-nums">{speedMph}</div>
            <div className="text-xs text-muted-foreground">MPH</div>
          </div>
          <div className="flex gap-1">
            {GEAR_LABELS.map((g, i) => (
              <span
                key={g}
                className={cn(
                  'w-8 h-8 flex items-center justify-center rounded text-sm font-mono',
                  metadata.gearState === i 
                    ? 'bg-primary text-primary-foreground' 
                    : 'bg-muted text-muted-foreground'
                )}
              >
                {g}
              </span>
            ))}
          </div>
        </div>

        {/* Turn Signals */}
        <div className="flex justify-center gap-4">
          <div 
            className={cn(
              'text-2xl transition-colors',
              metadata.blinkerOnLeft ? 'text-green-500' : 'text-muted-foreground/30'
            )}
          >
            ◀
          </div>
          <div 
            className={cn(
              'text-2xl transition-colors',
              metadata.blinkerOnRight ? 'text-green-500' : 'text-muted-foreground/30'
            )}
          >
            ▶
          </div>
        </div>

        {/* Throttle & Brake */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-xs text-muted-foreground mb-1">Throttle</div>
            <Progress value={throttle} className="h-2" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Brake</div>
            <Progress 
              value={metadata.brakeApplied ? 100 : 0} 
              className={cn('h-2', metadata.brakeApplied && '[&>div]:bg-red-500')}
            />
          </div>
        </div>

        {/* Steering */}
        <div>
          <div className="text-xs text-muted-foreground mb-1">Steering ({steeringAngle.toFixed(1)}°)</div>
          <div className="relative h-2 bg-muted rounded-full overflow-hidden">
            <div 
              className="absolute top-0 h-full bg-primary transition-all"
              style={{
                left: steeringAngle < 0 ? `${50 + (steeringAngle / 90) * 50}%` : '50%',
                width: `${Math.abs(steeringAngle / 90) * 50}%`,
              }}
            />
          </div>
        </div>

        {/* G-Force */}
        <div>
          <div className="text-xs text-muted-foreground mb-1 flex justify-between">
            <span>G-Force</span>
            <span className={cn(totalG > 0.3 ? 'text-red-500' : '')}>
              {totalG.toFixed(2)} G
            </span>
          </div>
          <div className="relative w-24 h-24 mx-auto">
            <svg viewBox="0 0 100 100" className="w-full h-full">
              {/* Grid */}
              <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" strokeOpacity="0.2" />
              <circle cx="50" cy="50" r="32" fill="none" stroke="currentColor" strokeOpacity="0.1" />
              <circle cx="50" cy="50" r="16" fill="none" stroke="currentColor" strokeOpacity="0.1" />
              <line x1="2" y1="50" x2="98" y2="50" stroke="currentColor" strokeOpacity="0.1" />
              <line x1="50" y1="2" x2="50" y2="98" stroke="currentColor" strokeOpacity="0.1" />
              
              {/* G-Force Dot */}
              <circle 
                cx={50 + (-accelY * 6)} 
                cy={50 + (accelX * 6)} 
                r="6" 
                fill="#ffd700"
              />
            </svg>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
