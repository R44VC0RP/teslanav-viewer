/**
 * Telemetry Parser
 * Handles protobuf decoding of Tesla dashcam SEI metadata
 */

import protobuf from 'protobufjs';
import { DashcamMP4 } from './dashcam-mp4';
import type { SeiMetadata, VideoFrame, EventBadge, GearState, AutopilotState } from '@/types/telemetry';

// Protobuf schema for SEI metadata
const PROTO_SCHEMA = `
syntax = "proto3";

message SeiMetadata {
  uint32 version = 1;
  uint32 gear_state = 2;
  uint64 frame_seq_no = 3;
  float vehicle_speed_mps = 4;
  float accelerator_pedal_position = 5;
  float steering_wheel_angle = 6;
  bool blinker_on_left = 7;
  bool blinker_on_right = 8;
  bool brake_applied = 9;
  uint32 autopilot_state = 10;
  double latitude_deg = 11;
  double longitude_deg = 12;
  double heading_deg = 13;
  double linear_acceleration_mps2_x = 14;
  double linear_acceleration_mps2_y = 15;
  double linear_acceleration_mps2_z = 16;
}
`;

let seiMetadataType: protobuf.Type | null = null;

async function initProtobuf(): Promise<protobuf.Type> {
  if (seiMetadataType) return seiMetadataType;
  
  const root = protobuf.parse(PROTO_SCHEMA).root;
  seiMetadataType = root.lookupType('SeiMetadata');
  return seiMetadataType;
}

export interface ParsedTelemetry {
  frames: VideoFrame[];
  durations: number[];
  path: [number, number][];
}

export async function parseTelemetry(file: File): Promise<ParsedTelemetry> {
  const seiType = await initProtobuf();
  const buffer = await file.arrayBuffer();
  const parser = new DashcamMP4(buffer);
  
  const decoder = (data: Uint8Array): SeiMetadata | null => {
    try {
      const decoded = seiType.decode(data) as unknown as {
        version?: number;
        gearState?: number;
        frameSeqNo?: number;
        vehicleSpeedMps?: number;
        acceleratorPedalPosition?: number;
        steeringWheelAngle?: number;
        blinkerOnLeft?: boolean;
        blinkerOnRight?: boolean;
        brakeApplied?: boolean;
        autopilotState?: number;
        latitudeDeg?: number;
        longitudeDeg?: number;
        headingDeg?: number;
        linearAccelerationMps2X?: number;
        linearAccelerationMps2Y?: number;
        linearAccelerationMps2Z?: number;
      };
      
      return {
        version: decoded.version,
        gearState: decoded.gearState as GearState,
        frameSeqNo: decoded.frameSeqNo,
        vehicleSpeedMps: decoded.vehicleSpeedMps,
        acceleratorPedalPosition: decoded.acceleratorPedalPosition,
        steeringWheelAngle: decoded.steeringWheelAngle,
        blinkerOnLeft: decoded.blinkerOnLeft,
        blinkerOnRight: decoded.blinkerOnRight,
        brakeApplied: decoded.brakeApplied,
        autopilotState: decoded.autopilotState as AutopilotState,
        latitudeDeg: decoded.latitudeDeg,
        longitudeDeg: decoded.longitudeDeg,
        headingDeg: decoded.headingDeg,
        linearAccelerationMps2X: decoded.linearAccelerationMps2X,
        linearAccelerationMps2Y: decoded.linearAccelerationMps2Y,
        linearAccelerationMps2Z: decoded.linearAccelerationMps2Z,
      };
    } catch {
      return null;
    }
  };

  const frames = parser.parseFrames(decoder);
  const config = parser.getConfig();
  
  // Build GPS path
  const path: [number, number][] = [];
  for (const frame of frames) {
    if (frame.sei?.latitudeDeg && frame.sei?.longitudeDeg) {
      if (Math.abs(frame.sei.latitudeDeg) > 0.1) {
        path.push([frame.sei.latitudeDeg, frame.sei.longitudeDeg]);
      }
    }
  }

  return {
    frames,
    durations: config.durations,
    path,
  };
}

