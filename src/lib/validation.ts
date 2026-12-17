import type {
  ScaleType,
  TimelineDocument,
  TimelineItem,
  TimelineScale,
  TimelineTrack,
  TrackColor,
} from '../types/timeline'

const VALID_SCALES = new Set<ScaleType>(['calendar', 'historical', 'geological', 'custom'])
const VALID_COLORS = new Set<TrackColor>(['blue', 'red', 'green', 'yellow'])

export interface ValidationResult {
  ok: true
  doc: TimelineDocument
}

export interface ValidationError {
  ok: false
  error: string
}

export function validateTimelineJSON(raw: string): ValidationResult | ValidationError {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (err) {
    return {
      ok: false,
      error: `Invalid JSON syntax: ${err instanceof Error ? err.message : 'Unable to parse'}`,
    }
  }

  return validateTimelineObject(parsed)
}

export function validateTimelineObject(parsed: unknown): ValidationResult | ValidationError {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Root value must be a JSON object.' }
  }

  const obj = parsed as Record<string, unknown>
  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : 'Untitled Timeline'

  // Validate scale
  const rawScale = obj.scale as Record<string, unknown> | undefined
  if (!rawScale || typeof rawScale !== 'object') {
    return { ok: false, error: 'Missing required "scale" object.' }
  }
  const scaleType = rawScale.type as ScaleType
  if (!VALID_SCALES.has(scaleType)) {
    return {
      ok: false,
      error: `Invalid scale.type "${String(rawScale.type)}". Expected "calendar", "historical", "geological", or "custom".`,
    }
  }
  const scale: TimelineScale = {
    type: scaleType,
    unitLabel: typeof rawScale.unitLabel === 'string' ? rawScale.unitLabel : scaleType === 'geological' ? 'Ma' : '',
    unitPosition: rawScale.unitPosition === 'prefix' ? 'prefix' : 'suffix',
  }

  // Validate tracks
  if (!Array.isArray(obj.tracks) || obj.tracks.length === 0) {
    return { ok: false, error: '"tracks" must be a non-empty array.' }
  }

  const colorCycle: TrackColor[] = ['blue', 'red', 'green', 'yellow']
  const tracks: TimelineTrack[] = []
  const trackIds = new Set<string>()

  for (let idx = 0; idx < obj.tracks.length; idx++) {
    const t = obj.tracks[idx] as Record<string, unknown>
    if (!t || typeof t !== 'object') {
      return { ok: false, error: `tracks[${idx}] must be an object.` }
    }
    const id = typeof t.id === 'string' && t.id.trim() ? t.id.trim() : `t${idx + 1}`
    const name = typeof t.name === 'string' && t.name.trim() ? t.name.trim() : `Track ${idx + 1}`
    const color: TrackColor = VALID_COLORS.has(t.color as TrackColor)
      ? (t.color as TrackColor)
      : colorCycle[idx % colorCycle.length]
    const visible = typeof t.visible === 'boolean' ? t.visible : true

    trackIds.add(id)
    tracks.push({ id, name, color, visible })
  }

  // Validate items
  if (!Array.isArray(obj.items)) {
    return { ok: false, error: '"items" must be an array.' }
  }

  const items: TimelineItem[] = []
  for (let idx = 0; idx < obj.items.length; idx++) {
    const it = obj.items[idx] as Record<string, unknown>
    if (!it || typeof it !== 'object') {
      return { ok: false, error: `items[${idx}] must be an object.` }
    }

    const id = typeof it.id === 'string' && it.id.trim() ? it.id.trim() : `i${idx + 1}`
    const trackId =
      typeof it.trackId === 'string' && trackIds.has(it.trackId) ? it.trackId : tracks[0].id
    const type: 'span' | 'point' = it.type === 'point' ? 'point' : 'span'
    const itemTitle =
      typeof it.title === 'string' && it.title.trim() ? it.title.trim() : `Item ${idx + 1}`

    if (scaleType === 'calendar') {
      if (typeof it.start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(it.start.trim())) {
        return {
          ok: false,
          error: `items[${idx}] ("${itemTitle}"): calendar scale requires start as "YYYY-MM-DD".`,
        }
      }
      if (type === 'span') {
        if (typeof it.end !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(it.end.trim())) {
          return {
            ok: false,
            error: `items[${idx}] ("${itemTitle}"): span on calendar scale requires end as "YYYY-MM-DD".`,
          }
        }
      }
    } else {
      if (typeof it.start !== 'number' || !Number.isFinite(it.start)) {
        return {
          ok: false,
          error: `items[${idx}] ("${itemTitle}"): "${scaleType}" scale requires numeric "start".`,
        }
      }
      if (type === 'span' && (typeof it.end !== 'number' || !Number.isFinite(it.end))) {
        return {
          ok: false,
          error: `items[${idx}] ("${itemTitle}"): span requires numeric "end".`,
        }
      }
    }

    const item: TimelineItem = {
      id,
      trackId,
      type,
      title: itemTitle,
      start: it.start as number | string,
      ...(type === 'span' ? { end: it.end as number | string } : {}),
      approxStart: Boolean(it.approxStart),
      approxEnd: type === 'span' ? Boolean(it.approxEnd) : false,
      summary: typeof it.summary === 'string' ? it.summary : '',
      tags: Array.isArray(it.tags) ? it.tags.filter((x): x is string => typeof x === 'string') : [],
    }
    items.push(item)
  }

  return {
    ok: true,
    doc: {
      version: 1,
      title,
      scale,
      tracks,
      items,
    },
  }
}

