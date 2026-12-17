import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Eye } from 'lucide-react'
import { TRACK_COLORS } from '../lib/colors'
import {
  ROW_GAP,
  ROW_HEIGHT,
  TRACK_HEADER_HEIGHT,
  TRACK_PADDING_TOP,
  computeTrackLayouts,
  getItemNumericRange,
  itemsOverlap,
} from '../lib/layout'
import type { ScaleAdapter } from '../lib/scaleAdapter'
import type { TimelineDocument, TimelineItem } from '../types/timeline'

export interface ViewportState {
  viewStart: number
  pixelsPerUnit: number
  scrollY: number
}

interface DragState {
  mode: 'pan' | 'move' | 'resize-start' | 'resize-end'
  pointerId: number
  startClientX: number
  startClientY: number
  initialViewStart: number
  initialScrollY: number
  itemId?: string
  initialStartNum?: number
  initialEndNum?: number
  hasMoved: boolean
  liveStartNum?: number
  liveEndNum?: number
}

interface TimelineCanvasProps {
  doc: TimelineDocument
  adapter: ScaleAdapter
  viewport: ViewportState
  onViewportChange: (next: ViewportState | ((prev: ViewportState) => ViewportState)) => void
  onContainerSizeChange: (width: number, height: number) => void
  selectedItemId: string | null
  onSelectItem: (item: TimelineItem | null) => void
  onUpdateItem: (itemId: string, patch: Partial<TimelineItem>) => void
  studyMode: boolean
  revealedIds: Set<string>
  onToggleReveal: (itemId: string) => void
  onDoubleClickCanvas: (valueNum: number, trackId: string) => void
}

const RULER_TOP = 72
const RULER_HEIGHT = 44
const TRACKS_TOP = RULER_TOP + RULER_HEIGHT + 18

function clampZoom(ppu: number, scaleType: TimelineDocument['scale']['type']): number {
  switch (scaleType) {
    case 'calendar':
      return Math.min(90, Math.max(0.08, ppu))
    case 'geological':
      return Math.min(80, Math.max(0.4, ppu))
    case 'custom':
      return Math.min(200, Math.max(0.2, ppu))
    case 'historical':
    default:
      return Math.min(120, Math.max(0.05, ppu))
  }
}

