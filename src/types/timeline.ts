export type ScaleType = 'calendar' | 'historical' | 'geological' | 'custom'

export type TrackColor = 'blue' | 'red' | 'green' | 'yellow'

export interface TimelineScale {
  type: ScaleType
  unitLabel: string
  unitPosition: 'prefix' | 'suffix'
}

export interface TimelineTrack {
  id: string
  name: string
  color: TrackColor
  visible: boolean
}

export type TimelineValue = number | string

export interface TimelineItem {
  id: string
  trackId: string
  type: 'span' | 'point'
  title: string
  start: TimelineValue
  end?: TimelineValue
  approxStart?: boolean
  approxEnd?: boolean
  summary?: string
  tags?: string[]
}

export interface TimelineDocument {
  version: 1
  title: string
  scale: TimelineScale
  tracks: TimelineTrack[]
  items: TimelineItem[]
}

export interface SavedTimeline {
  id: string
  updatedAt: number
  doc: TimelineDocument
}
