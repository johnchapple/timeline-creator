import type { TimelineScale, TimelineValue } from '../types/timeline'

export interface ScaleTick {
  value: number
  label: string
  major: boolean
}

export interface ScaleAdapter {
  scale: TimelineScale
  toNumber(value: TimelineValue): number
  fromNumber(num: number): TimelineValue
  format(value: TimelineValue, approx?: boolean): string
  formatNumber(num: number, approx?: boolean): string
  formatTick(num: number, step: number): string
  snapStep(pixelsPerUnit: number): number
  generateTicks(minNum: number, maxNum: number, pixelsPerUnit: number): ScaleTick[]
  minSpanWidth(): number
  parseInput(raw: string): TimelineValue | null
  defaultSpanDuration(visibleSpan: number): number
}

const MS_PER_DAY = 86_400_000
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`
}

export function dateStringToEpochDays(str: string): number {
  const match = /^(-?\d{4})-(\d{2})-(\d{2})$/.exec(str.trim())
  if (!match) {
    const parsed = Date.parse(str)
    if (!Number.isNaN(parsed)) {
      return Math.round(parsed / MS_PER_DAY)
    }
    return Math.round(Date.UTC(2026, 0, 1) / MS_PER_DAY)
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  return Math.round(Date.UTC(year, month - 1, day) / MS_PER_DAY)
}

export function epochDaysToDateString(days: number): string {
  const d = new Date(Math.round(days) * MS_PER_DAY)
  const year = d.getUTCFullYear()
  const month = pad2(d.getUTCMonth() + 1)
  const day = pad2(d.getUTCDate())
  return `${year}-${month}-${day}`
}

function niceStep(rawStep: number): number {
  if (rawStep <= 0 || !Number.isFinite(rawStep)) return 1
  const exp = Math.floor(Math.log10(rawStep))
  const base = Math.pow(10, exp)
  const frac = rawStep / base
  if (frac <= 1) return 1 * base
  if (frac <= 2) return 2 * base
  if (frac <= 2.5) return 2.5 * base
  if (frac <= 5) return 5 * base
  return 10 * base
}

function formatCleanNumber(n: number, maxDecimals = 2): string {
  const rounded = Math.round(n * Math.pow(10, maxDecimals)) / Math.pow(10, maxDecimals)
  if (Object.is(rounded, -0)) return '0'
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}

function createCalendarAdapter(scale: TimelineScale): ScaleAdapter {
  const toNumber = (value: TimelineValue): number => {
    if (typeof value === 'number') return Math.round(value)
    return dateStringToEpochDays(value)
  }

  const fromNumber = (num: number): TimelineValue => epochDaysToDateString(Math.round(num))

  const formatNumber = (num: number, approx = false): string => {
    const d = new Date(Math.round(num) * MS_PER_DAY)
    const str = `${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`
    return approx ? `~${str}` : str
  }

  const format = (value: TimelineValue, approx = false): string =>
    formatNumber(toNumber(value), approx)

  const snapStep = (pixelsPerUnit: number): number => {
    if (pixelsPerUnit >= 12) return 1 // 1 day
    if (pixelsPerUnit >= 3) return 7 // 1 week
    if (pixelsPerUnit >= 0.8) return 15 // ~half-month
    return 30 // ~1 month
  }

  const formatTick = (num: number, step: number): string => {
    const d = new Date(Math.round(num) * MS_PER_DAY)
    const y = d.getUTCFullYear()
    const m = MONTH_SHORT[d.getUTCMonth()]
    const day = d.getUTCDate()
    if (step >= 365) return String(y)
    if (step >= 28) return d.getUTCMonth() === 0 ? `${m} ${y}` : m
    if (day === 1) return `${m} ${day}`
    return `${m} ${day}`
  }

  const generateTicks = (minNum: number, maxNum: number, pixelsPerUnit: number): ScaleTick[] => {
    const ticks: ScaleTick[] = []
    const minDate = new Date(Math.floor(minNum) * MS_PER_DAY)
    const maxDate = new Date(Math.ceil(maxNum) * MS_PER_DAY)

    // Choose granularity based on pixels per day
    if (pixelsPerUnit >= 36) {
      // Daily ticks
      const startDay = Math.floor(minNum)
      const endDay = Math.ceil(maxNum)
      for (let day = startDay; day <= endDay; day++) {
        const d = new Date(day * MS_PER_DAY)
        const isFirst = d.getUTCDate() === 1
        const isMonday = d.getUTCDay() === 1
        ticks.push({
          value: day,
          label: isFirst
            ? `${MONTH_SHORT[d.getUTCMonth()]} 1, ${d.getUTCFullYear()}`
            : `${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`,
          major: isFirst || isMonday,
        })
      }
      return ticks
    }

    if (pixelsPerUnit >= 9) {
      // Weekly ticks (aligned to Mondays)
      let day = Math.floor(minNum)
      while (new Date(day * MS_PER_DAY).getUTCDay() !== 1) day++
      const endDay = Math.ceil(maxNum)
      for (; day <= endDay; day += 7) {
        const d = new Date(day * MS_PER_DAY)
        ticks.push({
          value: day,
          label: `${MONTH_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`,
          major: d.getUTCDate() <= 7,
        })
      }
      return ticks
    }

    if (pixelsPerUnit >= 1.8) {
      // Monthly ticks
      let year = minDate.getUTCFullYear()
      let month = minDate.getUTCMonth()
      const maxYear = maxDate.getUTCFullYear()
      const maxMonth = maxDate.getUTCMonth()
      const monthStep = pixelsPerUnit >= 3.2 ? 1 : 2
      if (monthStep === 2 && month % 2 !== 0) month -= 1

      while (year < maxYear || (year === maxYear && month <= maxMonth)) {
        const val = Math.round(Date.UTC(year, month, 1) / MS_PER_DAY)
        if (val >= minNum - 35 && val <= maxNum + 35) {
          ticks.push({
            value: val,
            label: month === 0 ? `${MONTH_SHORT[month]} ${year}` : `${MONTH_SHORT[month]}`,
            major: month === 0,
          })
        }
        month += monthStep
        if (month >= 12) {
          year += Math.floor(month / 12)
          month = month % 12
        }
      }
      return ticks
    }

    // Quarterly or yearly ticks
    const targetDaysPerTick = 110 / Math.max(pixelsPerUnit, 0.0001)
    const yearStep = Math.max(1, Math.round(niceStep(targetDaysPerTick / 365)))
    const startYear = Math.floor(minDate.getUTCFullYear() / yearStep) * yearStep
    const endYear = maxDate.getUTCFullYear() + yearStep
    for (let y = startYear; y <= endYear; y += yearStep) {
      const val = Math.round(Date.UTC(y, 0, 1) / MS_PER_DAY)
      ticks.push({
        value: val,
        label: String(y),
        major: true,
      })
    }
    return ticks
  }

  return {
    scale,
    toNumber,
    fromNumber,
    format,
    formatNumber,
    formatTick,
    snapStep,
    generateTicks,
    minSpanWidth: () => 1,
    parseInput: (raw: string) => {
      const trimmed = raw.trim()
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed
      const ms = Date.parse(trimmed)
      if (!Number.isNaN(ms)) return epochDaysToDateString(Math.round(ms / MS_PER_DAY))
      return null
    },
    defaultSpanDuration: (visibleSpan: number) => Math.max(7, Math.round(visibleSpan * 0.14)),
  }
}

function createHistoricalAdapter(scale: TimelineScale): ScaleAdapter {
  const toNumber = (value: TimelineValue): number => {
    if (typeof value === 'number') return value
    const n = Number(value)
    return Number.isFinite(n) ? n : 0
  }

  const fromNumber = (num: number): TimelineValue => Math.round(num)

  const formatNumber = (num: number, approx = false): string => {
    const rounded = Math.round(num)
    const core = rounded < 0 ? `${Math.abs(rounded)} BCE` : `${rounded}`
    return approx ? `~${core}` : core
  }

  const format = (value: TimelineValue, approx = false): string =>
    formatNumber(toNumber(value), approx)

  const snapStep = (pixelsPerUnit: number): number => {
    const raw = 12 / Math.max(pixelsPerUnit, 0.0001)
    if (raw <= 1) return 1
    if (raw <= 5) return 1
    if (raw <= 15) return 5
    if (raw <= 30) return 10
    return Math.max(1, Math.round(niceStep(raw)))
  }

  const formatTick = (num: number): string => formatNumber(num, false)

  const generateTicks = (minNum: number, maxNum: number, pixelsPerUnit: number): ScaleTick[] => {
    const rawStep = 105 / Math.max(pixelsPerUnit, 0.0001)
    const step = Math.max(1, niceStep(rawStep))
    const start = Math.floor(minNum / step) * step
    const ticks: ScaleTick[] = []
    for (let v = start; v <= maxNum + step; v += step) {
      ticks.push({
        value: v,
        label: formatTick(v),
        major: v === 0 || Math.abs(v) % (step * 2) === 0,
      })
    }
    return ticks
  }

  return {
    scale,
    toNumber,
    fromNumber,
    format,
    formatNumber,
    formatTick,
    snapStep,
    generateTicks,
    minSpanWidth: () => 1,
    parseInput: (raw: string) => {
      const cleaned = raw.trim().toUpperCase()
      const bceMatch = /^(\d+(?:\.\d+)?)\s*(BCE|BC)$/.exec(cleaned)
      if (bceMatch) return -Math.round(Number(bceMatch[1]))
      const ceMatch = /^(\d+(?:\.\d+)?)\s*(CE|AD)$/.exec(cleaned)
      if (ceMatch) return Math.round(Number(ceMatch[1]))
      const n = Number(cleaned)
      return Number.isFinite(n) ? Math.round(n) : null
    },
    defaultSpanDuration: (visibleSpan: number) => Math.max(5, Math.round(visibleSpan * 0.14)),
  }
}

function createGeologicalAdapter(scale: TimelineScale): ScaleAdapter {
  const unit = scale.unitLabel || 'Ma'
  const pos = scale.unitPosition || 'suffix'

  const toNumber = (value: TimelineValue): number => {
    if (typeof value === 'number') return value
    const n = Number(value)
    return Number.isFinite(n) ? n : 0
  }

  const fromNumber = (num: number): TimelineValue => Math.round(num * 10) / 10

  const formatNumber = (num: number, approx = false): string => {
    const absVal = Math.abs(num)
    const numStr = formatCleanNumber(absVal, absVal < 10 ? 1 : 1)
    const core = pos === 'prefix' ? `${unit} ${numStr}` : `${numStr} ${unit}`
    return approx ? `~${core}` : core
  }

  const format = (value: TimelineValue, approx = false): string =>
    formatNumber(toNumber(value), approx)

  const snapStep = (pixelsPerUnit: number): number => {
    const raw = 10 / Math.max(pixelsPerUnit, 0.0001)
    if (raw <= 0.5) return 0.5
    if (raw <= 1.5) return 1
    return niceStep(raw)
  }

  const formatTick = (num: number): string => formatNumber(num, false)

  const generateTicks = (minNum: number, maxNum: number, pixelsPerUnit: number): ScaleTick[] => {
    const rawStep = 105 / Math.max(pixelsPerUnit, 0.0001)
    const step = Math.max(0.5, niceStep(rawStep))
    const start = Math.floor(minNum / step) * step
    const ticks: ScaleTick[] = []
    for (let v = start; v <= maxNum + step; v += step) {
      const cleanV = Math.round(v * 100) / 100
      ticks.push({
        value: cleanV,
        label: formatTick(cleanV),
        major: Math.abs(cleanV % (step * 2)) < 0.001,
      })
    }
    return ticks
  }

  return {
    scale,
    toNumber,
    fromNumber,
    format,
    formatNumber,
    formatTick,
    snapStep,
    generateTicks,
    minSpanWidth: () => 0.5,
    parseInput: (raw: string) => {
      const cleaned = raw.replace(/ma/gi, '').trim()
      const n = Number(cleaned)
      if (!Number.isFinite(n)) return null
      return Math.round(n * 10) / 10
    },
    defaultSpanDuration: (visibleSpan: number) => Math.max(2, Math.round(visibleSpan * 0.14)),
  }
}

function createCustomAdapter(scale: TimelineScale): ScaleAdapter {
  const unit = scale.unitLabel.trim()
  const pos = scale.unitPosition || 'prefix'

  const toNumber = (value: TimelineValue): number => {
    if (typeof value === 'number') return value
    const n = Number(value)
    return Number.isFinite(n) ? n : 0
  }

  const fromNumber = (num: number): TimelineValue => Math.round(num * 10) / 10

  const formatNumber = (num: number, approx = false): string => {
    const numStr = formatCleanNumber(num, 1)
    let core = numStr
    if (unit) {
      core = pos === 'prefix' ? `${unit} ${numStr}` : `${numStr} ${unit}`
    }
    return approx ? `~${core}` : core
  }

  const format = (value: TimelineValue, approx = false): string =>
    formatNumber(toNumber(value), approx)

  const snapStep = (pixelsPerUnit: number): number => {
    const raw = 10 / Math.max(pixelsPerUnit, 0.0001)
    if (raw <= 0.5) return 0.5
    if (raw <= 1.2) return 1
    return niceStep(raw)
  }

  const formatTick = (num: number): string => formatNumber(num, false)

  const generateTicks = (minNum: number, maxNum: number, pixelsPerUnit: number): ScaleTick[] => {
    const rawStep = 105 / Math.max(pixelsPerUnit, 0.0001)
    const step = Math.max(0.5, niceStep(rawStep))
    const start = Math.floor(minNum / step) * step
    const ticks: ScaleTick[] = []
    for (let v = start; v <= maxNum + step; v += step) {
      const cleanV = Math.round(v * 100) / 100
      ticks.push({
        value: cleanV,
        label: formatTick(cleanV),
        major: Math.abs(cleanV % (step * 2)) < 0.001,
      })
    }
    return ticks
  }

  return {
    scale,
    toNumber,
    fromNumber,
    format,
    formatNumber,
    formatTick,
    snapStep,
    generateTicks,
    minSpanWidth: () => 0.5,
    parseInput: (raw: string) => {
      const n = Number(raw.trim())
      return Number.isFinite(n) ? Math.round(n * 10) / 10 : null
    },
    defaultSpanDuration: (visibleSpan: number) => Math.max(1, Math.round(visibleSpan * 0.14)),
  }
}

export function createScaleAdapter(scale: TimelineScale): ScaleAdapter {
  switch (scale.type) {
    case 'calendar':
      return createCalendarAdapter(scale)
    case 'historical':
      return createHistoricalAdapter(scale)
    case 'geological':
      return createGeologicalAdapter(scale)
    case 'custom':
      return createCustomAdapter(scale)
  }
}
