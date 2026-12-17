import React, { useEffect, useState } from 'react'
import { Check, Eye, EyeOff, Sparkles, Trash2, X } from 'lucide-react'
import { TRACK_COLORS } from '../lib/colors'
import type { ScaleAdapter } from '../lib/scaleAdapter'
import type { TimelineItem, TimelineScale, TimelineTrack } from '../types/timeline'

interface InspectorDrawerProps {
  item: TimelineItem | null
  tracks: TimelineTrack[]
  scale: TimelineScale
  adapter: ScaleAdapter
  studyMode: boolean
  isRevealed: boolean
  onReveal: (itemId: string) => void
  onUpdate: (itemId: string, patch: Partial<TimelineItem>) => void
  onDelete: (itemId: string) => void
  onClose: () => void
}

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  item,
  tracks,
  scale,
  adapter,
  studyMode,
  isRevealed,
  onReveal,
  onUpdate,
  onDelete,
  onClose,
}) => {
  const [startDraft, setStartDraft] = useState('')
  const [endDraft, setEndDraft] = useState('')
  const [tagsDraft, setTagsDraft] = useState('')
  const [quizGuess, setQuizGuess] = useState('')
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null)

  useEffect(() => {
    if (!item) return
    setStartDraft(String(item.start))
    setEndDraft(item.end !== undefined ? String(item.end) : String(item.start))
    setTagsDraft((item.tags ?? []).join(', '))
    setQuizGuess('')
    setQuizFeedback(null)
  }, [item?.id, item?.start, item?.end, item?.tags])

  if (!item) return null

  const activeTrack = tracks.find((t) => t.id === item.trackId) ?? tracks[0]
  const token = TRACK_COLORS[activeTrack?.color ?? 'blue']
  const hideDates = studyMode && !isRevealed

  const commitStart = (raw: string) => {
    setStartDraft(raw)
    const parsed = adapter.parseInput(raw)
    if (parsed !== null) {
      const patch: Partial<TimelineItem> = { start: parsed }
      if (item.type === 'span' && item.end !== undefined) {
        if (adapter.toNumber(parsed) > adapter.toNumber(item.end)) {
          patch.end = parsed
        }
      }
      onUpdate(item.id, patch)
    }
  }

  const commitEnd = (raw: string) => {
    setEndDraft(raw)
    const parsed = adapter.parseInput(raw)
    if (parsed !== null) {
      const startNum = adapter.toNumber(item.start)
      const endNum = adapter.toNumber(parsed)
      onUpdate(item.id, {
        end: endNum < startNum ? item.start : parsed,
      })
    }
  }

  const handleTypeSwitch = (nextType: 'span' | 'point') => {
    if (nextType === item.type) return
    if (nextType === 'point') {
      onUpdate(item.id, { type: 'point', end: undefined, approxEnd: false })
    } else {
      const startNum = adapter.toNumber(item.start)
      const defaultEnd = adapter.fromNumber(startNum + Math.max(adapter.minSpanWidth(), 10))
      onUpdate(item.id, { type: 'span', end: defaultEnd })
    }
  }

  const handleQuizCheck = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = adapter.parseInput(quizGuess)
    if (parsed === null) {
      setQuizFeedback('Enter a valid date/number for this scale.')
      return
    }
    const guessNum = adapter.toNumber(parsed)
    const actualNum = adapter.toNumber(item.start)
    const diff = Math.abs(guessNum - actualNum)
    if (diff === 0) {
      setQuizFeedback(`Spot on! Exact match (${adapter.format(item.start, item.approxStart)}).`)
    } else {
      const unitHint =
        scale.type === 'calendar'
          ? `${Math.round(diff)} days`
          : scale.type === 'geological'
            ? `${Math.round(diff * 10) / 10} ${scale.unitLabel || 'Ma'}`
            : scale.type === 'historical'
              ? `${Math.round(diff)} yrs`
              : `${Math.round(diff * 10) / 10}`
      setQuizFeedback(
        `Off by ${unitHint} — actual start is ${adapter.format(item.start, item.approxStart)}.`,
      )
    }
    onReveal(item.id)
  }

  const inputPlaceholder =
    scale.type === 'calendar'
      ? 'YYYY-MM-DD'
      : scale.type === 'historical'
        ? 'e.g. 1874 or -500'
        : scale.type === 'geological'
          ? 'e.g. -145 (for 145 Ma)'
          : 'Number'

  return (
    <aside
      id="inspector-drawer"
      aria-label="Item Inspector"
      className="floating-surface fixed bottom-20 right-4 top-[72px] z-30 flex w-[340px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[22px]"
    >
      {/* Header */}
      <div
        className="flex items-center justify-between gap-2 border-b border-black/[0.06] px-5 py-3.5"
        style={{ backgroundColor: `${token.fill}88` }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="h-3 w-3 shrink-0 rounded-full"
            style={{ backgroundColor: token.accent }}
          />
          <span className="truncate text-xs font-extrabold uppercase tracking-wider" style={{ color: token.ink }}>
            {item.type === 'span' ? 'Era Span' : 'Point Event'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#5F6368] transition-colors hover:bg-black/5 hover:text-[#202124]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {/* Title */}
        <div>
          <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
            Title
          </label>
          <input
            id="inspector-title-input"
            type="text"
            value={item.title}
            onChange={(e) => onUpdate(item.id, { title: e.target.value })}
            className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm font-bold text-[#202124] outline-none transition focus:border-[#202124]"
            placeholder="Event or era name"
          />
        </div>

        {/* Type & Track */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
              Kind
            </label>
            <div className="flex rounded-xl border border-black/10 bg-[#F8F9FA] p-0.5">
              {(['span', 'point'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handleTypeSwitch(kind)}
                  className={`flex-1 rounded-[10px] py-1.5 text-xs font-bold capitalize transition ${
                    item.type === kind
                      ? 'bg-[#202124] text-white shadow-xs'
                      : 'text-[#5F6368] hover:text-[#202124]'
                  }`}
                >
                  {kind}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
              Track
            </label>
            <select
              value={item.trackId}
              onChange={(e) => onUpdate(item.id, { trackId: e.target.value })}
              className="w-full rounded-xl border border-black/10 bg-white px-2.5 py-2 text-xs font-bold text-[#202124] outline-none focus:border-[#202124]"
            >
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Dates (or Study Mode Self-Test) */}
        {hideDates ? (
          <div className="rounded-2xl border border-dashed border-black/15 bg-[#F8F9FA] p-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#202124]">
                <EyeOff className="h-3.5 w-3.5" />
                Dates Hidden (Study Mode)
              </span>
              <button
                type="button"
                onClick={() => onReveal(item.id)}
                className="inline-flex items-center gap-1 rounded-full bg-[#202124] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-black"
              >
                <Eye className="h-3 w-3" />
                Reveal
              </button>
            </div>
            <form onSubmit={handleQuizCheck} className="mt-3 flex gap-1.5">
              <input
                type="text"
                value={quizGuess}
                onChange={(e) => setQuizGuess(e.target.value)}
                placeholder={`Guess start (${inputPlaceholder})`}
                className="font-mono-tabular min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#202124]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-[#4285F4] px-3 py-1.5 text-xs font-bold text-white transition hover:brightness-95"
              >
                <Check className="h-3.5 w-3.5" />
                Check
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-3 rounded-2xl border border-black/[0.07] bg-[#F8F9FA] p-3.5">
            {quizFeedback && (
              <div className="flex items-start gap-1.5 rounded-xl bg-[#E8F0FE] px-2.5 py-2 text-xs font-bold text-[#174EA6]">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{quizFeedback}</span>
              </div>
            )}

            <div className={item.type === 'span' ? 'grid grid-cols-2 gap-2.5' : ''}>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
                    {item.type === 'span' ? 'Start' : 'Date'}
                  </label>
                  <button
                    type="button"
                    onClick={() => onUpdate(item.id, { approxStart: !item.approxStart })}
                    className={`font-mono-tabular rounded-full px-1.5 py-0.5 text-[10px] font-semibold transition ${
                      item.approxStart
                        ? 'bg-[#202124] text-white'
                        : 'bg-black/[0.06] text-[#5F6368] hover:bg-black/10'
                    }`}
                    title="Toggle approximate (~) start date"
                  >
                    ~approx
                  </button>
                </div>
                <input
                  type={scale.type === 'calendar' ? 'date' : 'text'}
                  value={startDraft}
                  onChange={(e) => commitStart(e.target.value)}
                  placeholder={inputPlaceholder}
                  className="font-mono-tabular w-full rounded-xl border border-black/10 bg-white px-2.5 py-1.5 text-xs font-medium text-[#202124] outline-none focus:border-[#202124]"
                />
              </div>

              {item.type === 'span' && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
                      End
                    </label>
                    <button
                      type="button"
                      onClick={() => onUpdate(item.id, { approxEnd: !item.approxEnd })}
                      className={`font-mono-tabular rounded-full px-1.5 py-0.5 text-[10px] font-semibold transition ${
                        item.approxEnd
                          ? 'bg-[#202124] text-white'
                          : 'bg-black/[0.06] text-[#5F6368] hover:bg-black/10'
                      }`}
                      title="Toggle approximate (~) end date"
                    >
                      ~approx
                    </button>
                  </div>
                  <input
                    type={scale.type === 'calendar' ? 'date' : 'text'}
                    value={endDraft}
                    onChange={(e) => commitEnd(e.target.value)}
                    placeholder={inputPlaceholder}
                    className="font-mono-tabular w-full rounded-xl border border-black/10 bg-white px-2.5 py-1.5 text-xs font-medium text-[#202124] outline-none focus:border-[#202124]"
                  />
                </div>
              )}
            </div>

            <div className="font-mono-tabular text-[11px] text-[#5F6368]">
              Preview:{' '}
              <span className="font-semibold text-[#202124]">
                {item.type === 'span' && item.end !== undefined
                  ? `${adapter.format(item.start, item.approxStart)} – ${adapter.format(item.end, item.approxEnd)}`
                  : adapter.format(item.start, item.approxStart)}
              </span>
            </div>
          </div>
        )}

        {/* Summary */}
        <div>
          <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
            Summary
          </label>
          <textarea
            rows={4}
            value={item.summary ?? ''}
            onChange={(e) => onUpdate(item.id, { summary: e.target.value })}
            placeholder="Add context, significance, or study notes..."
            className="w-full resize-none rounded-xl border border-black/10 bg-white px-3 py-2 text-xs leading-relaxed text-[#202124] outline-none transition focus:border-[#202124]"
          />
        </div>

        {/* Tags */}
        <div>
          <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
            Tags (comma-separated)
          </label>
          <input
            type="text"
            value={tagsDraft}
            onChange={(e) => {
              setTagsDraft(e.target.value)
              const tags = e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
              onUpdate(item.id, { tags })
            }}
            placeholder="France, Painting, Modernism"
            className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-xs font-medium text-[#202124] outline-none transition focus:border-[#202124]"
          />
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between border-t border-black/[0.06] px-5 py-3">
        <button
          type="button"
          onClick={() => onDelete(item.id)}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-[#A50E0E] transition hover:bg-[#FCE8E6]"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete Item
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl bg-[#202124] px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-black"
        >
          Done
        </button>
      </div>
    </aside>
  )
}
