'use client';

import { cn } from '@/lib/utils';
import type { SeiMetadata } from '@/types/telemetry';

interface FloatingHUDProps {
  metadata: SeiMetadata | null;
  useMph?: boolean;
  className?: string;
}

const GEAR_MAP: Record<number, string> = {
  0: 'P',
  1: 'D',
  2: 'R',
  3: 'N',
};

export function FloatingHUD({ metadata, useMph = true, className }: FloatingHUDProps) {
  if (!metadata) return null;

  const speedMps = metadata.vehicleSpeedMps || 0;
  const speed = useMph ? Math.round(speedMps * 2.23694) : Math.round(speedMps * 3.6);
  const unit = useMph ? 'mph' : 'km/h';
  
  const gear = GEAR_MAP[metadata.gearState ?? 0] || '—';
  const steerDeg = metadata.steeringWheelAngle || 0;
  const leftBlinker = metadata.blinkerOnLeft || false;
  const rightBlinker = metadata.blinkerOnRight || false;
  const brakeApplied = metadata.brakeApplied || false;
  
  let throttlePct = metadata.acceleratorPedalPosition || 0;
  if (throttlePct <= 1.2) throttlePct *= 100;
  throttlePct = Math.max(0, Math.min(100, throttlePct));
  
  const autopilotState = metadata.autopilotState;
  const isAutopilot = autopilotState && autopilotState > 0;

  return (
    <div className={cn('pointer-events-none select-none', className)}>
      <div className="flex justify-center p-3">
        <div className="hud-card px-3 py-2 rounded-2xl backdrop-blur-md bg-black/40 border border-white/15 shadow-lg">
          {/* Main Grid */}
          <div 
            className="grid items-center gap-x-2"
            style={{
              gridTemplateColumns: 'auto 1fr 32px 4ch 32px 1fr auto',
              gridTemplateRows: '1fr 1fr',
              gridTemplateAreas: `
                "gear  . left speed right . wheel"
                "brake . .    .     .     . throttle"
              `,
            }}
          >
            {/* Gear */}
            <div 
              className="text-xs font-extrabold px-3 py-1.5 rounded-full border border-white/15 text-white/95"
              style={{ gridArea: 'gear' }}
            >
              {gear}
            </div>

            {/* Brake Pedal */}
            <div 
              className="justify-self-center"
              style={{ gridArea: 'brake' }}
            >
              <PedalIndicator type="brake" value={brakeApplied ? 100 : 0} />
            </div>

            {/* Left Blinker */}
            <div 
              className="translate-y-4"
              style={{ gridArea: 'left' }}
            >
              <BlinkerIndicator direction="left" active={leftBlinker} />
            </div>

            {/* Speed */}
            <div 
              className="flex flex-col items-center leading-none translate-y-4"
              style={{ gridArea: 'speed' }}
            >
              <span className="text-3xl font-extrabold tabular-nums text-white/95">
                {speed}
              </span>
              <span className="text-xs text-white/80 mt-1">{unit}</span>
            </div>

            {/* Right Blinker */}
            <div 
              className="translate-y-4"
              style={{ gridArea: 'right' }}
            >
              <BlinkerIndicator direction="right" active={rightBlinker} />
            </div>

            {/* Steering Wheel */}
            <div 
              className="w-8 h-8 rounded-full grid place-items-center border border-white/20"
              style={{ gridArea: 'wheel' }}
            >
              <SteeringWheelIcon angle={steerDeg} />
            </div>

            {/* Throttle Pedal */}
            <div 
              className="justify-self-center"
              style={{ gridArea: 'throttle' }}
            >
              <PedalIndicator type="throttle" value={throttlePct} />
            </div>
          </div>

          {/* Autopilot Status */}
          <div 
            className={cn(
              'text-center text-sm font-semibold tracking-wide text-blue-400 mt-1.5',
              'transition-all duration-250',
              isAutopilot 
                ? 'opacity-100 max-h-6 translate-y-0' 
                : 'opacity-0 max-h-0 -translate-y-1'
            )}
          >
            Self-Driving
          </div>
        </div>
      </div>
    </div>
  );
}

// Sub-components

function BlinkerIndicator({ direction, active }: { direction: 'left' | 'right'; active: boolean }) {
  return (
    <div 
      className={cn(
        'w-8 h-6 grid place-items-center rounded-lg border text-sm',
        'transition-all',
        active 
          ? 'opacity-100 bg-green-400/20 border-green-400/45 animate-blink' 
          : 'opacity-40 border-white/15'
      )}
    >
      {direction === 'left' ? '◀' : '▶'}
    </div>
  );
}

function PedalIndicator({ type, value }: { type: 'brake' | 'throttle'; value: number }) {
  const isBrake = type === 'brake';
  const fillColor = isBrake ? 'bg-red-500/75' : 'bg-green-400/70';
  
  return (
    <div className="w-8 h-8 rounded-full relative border-2 border-white/25 overflow-hidden">
      {/* Background */}
      <div className="absolute inset-1 rounded-full bg-black/40" />
      
      {/* Fill */}
      <div className="absolute inset-1 overflow-hidden rounded-full">
        <div 
          className={cn('absolute bottom-0 left-0 right-0 transition-all', fillColor)}
          style={{ height: `${value}%` }}
        />
      </div>
      
      {/* Icon */}
      <svg 
        viewBox="0 0 24 24" 
        className="absolute inset-0 w-full h-full p-1.5 stroke-gray-400/90 fill-none z-10"
      >
        {isBrake ? (
          <>
            <path
              d="M6 7 L18 7 L20 16 Q12 19 4 16 Z"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <line x1="8" y1="9" x2="8" y2="14" strokeWidth="1.5" />
            <line x1="10" y1="9" x2="10" y2="14" strokeWidth="1.5" />
            <line x1="12" y1="9" x2="12" y2="14" strokeWidth="1.5" />
            <line x1="14" y1="9" x2="14" y2="14" strokeWidth="1.5" />
            <line x1="16" y1="9" x2="16" y2="14" strokeWidth="1.5" />
          </>
        ) : (
          <>
            <path
              d="M9 4 L15 4 L16 18 Q12 20 8 18 Z"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <rect x="9" y="2" width="6" height="2" rx="1" strokeWidth="2" />
          </>
        )}
      </svg>
    </div>
  );
}

function SteeringWheelIcon({ angle }: { angle: number }) {
  return (
    <svg 
      viewBox="0 0 24 24" 
      className="w-6 h-6 fill-none transition-transform duration-50"
      style={{ transform: `rotate(${angle}deg)` }}
    >
      <circle cx="12" cy="12" r="8" stroke="white" strokeWidth="1.4" />
      <path d="M6.8 9.8 H17.2" stroke="white" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 9.8 V16.8" stroke="white" strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="12" r="1.8" stroke="white" strokeWidth="1.4" />
    </svg>
  );
}
