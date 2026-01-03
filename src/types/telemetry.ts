// Tesla Dashcam Telemetry Types

export enum GearState {
  PARK = 0,
  DRIVE = 1,
  REVERSE = 2,
  NEUTRAL = 3,
}

export enum AutopilotState {
  NONE = 0,
  SELF_DRIVING = 1,
  AUTOSTEER = 2,
  TACC = 3,
}

export interface SeiMetadata {
  version?: number;
  gearState?: GearState;
  frameSeqNo?: number;
  vehicleSpeedMps?: number;
  acceleratorPedalPosition?: number;
  steeringWheelAngle?: number;
  blinkerOnLeft?: boolean;
  blinkerOnRight?: boolean;
  brakeApplied?: boolean;
  autopilotState?: AutopilotState;
  latitudeDeg?: number;
  longitudeDeg?: number;
  headingDeg?: number;
  linearAccelerationMps2X?: number;
  linearAccelerationMps2Y?: number;
  linearAccelerationMps2Z?: number;
}

export interface VideoFrame {
  index: number;
  keyframe: boolean;
  data: Uint8Array;
  sei: SeiMetadata | null;
  sps: Uint8Array;
  pps: Uint8Array;
}

export interface TeslaCamEvent {
  timestamp: string;
  displayTime: string;
  files: {
    front?: File;
    back?: File;
    left_repeater?: File;
    right_repeater?: File;
    left_pillar?: File;
    right_pillar?: File;
  };
}

export interface EventBadge {
  icon: string;
  label: string;
  color: string;
}

export type CameraPosition = 
  | 'front' 
  | 'back' 
  | 'left_repeater' 
  | 'right_repeater' 
  | 'left_pillar' 
  | 'right_pillar';

export type LayoutMode = 'default' | 'mirrored' | 'front-focus';

export const LAYOUT_PRESETS: Record<LayoutMode, CameraPosition[]> = {
  'default': ['left_pillar', 'front', 'right_pillar', 'left_repeater', 'back', 'right_repeater'],
  'mirrored': ['left_pillar', 'front', 'right_pillar', 'right_repeater', 'back', 'left_repeater'],
  'front-focus': ['left_pillar', 'front', 'right_pillar', 'left_repeater', 'back', 'right_repeater'],
};

export const ALL_BADGE_TYPES: EventBadge[] = [
  { icon: '🚨', label: 'Sentry', color: '#ff6b6b' },
  { icon: '🤖', label: 'Autopilot', color: '#4ecdc4' },
  { icon: '🛑', label: 'Hard Brake', color: '#ff4757' },
  { icon: '🔄', label: 'Sharp Turn', color: '#ffa502' },
  { icon: '⚡', label: 'Acceleration', color: '#2ed573' },
  { icon: '🛣️', label: 'Highway', color: '#3498db' },
  { icon: '🅿️', label: 'Parking', color: '#a55eea' },
];