export const TimelineCanvas: React.FC<TimelineCanvasProps> = ({
  doc,
  adapter,
  viewport,
  onViewportChange,
  onContainerSizeChange,
  selectedItemId,
  onSelectItem,
  onUpdateItem,
  studyMode,
  revealedIds,
  onToggleReveal,
  onDoubleClickCanvas,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [size, setSize] = useState({ width: 1200, height: 760 })
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null)
  const [cursorX, setCursorX] = useState<number | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)

  // Observe container dimensions
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const update = () => {
      const rect = el.getBoundingClientRect()
      setSize({ width: rect.width, height: rect.height })
      onContainerSizeChange(rect.width, rect.height)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [onContainerSizeChange])

  // Apply live drag preview to items without mutating doc on every pointermove pixel until commit,
  // or smoothly previewing directly in layout
  const effectiveItems = useMemo(() => {
    if (!drag || !drag.itemId || !drag.hasMoved || drag.liveStartNum === undefined) {
      return doc.items
    }
    return doc.items.map((item) => {
      if (item.id !== drag.itemId) return item
      if (item.type === 'point') {
        return { ...item, start: adapter.fromNumber(drag.liveStartNum!) }
      }
      return {
        ...item,
        start: adapter.fromNumber(drag.liveStartNum!),
        end: adapter.fromNumber(drag.liveEndNum ?? drag.liveStartNum!),
      }
    })
  }, [doc.items, drag, adapter])

  const viewEnd = viewport.viewStart + size.width / viewport.pixelsPerUnit

  const ticks = useMemo(
    () => adapter.generateTicks(viewport.viewStart, viewEnd, viewport.pixelsPerUnit),
    [adapter, viewport.viewStart, viewEnd, viewport.pixelsPerUnit],
  )

  const { layouts, totalHeight } = useMemo(
    () =>
      computeTrackLayouts(
        doc.tracks,
        effectiveItems,
        adapter,
        viewport.viewStart,
        viewport.pixelsPerUnit,
        TRACKS_TOP,
      ),
    [doc.tracks, effectiveItems, adapter, viewport.viewStart, viewport.pixelsPerUnit],
  )

  const hoveredItem = useMemo(
    () => effectiveItems.find((i) => i.id === hoveredItemId) ?? null,
    [effectiveItems, hoveredItemId],
  )

  // Wheel handler: cursor-centered zoom or horizontal pan
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const localX = e.clientX - rect.left

      // Horizontal trackpad pan or Shift+wheel pan
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) {
        const deltaPx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
        onViewportChange((prev) => ({
          ...prev,
          viewStart: prev.viewStart + deltaPx / prev.pixelsPerUnit,
        }))
        return
      }

      // Cursor-centered zoom
      const zoomFactor = Math.exp(-e.deltaY * 0.0018)
      onViewportChange((prev) => {
        const nextPpu = clampZoom(prev.pixelsPerUnit * zoomFactor, doc.scale.type)
        const cursorVal = prev.viewStart + localX / prev.pixelsPerUnit
        const nextViewStart = cursorVal - localX / nextPpu
        return {
          ...prev,
          pixelsPerUnit: nextPpu,
          viewStart: nextViewStart,
        }
      })
    }

    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [doc.scale.type, onViewportChange])

  // Pointer handlers for pan, drag-move, and edge drag-resize
  const handleBackgroundPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      setDrag({
        mode: 'pan',
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        initialViewStart: viewport.viewStart,
        initialScrollY: viewport.scrollY,
        hasMoved: false,
      })
    },
    [viewport.viewStart, viewport.scrollY],
  )

  const startItemDrag = useCallback(
    (
      e: React.PointerEvent,
      item: TimelineItem,
      mode: 'move' | 'resize-start' | 'resize-end',
    ) => {
      if (e.button !== 0) return
      e.stopPropagation()
      containerRef.current?.setPointerCapture(e.pointerId)
      const range = getItemNumericRange(item, adapter)
      setDrag({
        mode,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        initialViewStart: viewport.viewStart,
        initialScrollY: viewport.scrollY,
        itemId: item.id,
        initialStartNum: range.start,
        initialEndNum: range.end,
        liveStartNum: range.start,
        liveEndNum: range.end,
        hasMoved: false,
      })
    },
    [adapter, viewport.viewStart, viewport.scrollY],
  )

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect()
      setCursorX(e.clientX - rect.left)

      if (!drag) return

      const dx = e.clientX - drag.startClientX
      const dy = e.clientY - drag.startClientY
      const moved = drag.hasMoved || Math.hypot(dx, dy) >= 4

      if (drag.mode === 'pan') {
        if (!moved) return
        const maxScrollY = Math.max(0, totalHeight - size.height + 60)
        const nextScrollY = Math.min(maxScrollY, Math.max(0, drag.initialScrollY - dy))
        onViewportChange((prev) => ({
          ...prev,
          viewStart: drag.initialViewStart - dx / prev.pixelsPerUnit,
          scrollY: nextScrollY,
        }))
        if (!drag.hasMoved) {
          setDrag((prev) => (prev ? { ...prev, hasMoved: true } : null))
        }
        return
      }

      if (!moved || drag.initialStartNum === undefined || drag.initialEndNum === undefined) {
        return
      }

      const step = adapter.snapStep(viewport.pixelsPerUnit)
      const deltaUnits = dx / viewport.pixelsPerUnit
      const snap = (val: number) => Math.round(val / step) * step
      const minW = adapter.minSpanWidth()

      let nextStart = drag.initialStartNum
      let nextEnd = drag.initialEndNum

      if (drag.mode === 'move') {
        const duration = drag.initialEndNum - drag.initialStartNum
        nextStart = snap(drag.initialStartNum + deltaUnits)
        nextEnd = nextStart + duration
      } else if (drag.mode === 'resize-start') {
        nextStart = Math.min(drag.initialEndNum - minW, snap(drag.initialStartNum + deltaUnits))
      } else if (drag.mode === 'resize-end') {
        nextEnd = Math.max(drag.initialStartNum + minW, snap(drag.initialEndNum + deltaUnits))
      }

      setDrag((prev) =>
        prev
          ? {
              ...prev,
              hasMoved: true,
              liveStartNum: nextStart,
              liveEndNum: nextEnd,
            }
          : null,
      )
    },
    [drag, adapter, viewport.pixelsPerUnit, totalHeight, size.height, onViewportChange],
  )

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!drag) return
      if (containerRef.current?.hasPointerCapture(e.pointerId)) {
        containerRef.current.releasePointerCapture(e.pointerId)
      }

      if (drag.mode === 'pan') {
        if (!drag.hasMoved) {
          onSelectItem(null)
        }
      } else if (drag.itemId) {
        const item = doc.items.find((i) => i.id === drag.itemId)
        if (item) {
          if (!drag.hasMoved) {
            if (studyMode) {
              onToggleReveal(item.id)
            }
            onSelectItem(item)
          } else if (drag.liveStartNum !== undefined) {
            if (item.type === 'point') {
              onUpdateItem(item.id, {
                start: adapter.fromNumber(drag.liveStartNum),
              })
            } else {
              onUpdateItem(item.id, {
                start: adapter.fromNumber(drag.liveStartNum),
                end: adapter.fromNumber(drag.liveEndNum ?? drag.liveStartNum),
              })
            }
          }
        }
      }

      setDrag(null)
    },
    [drag, doc.items, adapter, onSelectItem, onUpdateItem, studyMode, onToggleReveal],
  )

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect()
      const localX = e.clientX - rect.left
      const localY = e.clientY - rect.top + viewport.scrollY
      const valNum = viewport.viewStart + localX / viewport.pixelsPerUnit
      const hitTrack =
        layouts.find((l) => localY >= l.top && localY <= l.top + l.height)?.track ??
        doc.tracks.find((t) => t.visible) ??
        doc.tracks[0]
      if (hitTrack) {
        onDoubleClickCanvas(valNum, hitTrack.id)
      }
    },
    [viewport, layouts, doc.tracks, onDoubleClickCanvas],
  )

  // Dot-grid parallax offset
  const bgPosX = -((viewport.viewStart * viewport.pixelsPerUnit) % 20)
  const bgPosY = -(viewport.scrollY % 20)

  const cursorValue =
    cursorX !== null ? viewport.viewStart + cursorX / viewport.pixelsPerUnit : null

  const activeDragItem =
    drag?.hasMoved && drag.itemId ? effectiveItems.find((i) => i.id === drag.itemId) : null

  return (
    <div
      ref={containerRef}
      id="timeline-canvas"
      className="relative h-full w-full select-none overflow-hidden canvas-dot-grid"
      style={{
        backgroundPosition: `${bgPosX}px ${bgPosY}px`,
        cursor:
          drag?.mode === 'pan'
            ? 'grabbing'
            : drag?.mode === 'resize-start' || drag?.mode === 'resize-end'
              ? 'ew-resize'
              : drag?.mode === 'move'
                ? 'grabbing'
                : 'grab',
      }}
      onPointerDown={handleBackgroundPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={() => {
        if (!drag) setCursorX(null)
      }}
      onDoubleClick={handleDoubleClick}
    >
      {/* Vertical gridlines for major ruler ticks */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {ticks.map((tick) => {
          const x = (tick.value - viewport.viewStart) * viewport.pixelsPerUnit
          if (x < -40 || x > size.width + 40) return null
          return (
            <div
              key={`grid-${tick.value}`}
              className="absolute bottom-0"
              style={{
                left: `${x}px`,
                top: `${RULER_TOP + RULER_HEIGHT}px`,
                width: '1px',
                backgroundColor: tick.major
                  ? 'rgba(32, 33, 36, 0.065)'
                  : 'rgba(32, 33, 36, 0.03)',
              }}
            />
          )
        })}
      </div>

      {/* Vertical hover crosshair */}
      {cursorX !== null && (
        <div
          className="pointer-events-none absolute bottom-0 z-20"
          style={{
            left: `${cursorX}px`,
            top: `${RULER_TOP + RULER_HEIGHT - 6}px`,
            width: '1.5px',
            backgroundColor: 'rgba(32, 33, 36, 0.28)',
          }}
        />
      )}

      {/* Horizontal Adaptive Ruler */}
      <div
        id="timeline-ruler"
        className="pointer-events-none absolute left-0 right-0 z-20"
        style={{
          top: `${RULER_TOP}px`,
          height: `${RULER_HEIGHT}px`,
          background:
            'linear-gradient(180deg, rgba(248,249,250,0.92) 0%, rgba(248,249,250,0.85) 85%, rgba(248,249,250,0) 100%)',
        }}
      >
        {/* Crisp Neutral Anchor Axis Line */}
        <div
          className="absolute left-0 right-0 bottom-0"
          style={{ height: '2px', backgroundColor: '#202124' }}
        />

        {/* Tick marks & JetBrains Mono labels */}
        {ticks.map((tick) => {
          const x = (tick.value - viewport.viewStart) * viewport.pixelsPerUnit
          if (x < -80 || x > size.width + 80) return null
          return (
            <div
              key={`tick-${tick.value}`}
              className="absolute bottom-0 flex flex-col items-center"
              style={{ left: `${x}px`, transform: 'translateX(-50%)' }}
            >
              <span
                className="font-mono-tabular mb-1 whitespace-nowrap text-[11px] font-medium tracking-tight"
                style={{
                  color: tick.major ? '#202124' : '#5F6368',
                  fontWeight: tick.major ? 600 : 500,
                  opacity: studyMode ? 0.22 : 1,
                  filter: studyMode ? 'blur(3.5px)' : 'none',
                  transition: 'opacity 180ms ease, filter 180ms ease',
                }}
              >
                {tick.label}
              </span>
              <div className="flex h-2.5 items-end">
                <div
                  style={{
                    width: tick.major ? '2px' : '1.5px',
                    height: tick.major ? '9px' : '5px',
                    backgroundColor: tick.major ? '#202124' : 'rgba(32, 33, 36, 0.45)',
                  }}
                />
              </div>
            </div>
          )
        })}

        {/* Floating dark scrubber pill snapped to the horizontal ruler */}
        {cursorX !== null && cursorValue !== null && (
          <div
            className="font-mono-tabular absolute bottom-1 z-30 -translate-x-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-md"
            style={{
              left: `${Math.min(size.width - 56, Math.max(56, cursorX))}px`,
              backgroundColor: '#202124',
            }}
          >
            {studyMode ? 'Study Mode' : adapter.formatNumber(cursorValue, false)}
          </div>
        )}
      </div>

      {/* Tracks & Auto-Stacked Swimlanes */}
      <div
        className="absolute left-0 right-0 top-0"
        style={{
          transform: `translateY(${-viewport.scrollY}px)`,
        }}
      >
        {layouts.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center text-center"
            style={{ marginTop: `${TRACKS_TOP + 80}px` }}
          >
            <p className="text-base font-bold text-[#202124]">No visible tracks</p>
            <p className="mt-1 text-sm text-[#5F6368]">
              Toggle a track pill at the top-left to display its items.
            </p>
          </div>
        ) : (
          layouts.map((layout) => {
            const token = TRACK_COLORS[layout.track.color]
            return (
              <section
                key={layout.track.id}
                aria-label={layout.track.name}
                className="absolute left-0 right-0"
                style={{
                  top: `${layout.top}px`,
                  height: `${layout.height}px`,
                }}
              >
                {/* Subtle track divider & sticky left track label */}
                <div
                  className="pointer-events-none absolute left-4 top-0 z-10 inline-flex items-center gap-2 rounded-full px-3 py-1"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.88)',
                    border: `1.5px solid ${token.accent}40`,
                    boxShadow: '0 1px 0 rgba(32,33,36,0.04)',
                  }}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: token.accent }}
                  />
                  <span
                    className="text-xs font-extrabold tracking-tight"
                    style={{ color: token.ink }}
                  >
                    {layout.track.name}
                  </span>
                </div>

                {/* Subtle horizontal baseline for the swimlane */}
                <div
                  className="pointer-events-none absolute bottom-0 left-4 right-4"
                  style={{
                    height: '1px',
                    background:
                      'linear-gradient(90deg, rgba(32,33,36,0.06) 0%, rgba(32,33,36,0.08) 50%, rgba(32,33,36,0.06) 100%)',
                  }}
                />

                {/* Track Items */}
                {layout.items.map((pos) => {
                  const { item } = pos
                  const topPx =
                    TRACK_HEADER_HEIGHT + TRACK_PADDING_TOP + pos.row * (ROW_HEIGHT + ROW_GAP)
                  const isSelected = selectedItemId === item.id
                  const isHovered = hoveredItemId === item.id
                  const isDraggingThis = drag?.itemId === item.id && drag.hasMoved

                  // Overlap spotlight dimming
                  const isDimmed =
                    hoveredItem !== null &&
                    !drag?.hasMoved &&
                    !itemsOverlap(hoveredItem, item, adapter)

                  const isDateHidden = studyMode && !revealedIds.has(item.id)

                  if (item.type === 'point') {
                    const startLabel = adapter.format(item.start, item.approxStart)
                    return (
                      <div
                        key={item.id}
                        data-item-id={item.id}
                        role="button"
                        tabIndex={0}
                        onPointerDown={(e) => startItemDrag(e, item, 'move')}
                        onPointerEnter={() => setHoveredItemId(item.id)}
                        onPointerLeave={() =>
                          setHoveredItemId((curr) => (curr === item.id ? null : curr))
                        }
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            if (studyMode) onToggleReveal(item.id)
                            onSelectItem(item)
                          }
                        }}
                        className="group absolute flex items-center"
                        style={{
                          left: `${pos.x}px`,
                          top: `${topPx}px`,
                          height: `${ROW_HEIGHT}px`,
                          opacity: isDimmed ? 0.35 : 1,
                          zIndex: isDraggingThis ? 40 : isSelected || isHovered ? 25 : 10,
                          transition: isDraggingThis
                            ? 'none'
                            : 'opacity 160ms ease, transform 150ms cubic-bezier(0.2, 0.8, 0.2, 1)',
                          transform:
                            isHovered || isDraggingThis ? 'translateY(-2px)' : 'translateY(0)',
                          cursor: isDraggingThis ? 'grabbing' : 'pointer',
                        }}
                      >
                        {/* Lollipop stem */}
                        <div
                          className="pointer-events-none absolute left-0 top-1/2 -translate-x-1/2"
                          style={{
                            width: '1.5px',
                            height: '24px',
                            backgroundColor: `${token.accent}88`,
                          }}
                        />

                        {/* 12px circular enamel pin with 2px white halo */}
                        <div
                          className="relative -ml-1.5 flex h-3 w-3 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: token.accent,
                            boxShadow: isSelected
                              ? `0 0 0 2px #FFFFFF, 0 0 0 4px ${token.accent}`
                              : `0 0 0 2px #FFFFFF, 0 2px 4px ${token.lipShadow}`,
                          }}
                        />

                        {/* Compact enamel point tag */}
                        <div
                          className="ml-2.5 flex items-center gap-2 rounded-full px-3 py-1.5"
                          style={{
                            backgroundColor: '#FFFFFF',
                            border: `1.5px ${item.approxStart ? 'dashed' : 'solid'} ${
                              isSelected ? '#202124' : token.accent
                            }`,
                            boxShadow: `0 2px 0 ${token.lipShadow}`,
                          }}
                        >
                          <span
                            className="max-w-[190px] truncate text-[13px] font-extrabold leading-tight"
                            style={{ color: token.ink }}
                          >
                            {item.title}
                          </span>
                          <span
                            className="font-mono-tabular shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-medium"
                            style={{
                              backgroundColor: token.fill,
                              color: token.ink,
                            }}
                          >
                            {isDateHidden ? (
                              <span className="inline-flex items-center gap-0.5">
                                <Eye className="h-2.5 w-2.5" />?
                              </span>
                            ) : (
                              startLabel
                            )}
                          </span>
                        </div>
                      </div>
                    )
                  }

                  // Span ("Enamel Pin" pill)
                  const startLabel = adapter.format(item.start, item.approxStart)
                  const endLabel =
                    item.end !== undefined ? adapter.format(item.end, item.approxEnd) : ''
                  const dateRangeLabel = `${startLabel} – ${endLabel}`
                  const showInlineDates = pos.width >= 150

                  return (
                    <div
                      key={item.id}
                      data-item-id={item.id}
                      role="button"
                      tabIndex={0}
                      onPointerDown={(e) => startItemDrag(e, item, 'move')}
                      onPointerEnter={() => setHoveredItemId(item.id)}
                      onPointerLeave={() =>
                        setHoveredItemId((curr) => (curr === item.id ? null : curr))
                      }
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          if (studyMode) onToggleReveal(item.id)
                          onSelectItem(item)
                        }
                      }}
                      className="enamel-pill group absolute flex items-center overflow-visible"
                      style={{
                        left: `${pos.x}px`,
                        top: `${topPx}px`,
                        width: `${pos.width}px`,
                        height: `${ROW_HEIGHT}px`,
                        backgroundColor: token.fill,
                        borderTop: `1.5px solid ${isSelected ? '#202124' : token.accent}`,
                        borderBottom: `1.5px solid ${isSelected ? '#202124' : token.accent}`,
                        borderLeft: `1.5px ${item.approxStart ? 'dashed' : 'solid'} ${
                          isSelected ? '#202124' : token.accent
                        }`,
                        borderRight: `1.5px ${item.approxEnd ? 'dashed' : 'solid'} ${
                          isSelected ? '#202124' : token.accent
                        }`,
                        boxShadow: isSelected
                          ? `0 2px 0 #202124, 0 8px 18px -4px ${token.lipShadow}`
                          : isHovered || isDraggingThis
                            ? `0 4px 0 ${token.lipShadow}, 0 10px 20px -6px rgba(32,33,36,0.12)`
                            : `0 2px 0 ${token.lipShadow}`,
                        opacity: isDimmed ? 0.35 : 1,
                        zIndex: isDraggingThis ? 40 : isSelected || isHovered ? 25 : 10,
                        transform:
                          isHovered || isDraggingThis ? 'translateY(-2px)' : 'translateY(0)',
                        cursor: isDraggingThis ? 'grabbing' : 'pointer',
                      }}
                    >
                      {/* Left resize handle */}
                      <div
                        title="Drag to adjust start"
                        onPointerDown={(e) => startItemDrag(e, item, 'resize-start')}
                        className="absolute bottom-0 left-0 top-0 z-20 flex w-2.5 cursor-ew-resize items-center justify-center rounded-l-[13px] opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <div
                          className="h-5 w-1 rounded-full"
                          style={{ backgroundColor: `${token.accent}99` }}
                        />
                      </div>

                      {/* Pill Content (inside bar for normal spans, or beside bar for narrow spans) */}
                      {!pos.externalLabel ? (
                        <div className="flex min-w-0 flex-1 flex-col justify-center overflow-hidden px-3.5 py-1">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="truncate text-[13.5px] font-extrabold leading-tight tracking-tight"
                              style={{ color: token.ink }}
                            >
                              {item.title}
                            </span>
                            {!showInlineDates && isDateHidden && pos.width >= 60 && (
                              <Eye
                                className="h-3 w-3 shrink-0 opacity-60"
                                style={{ color: token.ink }}
                              />
                            )}
                          </div>
                          {showInlineDates && (
                            <span
                              className="font-mono-tabular mt-0.5 truncate text-[10.5px] font-medium leading-none opacity-80"
                              style={{ color: token.ink }}
                            >
                              {isDateHidden ? 'Click to reveal date' : dateRangeLabel}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div
                          className="pointer-events-none absolute top-1/2 flex -translate-y-1/2 flex-col justify-center whitespace-nowrap rounded-xl px-2.5 py-1"
                          style={{
                            left: `${pos.width + 8}px`,
                            backgroundColor: 'rgba(255, 255, 255, 0.9)',
                            border: `1px solid ${token.accent}40`,
                          }}
                        >
                          <span
                            className="max-w-[190px] truncate text-[12.5px] font-extrabold leading-tight tracking-tight"
                            style={{ color: token.ink }}
                          >
                            {item.title}
                          </span>
                          <span
                            className="font-mono-tabular mt-0.5 text-[10px] font-medium leading-none opacity-80"
                            style={{ color: token.ink }}
                          >
                            {isDateHidden ? 'Click to reveal' : dateRangeLabel}
                          </span>
                        </div>
                      )}

                      {/* Right resize handle */}
                      <div
                        title="Drag to adjust end"
                        onPointerDown={(e) => startItemDrag(e, item, 'resize-end')}
                        className="absolute bottom-0 right-0 top-0 z-20 flex w-2.5 cursor-ew-resize items-center justify-center rounded-r-[13px] opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <div
                          className="h-5 w-1 rounded-full"
                          style={{ backgroundColor: `${token.accent}99` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </section>
            )
          })
        )}
      </div>

      {/* Live drag date readout tooltip */}
      {activeDragItem && drag?.liveStartNum !== undefined && (
        <div
          className="font-mono-tabular pointer-events-none fixed left-1/2 top-[122px] z-50 -translate-x-1/2 rounded-full bg-[#202124] px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg"
        >
          {activeDragItem.title}:{' '}
          {activeDragItem.type === 'point'
            ? adapter.formatNumber(drag.liveStartNum, activeDragItem.approxStart)
            : `${adapter.formatNumber(drag.liveStartNum, activeDragItem.approxStart)} → ${adapter.formatNumber(drag.liveEndNum ?? drag.liveStartNum, activeDragItem.approxEnd)}`}
        </div>
      )}
    </div>
  )
}
