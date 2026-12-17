import LZString from 'lz-string'
import type { SavedTimeline, TimelineDocument } from '../types/timeline'
import { ART_AND_HISTORY_PRESET } from './presets'
import { validateTimelineObject } from './validation'

const STORAGE_KEY = 'timeline_creator_v1_timelines'
const ACTIVE_ID_KEY = 'timeline_creator_v1_active_id'
const HASH_PREFIX = '#t='

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export function loadSavedTimelines(): SavedTimeline[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid: SavedTimeline[] = []
        for (const rec of parsed) {
          if (rec && typeof rec.id === 'string' && rec.doc) {
            const res = validateTimelineObject(rec.doc)
            if (res.ok) {
              valid.push({
                id: rec.id,
                updatedAt: typeof rec.updatedAt === 'number' ? rec.updatedAt : Date.now(),
                doc: res.doc,
              })
            }
          }
        }
        if (valid.length > 0) return valid
      }
    }
  } catch {
    // Ignore storage parse failures and fall back to starter timeline
  }

  return [
    {
      id: 'starter-art-history',
      updatedAt: Date.now(),
      doc: structuredClone(ART_AND_HISTORY_PRESET),
    },
  ]
}

export function saveTimelines(timelines: SavedTimeline[], activeId: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(timelines))
    localStorage.setItem(ACTIVE_ID_KEY, activeId)
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadActiveTimelineId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_ID_KEY)
  } catch {
    return null
  }
}

export function encodeTimelineToUrl(doc: TimelineDocument): string {
  const json = JSON.stringify(doc)
  const compressed = LZString.compressToEncodedURIComponent(json)
  const base = `${window.location.origin}${window.location.pathname}`
  return `${base}${HASH_PREFIX}${compressed}`
}

export function decodeTimelineFromHash(): TimelineDocument | null {
  try {
    const hash = window.location.hash
    if (!hash.startsWith(HASH_PREFIX)) return null
    const encoded = hash.slice(HASH_PREFIX.length)
    if (!encoded) return null
    const json = LZString.decompressFromEncodedURIComponent(encoded)
    if (!json) return null
    const parsed = JSON.parse(json)
    const res = validateTimelineObject(parsed)
    return res.ok ? res.doc : null
  } catch {
    return null
  }
}

export function clearUrlHash(): void {
  if (window.location.hash) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
  }
}
