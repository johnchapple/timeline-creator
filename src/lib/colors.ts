import type { TrackColor } from '../types/timeline'

export interface PastelColorToken {
  id: TrackColor
  label: string
  fill: string
  accent: string
  ink: string
  lipShadow: string
  softBg: string
}

export const TRACK_COLORS: Record<TrackColor, PastelColorToken> = {
  blue: {
    id: 'blue',
    label: 'Blue',
    fill: '#E8F0FE',
    accent: '#4285F4',
    ink: '#174EA6',
    lipShadow: 'rgba(66, 133, 244, 0.35)',
    softBg: 'rgba(66, 133, 244, 0.08)',
  },
  red: {
    id: 'red',
    label: 'Coral',
    fill: '#FCE8E6',
    accent: '#EA4335',
    ink: '#A50E0E',
    lipShadow: 'rgba(234, 67, 53, 0.35)',
    softBg: 'rgba(234, 67, 53, 0.08)',
  },
  green: {
    id: 'green',
    label: 'Green',
    fill: '#E6F4EA',
    accent: '#34A853',
    ink: '#0D652D',
    lipShadow: 'rgba(52, 168, 83, 0.35)',
    softBg: 'rgba(52, 168, 83, 0.08)',
  },
  yellow: {
    id: 'yellow',
    label: 'Amber',
    fill: '#FEF7E0',
    accent: '#F9AB00',
    ink: '#9A5B00',
    lipShadow: 'rgba(249, 171, 0, 0.35)',
    softBg: 'rgba(249, 171, 0, 0.1)',
  },
}

export const TRACK_COLOR_ORDER: TrackColor[] = ['blue', 'red', 'green', 'yellow']
