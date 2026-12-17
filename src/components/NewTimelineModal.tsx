import React, { useState } from 'react'
import { Calendar, Clock, Globe2, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { STARTER_PRESETS } from '../lib/presets'
import type { ScaleType, TimelineDocument } from '../types/timeline'

interface NewTimelineModalProps {
  open: boolean
  onClose: () => void
  onCreate: (doc: TimelineDocument) => void
}

const SCALE_OPTIONS: {
  type: ScaleType
  title: string
  description: string
  example: string
  icon: React.ReactNode
}[] = [
  {
    type: 'historical',
    title: 'Historical',
    description: 'Years BCE / CE for eras, movements, and biographies.',
    example: '500 BCE → 1874',
    icon: <Clock className="h-4 w-4" />,
  },
  {
    type: 'calendar',
    title: 'Calendar',
    description: 'Exact YYYY-MM-DD dates with year → month → week → day ticks.',
    example: '2026-01-12 → 2026-10-22',
    icon: <Calendar className="h-4 w-4" />,
  },
  {
    type: 'geological',
    title: 'Geological',
    description: 'Deep time in Millions of Years Ago (Ma).',
    example: '252 Ma → 66 Ma',
    icon: <Globe2 className="h-4 w-4" />,
  },
  {
    type: 'custom',
    title: 'Custom Numeric',
    description: 'Arbitrary numeric scale with your own prefix or suffix.',
    example: 'Season 1–8 • Age 0–30',
    icon: <SlidersHorizontal className="h-4 w-4" />,
  },
]

export const NewTimelineModal: React.FC<NewTimelineModalProps> = ({ open, onClose, onCreate }) => {
  const [title, setTitle] = useState('')
  const [scaleType, setScaleType] = useState<ScaleType>('historical')
  const [unitLabel, setUnitLabel] = useState('Season')
  const [unitPosition, setUnitPosition] = useState<'prefix' | 'suffix'>('prefix')

  if (!open) return null

  const handleCreateBlank = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanTitle = title.trim() || 'Untitled Timeline'
    const resolvedUnitLabel =
      scaleType === 'geological' ? 'Ma' : scaleType === 'custom' ? unitLabel.trim() : ''
    const resolvedUnitPos = scaleType === 'custom' ? unitPosition : 'suffix'

    const starterItem =
      scaleType === 'calendar'
        ? {
            id: 'i1',
            trackId: 't1',
            type: 'span' as const,
            title: 'First Milestone',
            start: '2026-03-01',
            end: '2026-05-15',
            summary: 'Double-click anywhere on the canvas or drag edges to edit.',
            tags: ['Start'],
          }
        : scaleType === 'geological'
          ? {
              id: 'i1',
              trackId: 't1',
              type: 'span' as const,
              title: 'Sample Era',
              start: -200,
              end: -145,
              approxStart: true,
              approxEnd: true,
              summary: 'Edit dates in the inspector or drag directly on the canvas.',
              tags: ['Era'],
            }
          : scaleType === 'custom'
            ? {
                id: 'i1',
                trackId: 't1',
                type: 'span' as const,
                title: 'Opening Arc',
                start: 1,
                end: 4,
                summary: 'Customize tracks and add overlapping spans.',
                tags: ['Arc'],
              }
            : {
                id: 'i1',
                trackId: 't1',
                type: 'span' as const,
                title: 'Opening Era',
                start: 1900,
                end: 1945,
                summary: 'Drag this pill or its edges to adjust dates.',
                tags: ['Era'],
              }

    const doc: TimelineDocument = {
      version: 1,
      title: cleanTitle,
      scale: {
        type: scaleType,
        unitLabel: resolvedUnitLabel,
        unitPosition: resolvedUnitPos,
      },
      tracks: [
        { id: 't1', name: 'Primary Track', color: 'blue', visible: true },
        { id: 't2', name: 'Parallel Track', color: 'red', visible: true },
      ],
      items: [starterItem],
    }

    onCreate(doc)
    setTitle('')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        id="new-timeline-modal"
        className="floating-surface flex max-h-[86vh] w-full max-w-[640px] flex-col overflow-hidden rounded-[26px] bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-black/[0.06] px-6 py-4">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[#202124]">New Timeline</h2>
            <p className="text-xs font-medium text-[#5F6368]">
              Pick a curated starter preset or choose a time scale from scratch.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#5F6368] hover:bg-black/5 hover:text-[#202124]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleCreateBlank} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {/* Starter Presets */}
            <div>
              <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
                <Sparkles className="h-3.5 w-3.5 text-[#4285F4]" />
                Starter Presets
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {STARTER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onCreate(structuredClone(preset.doc))
                      onClose()
                    }}
                    className="group rounded-2xl border border-black/10 bg-[#F8F9FA] p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#4285F4] hover:bg-[#E8F0FE]/50"
                  >
                    <div className="text-sm font-extrabold text-[#202124] group-hover:text-[#174EA6]">
                      {preset.name}
                    </div>
                    <div className="font-mono-tabular mt-1 text-[10.5px] font-medium text-[#5F6368]">
                      {preset.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-black/[0.06]" />

            {/* Start Blank Fields */}
            <div className="space-y-4">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
                Create Blank Timeline
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#202124]">Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Renaissance vs. Scientific Revolution"
                  className="w-full rounded-xl border border-black/12 bg-white px-3.5 py-2.5 text-sm font-bold text-[#202124] outline-none focus:border-[#202124]"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold text-[#202124]">Time Scale</label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {SCALE_OPTIONS.map((opt) => {
                    const active = scaleType === opt.type
                    return (
                      <button
                        key={opt.type}
                        type="button"
                        onClick={() => setScaleType(opt.type)}
                        className={`rounded-2xl border p-3.5 text-left transition ${
                          active
                            ? 'border-[#4285F4] bg-[#E8F0FE] text-[#174EA6]'
                            : 'border-black/10 bg-white text-[#202124] hover:border-black/25'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-extrabold">
                          {opt.icon}
                          <span>{opt.title}</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-snug opacity-80">
                          {opt.description}
                        </p>
                        <div className="font-mono-tabular mt-1.5 text-[10.5px] font-semibold opacity-75">
                          {opt.example}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {scaleType === 'custom' && (
                <div className="grid grid-cols-2 gap-3 rounded-2xl border border-black/10 bg-[#F8F9FA] p-3.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
                      Unit Label
                    </label>
                    <input
                      type="text"
                      value={unitLabel}
                      onChange={(e) => setUnitLabel(e.target.value)}
                      placeholder="Age, Season, Day..."
                      className="w-full rounded-xl border border-black/10 bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-[#202124]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
                      Position
                    </label>
                    <div className="flex rounded-xl border border-black/10 bg-white p-0.5">
                      {(['prefix', 'suffix'] as const).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => setUnitPosition(pos)}
                          className={`flex-1 rounded-lg py-1.5 text-xs font-bold capitalize ${
                            unitPosition === pos ? 'bg-[#202124] text-white' : 'text-[#5F6368]'
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 justify-end gap-2 border-t border-black/[0.06] bg-white px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-2 text-xs font-bold text-[#5F6368] hover:bg-black/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#202124] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-black"
            >
              Create Timeline
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
