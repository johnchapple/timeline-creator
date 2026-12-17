import React, { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  Layers,
  Pencil,
  Plus,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { TRACK_COLORS, TRACK_COLOR_ORDER } from '../lib/colors'
import type { SavedTimeline, TimelineDocument, TimelineTrack, TrackColor } from '../types/timeline'

interface TopBarProps {
  timelines: SavedTimeline[]
  activeId: string
  doc: TimelineDocument
  onSelectTimeline: (id: string) => void
  onRenameTimeline: (title: string) => void
  onDeleteTimeline: (id: string) => void
  onOpenNewModal: () => void
  onToggleTrack: (trackId: string) => void
  onAddTrack: () => string
  onUpdateTrack: (trackId: string, patch: Partial<TimelineTrack>) => void
  onDeleteTrack: (trackId: string) => void
  onOpenAiModal: () => void
  onOpenShareModal: () => void
}

const SCALE_BADGE: Record<TimelineDocument['scale']['type'], string> = {
  calendar: 'Calendar',
  historical: 'Historical',
  geological: 'Geological',
  custom: 'Custom',
}

export const TopBar: React.FC<TopBarProps> = ({
  timelines,
  activeId,
  doc,
  onSelectTimeline,
  onRenameTimeline,
  onDeleteTimeline,
  onOpenNewModal,
  onToggleTrack,
  onAddTrack,
  onUpdateTrack,
  onDeleteTrack,
  onOpenAiModal,
  onOpenShareModal,
}) => {
  const [menuOpen, setMenuOpen] = useState(false)
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const trackPopoverRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen && !editingTrackId) return
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (menuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false)
      }
      if (editingTrackId && trackPopoverRef.current && !trackPopoverRef.current.contains(target)) {
        setEditingTrackId(null)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [menuOpen, editingTrackId])

  const handleAddTrackClick = () => {
    const newId = onAddTrack()
    setEditingTrackId(newId)
  }

  return (
    <header className="pointer-events-none fixed left-4 right-4 top-3.5 z-40 flex items-center justify-between gap-3">
      {/* Top-Left: Timeline Switcher + Track Filter Pills */}
      <div className="pointer-events-auto flex min-w-0 items-center gap-2">
        <div ref={menuRef} className="relative">
          <button
            id="btn-timeline-switcher"
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="floating-surface flex h-11 max-w-[260px] items-center gap-2 rounded-full pl-3.5 pr-3 transition hover:border-black/20 active:scale-[0.99] sm:max-w-[320px]"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#202124] text-white">
              <Layers className="h-3.5 w-3.5" />
            </span>
            <h1 className="truncate text-sm font-extrabold tracking-tight text-[#202124]">
              {doc.title}
            </h1>
            <span className="font-mono-tabular hidden shrink-0 rounded-full bg-black/[0.06] px-2 py-0.5 text-[10px] font-semibold text-[#5F6368] md:inline">
              {SCALE_BADGE[doc.scale.type]}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[#5F6368]" />
          </button>

          {menuOpen && (
            <div
              id="timeline-switcher-menu"
              className="floating-surface absolute left-0 top-[52px] w-[310px] overflow-hidden rounded-[20px] p-2.5"
            >
              {/* Inline Active Timeline Rename */}
              <div className="mb-2 border-b border-black/[0.06] pb-2.5">
                <label
                  htmlFor="input-rename-timeline"
                  className="mb-1 block px-1 text-[10px] font-extrabold uppercase tracking-wider text-[#5F6368]"
                >
                  Active Title
                </label>
                <input
                  id="input-rename-timeline"
                  type="text"
                  value={doc.title}
                  onChange={(e) => onRenameTimeline(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') setMenuOpen(false)
                  }}
                  placeholder="Timeline title"
                  className="w-full rounded-xl border border-black/10 bg-[#F8F9FA] px-3 py-1.5 text-xs font-extrabold text-[#202124] outline-none transition focus:border-[#202124] focus:bg-white"
                />
              </div>

              <div className="px-1.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#5F6368]">
                Saved Timelines
              </div>
              <div className="max-h-[240px] space-y-1 overflow-y-auto">
                {timelines.map((rec) => {
                  const isActive = rec.id === activeId
                  return (
                    <div
                      key={rec.id}
                      className={`group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition ${
                        isActive ? 'bg-[#E8F0FE] text-[#174EA6]' : 'hover:bg-black/[0.04]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectTimeline(rec.id)
                          setMenuOpen(false)
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-xs font-extrabold">{rec.doc.title}</div>
                        <div className="font-mono-tabular text-[10px] opacity-70">
                          {SCALE_BADGE[rec.doc.scale.type]} • {rec.doc.items.length} items
                        </div>
                      </button>
                      {timelines.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onDeleteTimeline(rec.id)
                          }}
                          title="Delete timeline"
                          aria-label={`Delete ${rec.doc.title}`}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[#5F6368] opacity-0 transition hover:bg-[#FCE8E6] hover:text-[#A50E0E] group-hover:opacity-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* Mobile / Narrow-Screen Track Toggles */}
              <div className="mt-2 border-t border-black/[0.06] pt-2 lg:hidden">
                <div className="mb-1.5 flex items-center justify-between px-1.5">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5F6368]">
                    Tracks
                  </span>
                  {doc.tracks.length < 6 && (
                    <button
                      type="button"
                      onClick={handleAddTrackClick}
                      className="text-[11px] font-extrabold text-[#4285F4]"
                    >
                      + Add
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 px-1">
                  {doc.tracks.map((track) => {
                    const token = TRACK_COLORS[track.color]
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => onToggleTrack(track.id)}
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold transition"
                        style={{
                          backgroundColor: track.visible ? token.fill : '#F8F9FA',
                          color: track.visible ? token.ink : '#5F6368',
                          border: `1.5px solid ${track.visible ? token.accent : 'rgba(32,33,36,0.14)'}`,
                          opacity: track.visible ? 1 : 0.65,
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: track.visible ? token.accent : '#9AA0A6' }}
                        />
                        {track.name}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="mt-2 border-t border-black/[0.06] pt-2">
                <button
                  id="btn-new-timeline"
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onOpenNewModal()
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#202124] py-2 text-xs font-extrabold text-white transition hover:bg-black"
                >
                  <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                  New Timeline / Presets
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Clickable Colored Track Filter Pills with Hover/Double-Click Edit Popover */}
        <div className="hidden items-center gap-1.5 lg:flex">
          {doc.tracks.map((track) => {
            const token = TRACK_COLORS[track.color]
            const isEditing = editingTrackId === track.id
            const itemCount = doc.items.filter((i) => i.trackId === track.id).length

            return (
              <div
                key={track.id}
                ref={isEditing ? trackPopoverRef : undefined}
                className="relative"
              >
                <div
                  className="group inline-flex h-9 shrink-0 items-center gap-1 rounded-full pl-3 pr-2 text-xs font-extrabold transition"
                  style={{
                    backgroundColor: track.visible ? token.fill : 'rgba(255,255,255,0.85)',
                    color: track.visible ? token.ink : '#5F6368',
                    border: `1.5px solid ${
                      isEditing
                        ? '#202124'
                        : track.visible
                          ? token.accent
                          : 'rgba(32,33,36,0.14)'
                    }`,
                    boxShadow: track.visible ? `0 2px 0 ${token.lipShadow}` : 'none',
                    opacity: track.visible ? 1 : 0.65,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onToggleTrack(track.id)}
                    onDoubleClick={(e) => {
                      e.stopPropagation()
                      setEditingTrackId(track.id)
                    }}
                    title={track.visible ? `Hide ${track.name} (double-click to edit)` : `Show ${track.name}`}
                    className="inline-flex items-center gap-1.5 active:scale-95"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: track.visible ? token.accent : '#9AA0A6',
                      }}
                    />
                    <span className="max-w-[125px] truncate">{track.name}</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setEditingTrackId((curr) => (curr === track.id ? null : track.id))
                    }}
                    title={`Edit ${track.name}`}
                    aria-label={`Edit ${track.name}`}
                    className={`flex h-5 w-5 items-center justify-center rounded-full transition hover:bg-black/10 ${
                      isEditing ? 'opacity-100' : 'opacity-0 group-hover:opacity-75'
                    }`}
                  >
                    <Pencil className="h-2.5 w-2.5" />
                  </button>
                </div>

                {isEditing && (
                  <div
                    id="track-edit-popover"
                    className="floating-surface absolute left-0 top-[44px] z-50 w-[230px] rounded-[18px] p-3"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={track.name}
                      onChange={(e) => onUpdateTrack(track.id, { name: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') setEditingTrackId(null)
                      }}
                      placeholder="Track name"
                      className="w-full rounded-xl border border-black/12 bg-[#F8F9FA] px-2.5 py-1.5 text-xs font-extrabold text-[#202124] outline-none focus:border-[#202124] focus:bg-white"
                    />

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        {TRACK_COLOR_ORDER.map((colorKey: TrackColor) => {
                          const swatch = TRACK_COLORS[colorKey]
                          const active = track.color === colorKey
                          return (
                            <button
                              key={colorKey}
                              type="button"
                              aria-label={`Set track color to ${swatch.label}`}
                              onClick={() => onUpdateTrack(track.id, { color: colorKey })}
                              className="flex h-6 w-6 items-center justify-center rounded-full transition hover:scale-110"
                              style={{
                                backgroundColor: swatch.fill,
                                border: `2px solid ${swatch.accent}`,
                                boxShadow: active ? `0 0 0 2px #202124` : 'none',
                              }}
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: swatch.accent }}
                              />
                            </button>
                          )
                        })}
                      </div>

                      {doc.tracks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteTrack(track.id)
                            setEditingTrackId(null)
                          }}
                          title={
                            itemCount > 0
                              ? `Delete track and its ${itemCount} item${itemCount === 1 ? '' : 's'}`
                              : 'Delete track'
                          }
                          aria-label={`Delete ${track.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded-xl text-[#A50E0E] transition hover:bg-[#FCE8E6]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}

          {doc.tracks.length < 6 && (
            <button
              id="btn-add-track"
              type="button"
              onClick={handleAddTrackClick}
              title="Add track"
              aria-label="Add track"
              className="floating-surface flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#5F6368] transition hover:text-[#202124] active:scale-95"
            >
              <Plus className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Top-Right: AI JSON + Share/Export */}
      <div className="pointer-events-auto flex shrink-0 items-center gap-2">
        <button
          id="btn-ai-json"
          type="button"
          onClick={onOpenAiModal}
          className="floating-surface inline-flex h-11 items-center gap-2 rounded-full px-4 text-xs font-extrabold text-[#202124] transition hover:border-[#4285F4] hover:bg-[#E8F0FE]/70 hover:text-[#174EA6] active:scale-95"
        >
          <Sparkles className="h-4 w-4 text-[#4285F4]" />
          <span>AI JSON</span>
        </button>

        <button
          id="btn-share-export"
          type="button"
          onClick={onOpenShareModal}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[#202124] px-4 text-xs font-extrabold text-white shadow-md transition hover:bg-black active:scale-95"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Share / Export</span>
        </button>
      </div>
    </header>
  )
}
