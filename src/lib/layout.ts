import type { TimelineItem, TimelineTrack } from '../types/timeline'
import type { ScaleAdapter } from './scaleAdapter'

export interface PositionedItem {
  item: TimelineItem
  startNum: number
  endNum: number
  x: number
  width: number
  externalLabel: boolean
  row: number
}

export interface TrackLayout {
  track: TimelineTrack
  items: PositionedItem[]
  rowCount: number
  top: number
  height: number
}

export const ROW_HEIGHT = 48
export const ROW_GAP = 10
export const TRACK_HEADER_HEIGHT = 30
export const TRACK_PADDING_TOP = 14
export const TRACK_PADDING_BOTTOM = 18
export const TRACK_GAP = 18
export const EXTERNAL_LABEL_THRESHOLD = 112

export function getItemNumericRange(
  item: TimelineItem,
  adapter: ScaleAdapter,
): { start: number; end: number } {
  const s = adapter.toNumber(item.start)
  if (item.type === 'point' || item.end === undefined) {
    return { start: s, end: s }
  }
  const e = adapter.toNumber(item.end)
  return s <= e ? { start: s, end: e } : { start: e, end: s }
}

export function itemsOverlap(
  a: TimelineItem,
  b: TimelineItem,
  adapter: ScaleAdapter,
): boolean {
  if (a.id === b.id) return true
  const ra = getItemNumericRange(a, adapter)
  const rb = getItemNumericRange(b, adapter)
  return ra.start <= rb.end && rb.start <= ra.end
}

export function computeContentBounds(
  items: TimelineItem[],
  adapter: ScaleAdapter,
): { min: number; max: number } {
  if (items.length === 0) {
    switch (adapter.scale.type) {
      case 'calendar': {
        const now = Math.round(Date.now() / 86_400_000)
        return { min: now - 180, max: now + 180 }
      }
      case 'geological':
        return { min: -252, max: -66 }
      case 'custom':
        return { min: 0, max: 20 }
      case 'historical':
      default:
        return { min: 1800, max: 2000 }
    }
  }

  let min = Infinity
  let max = -Infinity
  for (const item of items) {
    const r = getItemNumericRange(item, adapter)
    if (r.start < min) min = r.start
    if (r.end > max) max = r.end
  }

  if (min === max) {
    const pad = adapter.scale.type === 'calendar' ? 30 : 10
    return { min: min - pad, max: max + pad }
  }
  return { min, max }
}

/**
 * Computes auto-stacked swimlane layout for all visible tracks so overlapping
 * spans, narrow-span external labels, and point event tags never visually collide.
 */
export function computeTrackLayouts(
  tracks: TimelineTrack[],
  items: TimelineItem[],
  adapter: ScaleAdapter,
  viewStart: number,
  pixelsPerUnit: number,
  topOffset: number,
): { layouts: TrackLayout[]; totalHeight: number } {
  const visibleTracks = tracks.filter((t) => t.visible)
  const layouts: TrackLayout[] = []
  let currentTop = topOffset

  for (const track of visibleTracks) {
    const trackItems = items.filter((it) => it.trackId === track.id)

    const enriched = trackItems
      .map((item) => {
        const { start, end } = getItemNumericRange(item, adapter)
        const x = (start - viewStart) * pixelsPerUnit
        const rawWidth = item.type === 'span' ? (end - start) * pixelsPerUnit : 0
        const barWidth = item.type === 'span' ? Math.max(rawWidth, 20) : 0
        const externalLabel = item.type === 'span' && barWidth < EXTERNAL_LABEL_THRESHOLD

        const titlePx = Math.min(195, item.title.length * 7.8)
        let footprintStart = x
        let footprintEnd = x + barWidth

        if (item.type === 'point') {
          footprintStart = x - 10
          // Pin (12) + gap (10) + padding (28) + title + date badge (~84)
          footprintEnd = x + 124 + titlePx
        } else if (externalLabel) {
          // Bar + gap (10) + title + date subtitle
          const labelPx = Math.max(titlePx, 96) + 22
          footprintEnd = x + barWidth + labelPx
        }

        return {
          item,
          startNum: start,
          endNum: end,
          x,
          width: barWidth,
          externalLabel,
          footprintStart,
          footprintEnd,
        }
      })
      .sort((a, b) => a.footprintStart - b.footprintStart || b.footprintEnd - a.footprintEnd)

    const rowEndPx: number[] = []
    const positioned: PositionedItem[] = []

    for (const entry of enriched) {
      let assignedRow = -1
      for (let r = 0; r < rowEndPx.length; r++) {
        if (rowEndPx[r] + 14 <= entry.footprintStart) {
          assignedRow = r
          break
        }
      }
      if (assignedRow === -1) {
        assignedRow = rowEndPx.length
        rowEndPx.push(entry.footprintEnd)
      } else {
        rowEndPx[assignedRow] = entry.footprintEnd
      }

      positioned.push({
        item: entry.item,
        startNum: entry.startNum,
        endNum: entry.endNum,
        x: entry.x,
        width: entry.width,
        externalLabel: entry.externalLabel,
        row: assignedRow,
      })
    }

    const rowCount = Math.max(1, rowEndPx.length)
    const contentHeight = rowCount * ROW_HEIGHT + (rowCount - 1) * ROW_GAP
    const height = TRACK_HEADER_HEIGHT + TRACK_PADDING_TOP + contentHeight + TRACK_PADDING_BOTTOM

    layouts.push({
      track,
      items: positioned,
      rowCount,
      top: currentTop,
      height,
    })

    currentTop += height + TRACK_GAP
  }

  return { layouts, totalHeight: currentTop + 120 }
}