export function classifyFrames(frames: VideoFrame[]): EventBadge[] {
  const badges: EventBadge[] = [];
  
  if (!frames || frames.length === 0) return badges;
  
  let maxSpeed = 0;
  let minAccelX = 0;
  let maxAccelX = 0;
  let maxAbsAccelY = 0;
  let hasAutopilot = false;
  let hasReverse = false;
  let allParked = true;
  let totalSpeed = 0;
  let speedCount = 0;
  
  for (const frame of frames) {
    const sei = frame.sei;
    if (!sei) continue;
    
    const speed = sei.vehicleSpeedMps || 0;
    const accelX = sei.linearAccelerationMps2X || 0;
    const accelY = sei.linearAccelerationMps2Y || 0;
    const gear = sei.gearState;
    const ap = sei.autopilotState;
    
    maxSpeed = Math.max(maxSpeed, speed);
    minAccelX = Math.min(minAccelX, accelX);
    maxAccelX = Math.max(maxAccelX, accelX);
    maxAbsAccelY = Math.max(maxAbsAccelY, Math.abs(accelY));
    
    if (ap && ap > 0) hasAutopilot = true;
    if (gear === 2) hasReverse = true;
    if (speed > 0.5 || gear !== 0) allParked = false;
    
    if (speed > 0) {
      totalSpeed += speed;
      speedCount++;
    }
  }
  
  const maxSpeedMph = maxSpeed * 2.23694;
  
  // Classification logic
  if (allParked) {
    badges.push({ icon: '🚨', label: 'Sentry', color: '#ff6b6b' });
  }
  
  if (hasAutopilot) {
    badges.push({ icon: '🤖', label: 'Autopilot', color: '#4ecdc4' });
  }
  
  if (minAccelX < -3.5) {
    badges.push({ icon: '🛑', label: 'Hard Brake', color: '#ff4757' });
  }
  
  if (maxAbsAccelY > 3.5) {
    badges.push({ icon: '🔄', label: 'Sharp Turn', color: '#ffa502' });
  }
  
  if (maxAccelX > 3.5) {
    badges.push({ icon: '⚡', label: 'Acceleration', color: '#2ed573' });
  }
  
  if (maxSpeedMph > 55) {
    badges.push({ icon: '🛣️', label: 'Highway', color: '#3498db' });
  }
  
  if (hasReverse && !allParked) {
    badges.push({ icon: '🅿️', label: 'Parking', color: '#a55eea' });
  }
  
  return badges;
}

export function getMetadataAtTime(
  frames: VideoFrame[],
  durations: number[],
  currentTimeMs: number
): SeiMetadata | null {
  let time = 0;
  
  for (let i = 0; i < frames.length; i++) {
    const duration = durations[i] || 33.33;
    if (currentTimeMs >= time && currentTimeMs < time + duration) {
      return frames[i].sei;
    }
    time += duration;
  }
  
  return null;
}

export function exportGPX(frames: VideoFrame[], durations: number[]): string {
  let gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="UltimateTeslaCam">
<trk>
  <name>Tesla Drive</name>
  <trkseg>
`;
  
  const startTime = new Date();
  let ms = 0;
  
  frames.forEach((f, i) => {
    if (f.sei?.latitudeDeg && f.sei?.longitudeDeg && Math.abs(f.sei.latitudeDeg) > 0.1) {
      const isoTime = new Date(startTime.getTime() + ms).toISOString();
      gpx += `    <trkpt lat="${f.sei.latitudeDeg}" lon="${f.sei.longitudeDeg}">
      <ele>0</ele>
      <time>${isoTime}</time>
      <speed>${f.sei.vehicleSpeedMps || 0}</speed>
      <course>${f.sei.headingDeg || 0}</course>
    </trkpt>\n`;
    }
    ms += durations[i] || 33.33;
  });
  
  gpx += `  </trkseg>
</trk>
</gpx>`;
  
  return gpx;
}

export function exportCSV(frames: VideoFrame[], durations: number[]): string {
  let csv = 'Time(ms),Latitude,Longitude,Speed(mps),Heading,Gear,AutoPilot,AccelX,AccelY\n';
  
  let ms = 0;
  frames.forEach((f, i) => {
    if (f.sei) {
      csv += `${Math.round(ms)},${f.sei.latitudeDeg || 0},${f.sei.longitudeDeg || 0},${f.sei.vehicleSpeedMps || 0},${f.sei.headingDeg || 0},${f.sei.gearState},${f.sei.autopilotState},${f.sei.linearAccelerationMps2X || 0},${f.sei.linearAccelerationMps2Y || 0}\n`;
    }
    ms += durations[i] || 33.33;
  });
  
  return csv;
}
