/**
 * Canvas-based HUD renderer for video export
 * Renders the FloatingHUD elements directly to canvas for fast video encoding
 */

import type { SeiMetadata } from '@/types/telemetry';

const GEAR_MAP: Record<number, string> = {
  0: 'P',
  1: 'D',
  2: 'R',
  3: 'N',
};

interface HUDRenderOptions {
  useMph?: boolean;
  scale?: number;
}

/**
 * Render the HUD to a canvas context
 * This mirrors the visual appearance of FloatingHUD.tsx but draws directly to canvas
 */
export function renderHUDToCanvas(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  metadata: SeiMetadata | null,
  canvasWidth: number,
  canvasHeight: number,
  options: HUDRenderOptions = {}
): void {
  if (!metadata) return;

  const { useMph = true, scale = 1 } = options;

  // Extract telemetry data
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

  // HUD dimensions (scaled)
  const hudWidth = 280 * scale;
  const hudHeight = (isAutopilot ? 90 : 75) * scale;
  const hudX = (canvasWidth - hudWidth) / 2;
  const hudY = canvasHeight / 2 - hudHeight - 10 * scale; // Position at middle of canvas

  ctx.save();

  // Draw HUD background card
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  
  roundedRect(ctx, hudX, hudY, hudWidth, hudHeight, 16 * scale);
  ctx.fill();
  ctx.stroke();

  // Layout constants
  const padding = 12 * scale;
  const centerX = hudX + hudWidth / 2;
  const row1Y = hudY + 28 * scale;
  const row2Y = hudY + 58 * scale;

  // === Row 1: Gear | Left Blinker | Speed | Right Blinker | Steering Wheel ===

  // Gear indicator (left side)
  const gearX = hudX + padding + 20 * scale;
  drawGearIndicator(ctx, gearX, row1Y, gear, scale);

  // Left blinker
  const blinkerSize = 28 * scale;
  const leftBlinkerX = centerX - 60 * scale;
  drawBlinker(ctx, leftBlinkerX, row1Y, 'left', leftBlinker, blinkerSize);

  // Speed (center)
  drawSpeed(ctx, centerX, row1Y, speed, unit, scale);

  // Right blinker
  const rightBlinkerX = centerX + 60 * scale;
  drawBlinker(ctx, rightBlinkerX, row1Y, 'right', rightBlinker, blinkerSize);

  // Steering wheel (right side)
  const wheelX = hudX + hudWidth - padding - 20 * scale;
  drawSteeringWheel(ctx, wheelX, row1Y, steerDeg, scale);

  // === Row 2: Brake Pedal | (spacer) | Throttle Pedal ===
  const pedalRadius = 14 * scale;
  
  // Brake pedal (under gear)
  drawPedalIndicator(ctx, gearX, row2Y, 'brake', brakeApplied ? 100 : 0, pedalRadius);

  // Throttle pedal (under steering wheel)
  drawPedalIndicator(ctx, wheelX, row2Y, 'throttle', throttlePct, pedalRadius);

  // Autopilot indicator (if active)
  if (isAutopilot) {
    ctx.fillStyle = 'rgba(96, 165, 250, 1)'; // blue-400
    ctx.font = `600 ${12 * scale}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Self-Driving', centerX, hudY + hudHeight - 12 * scale);
  }

  ctx.restore();
}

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

function drawGearIndicator(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  gear: string,
  scale: number
): void {
  const width = 32 * scale;
  const height = 24 * scale;
  
  // Background pill
  ctx.fillStyle = 'transparent';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  
  roundedRect(ctx, x - width / 2, y - height / 2, width, height, height / 2);
  ctx.stroke();

  // Gear text
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.font = `800 ${12 * scale}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(gear, x, y);
}

function drawBlinker(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  direction: 'left' | 'right',
  active: boolean,
  size: number
): void {
  const width = size;
  const height = size * 0.75;
  
  // Background
  if (active) {
    ctx.fillStyle = 'rgba(74, 222, 128, 0.2)'; // green-400/20
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)'; // green-400/45
  } else {
    ctx.fillStyle = 'transparent';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  }
  ctx.lineWidth = 1;
  
  roundedRect(ctx, x - width / 2, y - height / 2, width, height, 6);
  ctx.fill();
  ctx.stroke();

  // Arrow
  ctx.fillStyle = active ? 'rgba(74, 222, 128, 0.9)' : 'rgba(255, 255, 255, 0.4)';
  ctx.font = `${12 * (size / 28)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(direction === 'left' ? '◀' : '▶', x, y);
}

function drawSpeed(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  speed: number,
  unit: string,
  scale: number
): void {
  // Speed number
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.font = `800 ${28 * scale}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(speed), x, y - 4 * scale);

  // Unit
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.font = `400 ${10 * scale}px system-ui, sans-serif`;
  ctx.fillText(unit, x, y + 16 * scale);
}

function drawSteeringWheel(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number
): void {
  const radius = 14 * scale;
  
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angle * Math.PI) / 180);

  // Outer circle
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Inner hub
  ctx.beginPath();
  ctx.arc(0, 0, 3 * scale, 0, Math.PI * 2);
  ctx.stroke();

  // Horizontal crossbar
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.moveTo(-radius * 0.65, -radius * 0.25);
  ctx.lineTo(radius * 0.65, -radius * 0.25);
  ctx.stroke();

  // Vertical spoke
  ctx.beginPath();
  ctx.moveTo(0, -radius * 0.25);
  ctx.lineTo(0, radius * 0.6);
  ctx.stroke();

  ctx.restore();
}

function drawPedalIndicator(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  type: 'brake' | 'throttle',
  value: number,
  radius: number
): void {
  const isBrake = type === 'brake';
  
  // Outer circle border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Background fill
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.arc(x, y, radius - 2, 0, Math.PI * 2);
  ctx.fill();

  // Value fill (from bottom)
  if (value > 0) {
    const fillColor = isBrake ? 'rgba(239, 68, 68, 0.75)' : 'rgba(74, 222, 128, 0.7)';
    const fillHeight = (radius - 2) * 2 * (value / 100);
    
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius - 2, 0, Math.PI * 2);
    ctx.clip();
    
    ctx.fillStyle = fillColor;
    ctx.fillRect(x - radius, y + radius - 2 - fillHeight, radius * 2, fillHeight);
    ctx.restore();
  }

  // Draw pedal icon
  ctx.strokeStyle = 'rgba(156, 163, 175, 0.9)'; // gray-400
  ctx.lineWidth = 1.5;
  
  const iconScale = radius / 14;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(iconScale, iconScale);

  if (isBrake) {
    // Brake pedal icon
    ctx.beginPath();
    ctx.moveTo(-6, -5);
    ctx.lineTo(6, -5);
    ctx.lineTo(8, 4);
    ctx.quadraticCurveTo(0, 7, -8, 4);
    ctx.closePath();
    ctx.stroke();
    
    // Grooves
    for (let i = -4; i <= 4; i += 2) {
      ctx.beginPath();
      ctx.moveTo(i, -3);
      ctx.lineTo(i, 2);
      ctx.stroke();
    }
  } else {
    // Throttle pedal icon
    ctx.beginPath();
    ctx.moveTo(-3, -6);
    ctx.lineTo(3, -6);
    ctx.lineTo(4, 6);
    ctx.quadraticCurveTo(0, 8, -4, 6);
    ctx.closePath();
    ctx.stroke();
    
    // Top bar
    ctx.strokeRect(-3, -8, 6, 2);
  }

  ctx.restore();
}