export function buildAIPromptForScale(scale: TimelineScale, topicHint = '[YOUR TOPIC HERE]'): string {
  const scaleGuidance: Record<ScaleType, string> = {
    calendar:
      '- Scale is "calendar". Use exact "YYYY-MM-DD" strings for "start" and "end" (e.g. "2026-03-15").',
    historical:
      '- Scale is "historical". Use integer years for "start" and "end". Use negative numbers for BCE (e.g. -500 for 500 BCE) and positive numbers for CE (e.g. 1874).',
    geological:
      `- Scale is "geological" (unit: "${scale.unitLabel || 'Ma'}"). Use negative numbers for millions of years ago (e.g. -252 for 252 Ma, -66 for 66 Ma) so older times appear to the left.`,
    custom:
      `- Scale is "custom" (unitLabel: "${scale.unitLabel || 'Unit'}", unitPosition: "${scale.unitPosition}"). Use numbers for "start" and "end".`,
  }

  const exampleStart =
    scale.type === 'calendar'
      ? '"2026-03-01"'
      : scale.type === 'geological'
        ? -201
        : scale.type === 'custom'
          ? 1
          : 1860
  const exampleEnd =
    scale.type === 'calendar'
      ? '"2026-05-15"'
      : scale.type === 'geological'
        ? -145
        : scale.type === 'custom'
          ? 5
          : 1886

  return `Generate a multi-track timeline JSON about: ${topicHint}

Requirements:
${scaleGuidance[scale.type]}
- Return ONLY valid JSON (no markdown fences, no commentary).
- Include 2 to 4 tracks using colors from: "blue", "red", "green", "yellow".
- Include 10 to 18 items mixing "span" (eras/periods) and "point" (key milestones).
- Set "approxStart": true or "approxEnd": true when dates are approximate ("give or take").
- Keep titles concise (2–5 words) and summaries 1–2 crisp sentences.

Use this exact JSON schema:
{
  "version": 1,
  "title": "Timeline Title",
  "scale": {
    "type": "${scale.type}",
    "unitLabel": "${scale.unitLabel}",
    "unitPosition": "${scale.unitPosition}"
  },
  "tracks": [
    { "id": "t1", "name": "Track One", "color": "blue", "visible": true },
    { "id": "t2", "name": "Track Two", "color": "red", "visible": true }
  ],
  "items": [
    {
      "id": "i1",
      "trackId": "t1",
      "type": "span",
      "title": "Example Era",
      "start": ${exampleStart},
      "end": ${exampleEnd},
      "approxStart": true,
      "approxEnd": false,
      "summary": "Brief 1-sentence description of what made this era significant.",
      "tags": ["Tag1", "Tag2"]
    }
  ]
}`
}
