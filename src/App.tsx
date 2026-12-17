import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AboutModal } from './components/AboutModal'
import { AiJsonModal } from './components/AiJsonModal'
import { FloatingDock } from './components/FloatingDock'
import { InspectorDrawer } from './components/InspectorDrawer'
import { NewTimelineModal } from './components/NewTimelineModal'
import { ShareExportModal } from './components/ShareExportModal'
import { TimelineCanvas, type ViewportState } from './components/TimelineCanvas'
import { TopBar } from './components/TopBar'
import { TRACK_COLOR_ORDER } from './lib/colors'
import { computeContentBounds } from './lib/layout'
import { createScaleAdapter } from './lib/scaleAdapter'
import {
  clearUrlHash,
  createId,
  decodeTimelineFromHash,
  loadActiveTimelineId,
  loadSavedTimelines,
  saveTimelines,
} from './lib/storage'
import type { SavedTimeline, TimelineDocument, TimelineItem, TimelineTrack } from './types/timeline'

const MAX_UNDO_STEPS = 40
const HINT_STORAGE_KEY = 'spanline_v1_hint_dismissed'

function initTimelinesState(): {
  timelines: SavedTimeline[]
  activeId: string
  loadedFromShare: boolean
} {
  const saved = loadSavedTimelines()
  const sharedDoc = decodeTimelineFromHash()
  if (sharedDoc) {
    const sharedRecord: SavedTimeline = {
      id: createId('shared'),
      updatedAt: Date.now(),
      doc: sharedDoc,
    }
    clearUrlHash()
    return {
      timelines: [sharedRecord, ...saved],
      activeId: sharedRecord.id,
      loadedFromShare: true,
    }
  }

  const storedActive = loadActiveTimelineId()
  const match = saved.find((t) => t.id === storedActive)
  return {
    timelines: saved,
    activeId: match ? match.id : saved[0].id,
    loadedFromShare: false,
  }
}

export function App() {
  const initial = useMemo(() => initTimelinesState(), [])
  const [timelines, setTimelines] = useState<SavedTimeline[]>(initial.timelines)
  const [activeId, setActiveId] = useState<string>(initial.activeId)
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null)

  const [newModalOpen, setNewModalOpen] = useState(false)
  const [aiModalOpen, setAiModalOpen] = useState(false)
  const [shareModalOpen, setShareModalOpen] = useState(false)
  const [aboutModalOpen, setAboutModalOpen] = useState(false)
  const [showHint, setShowHint] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HINT_STORAGE_KEY) !== '1'
    } catch {
      return false
    }
  })

  const [studyMode, setStudyMode] = useState(false)
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set())
  const [toast, setToast] = useState<string | null>(
    initial.loadedFromShare ? 'Loaded shared timeline from link' : null,
  )

  const canvasSizeRef = useRef({ width: 1200, height: 760 })
  const undoStackRef = useRef<TimelineDocument[]>([])
  const redoStackRef = useRef<TimelineDocument[]>([])

  const activeRecord = useMemo(
    () => timelines.find((t) => t.id === activeId) ?? timelines[0],
    [timelines, activeId],
  )
  const doc = activeRecord.doc

  const adapter = useMemo(() => createScaleAdapter(doc.scale), [doc.scale])

  const computeFitViewport = useCallback(
    (targetDoc: TimelineDocument, width: number): ViewportState => {
      const targetAdapter = createScaleAdapter(targetDoc.scale)
      const bounds = computeContentBounds(targetDoc.items, targetAdapter)
      const span = Math.max(bounds.max - bounds.min, targetAdapter.minSpanWidth() * 4)
      const leftPadPx = 68
      const rightPadPx = Math.min(280, Math.max(180, width * 0.22))
      const usableWidth = Math.max(320, width - leftPadPx - rightPadPx)
      const ppu = usableWidth / span
      const viewStart = bounds.min - leftPadPx / ppu
      return { viewStart, pixelsPerUnit: ppu, scrollY: 0 }
    },
    [],
  )

  const [viewport, setViewport] = useState<ViewportState>(() =>
    computeFitViewport(doc, typeof window !== 'undefined' ? window.innerWidth : 1200),
  )

  // Persist timelines to localStorage
  useEffect(() => {
    saveTimelines(timelines, activeId)
  }, [timelines, activeId])

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 2600)
    return () => clearTimeout(timer)
  }, [toast])

  const resetHistory = useCallback(() => {
    undoStackRef.current = []
    redoStackRef.current = []
  }, [])

  // Helper to update the active timeline document and record an undo snapshot
  const updateActiveDoc = useCallback(
    (updater: (prev: TimelineDocument) => TimelineDocument, recordUndo = true) => {
      setTimelines((prev) =>
        prev.map((rec) => {
          if (rec.id !== activeId) return rec
          const nextDoc = updater(rec.doc)
          if (recordUndo && nextDoc !== rec.doc) {
            undoStackRef.current = [...undoStackRef.current.slice(-(MAX_UNDO_STEPS - 1)), rec.doc]
            redoStackRef.current = []
          }
          return { ...rec, updatedAt: Date.now(), doc: nextDoc }
        }),
      )
    },
    [activeId],
  )

  const handleUndo = useCallback(() => {
    const previous = undoStackRef.current.pop()
    if (!previous) return
    setTimelines((prev) =>
      prev.map((rec) => {
        if (rec.id !== activeId) return rec
        redoStackRef.current = [...redoStackRef.current, rec.doc]
        return { ...rec, updatedAt: Date.now(), doc: previous }
      }),
    )
    setToast('Undid last change')
  }, [activeId])

  const handleRedo = useCallback(() => {
    const next = redoStackRef.current.pop()
    if (!next) return
    setTimelines((prev) =>
      prev.map((rec) => {
        if (rec.id !== activeId) return rec
        undoStackRef.current = [...undoStackRef.current, rec.doc]
        return { ...rec, updatedAt: Date.now(), doc: next }
      }),
    )
    setToast('Redid change')
  }, [activeId])

  const handleFitToView = useCallback(() => {
    setViewport(computeFitViewport(doc, canvasSizeRef.current.width))
  }, [computeFitViewport, doc])

  const handleContainerSizeChange = useCallback((width: number, height: number) => {
    canvasSizeRef.current = { width, height }
  }, [])

  const handleSelectTimeline = useCallback(
    (id: string) => {
      const target = timelines.find((t) => t.id === id)
      if (!target) return
      resetHistory()
      setActiveId(id)
      setSelectedItemId(null)
      setRevealedIds(new Set())
      setViewport(computeFitViewport(target.doc, canvasSizeRef.current.width))
    },
    [timelines, computeFitViewport, resetHistory],
  )

  const handleRenameTimeline = useCallback(
    (title: string) => {
      updateActiveDoc((prev) => ({ ...prev, title }), false)
    },
    [updateActiveDoc],
  )

  const handleCreateTimeline = useCallback(
    (newDoc: TimelineDocument) => {
      const rec: SavedTimeline = {
        id: createId('tl'),
        updatedAt: Date.now(),
        doc: newDoc,
      }
      resetHistory()
      setTimelines((prev) => [rec, ...prev])
      setActiveId(rec.id)
      setSelectedItemId(null)
      setRevealedIds(new Set())
      setViewport(computeFitViewport(newDoc, canvasSizeRef.current.width))
      setToast(`Created "${newDoc.title}"`)
    },
    [computeFitViewport, resetHistory],
  )

  const handleDeleteTimeline = useCallback(
    (id: string) => {
      setTimelines((prev) => {
        if (prev.length <= 1) return prev
        const next = prev.filter((t) => t.id !== id)
        if (id === activeId && next[0]) {
          resetHistory()
          setActiveId(next[0].id)
          setSelectedItemId(null)
          setViewport(computeFitViewport(next[0].doc, canvasSizeRef.current.width))
        }
        return next
      })
    },
    [activeId, computeFitViewport, resetHistory],
  )

  const handleToggleTrack = useCallback(
    (trackId: string) => {
      updateActiveDoc(
        (prev) => ({
          ...prev,
          tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, visible: !t.visible } : t)),
        }),
        false,
      )
    },
    [updateActiveDoc],
  )

  const handleAddTrack = useCallback(() => {
    const newId = createId('t')
    updateActiveDoc((prev) => {
      const nextColor = TRACK_COLOR_ORDER[prev.tracks.length % TRACK_COLOR_ORDER.length]
      return {
        ...prev,
        tracks: [
          ...prev.tracks,
          {
            id: newId,
            name: `Track ${prev.tracks.length + 1}`,
            color: nextColor,
            visible: true,
          },
        ],
      }
    })
    return newId
  }, [updateActiveDoc])

  const handleUpdateTrack = useCallback(
    (trackId: string, patch: Partial<TimelineTrack>) => {
      updateActiveDoc((prev) => ({
        ...prev,
        tracks: prev.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)),
      }))
    },
    [updateActiveDoc],
  )

  const handleDeleteTrack = useCallback(
    (trackId: string) => {
      updateActiveDoc((prev) => {
        if (prev.tracks.length <= 1) return prev
        return {
          ...prev,
          tracks: prev.tracks.filter((t) => t.id !== trackId),
          items: prev.items.filter((it) => it.trackId !== trackId),
        }
      })
      setSelectedItemId((curr) => {
        const selected = doc.items.find((i) => i.id === curr)
        return selected?.trackId === trackId ? null : curr
      })
      setToast('Track deleted (Cmd/Ctrl+Z to undo)')
    },
    [updateActiveDoc, doc.items],
  )

  const handleUpdateItem = useCallback(
    (itemId: string, patch: Partial<TimelineItem>) => {
      updateActiveDoc((prev) => ({
        ...prev,
        items: prev.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
      }))
    },
    [updateActiveDoc],
  )

  const handleDeleteItem = useCallback(
    (itemId: string) => {
      updateActiveDoc((prev) => ({
        ...prev,
        items: prev.items.filter((it) => it.id !== itemId),
      }))
      setSelectedItemId((curr) => (curr === itemId ? null : curr))
      setToast('Item deleted (Cmd/Ctrl+Z to undo)')
    },
    [updateActiveDoc],
  )

  const addItemAt = useCallback(
    (centerNum: number, trackId?: string) => {
      const targetTrack =
        doc.tracks.find((t) => t.id === trackId) ??
        doc.tracks.find((t) => t.visible) ??
        doc.tracks[0]
      if (!targetTrack) return

      const visibleSpan = canvasSizeRef.current.width / viewport.pixelsPerUnit
      const duration = adapter.defaultSpanDuration(visibleSpan)
      const step = adapter.snapStep(viewport.pixelsPerUnit)
      const snap = (v: number) => Math.round(v / step) * step
      const startNum = snap(centerNum - duration / 2)
      const endNum = Math.max(startNum + adapter.minSpanWidth(), snap(centerNum + duration / 2))

      const newItem: TimelineItem = {
        id: createId('i'),
        trackId: targetTrack.id,
        type: 'span',
        title: 'New Era',
        start: adapter.fromNumber(startNum),
        end: adapter.fromNumber(endNum),
        approxStart: false,
        approxEnd: false,
        summary: '',
        tags: [],
      }

      updateActiveDoc((prev) => ({
        ...prev,
        items: [...prev.items, newItem],
      }))
      setSelectedItemId(newItem.id)
    },
    [doc.tracks, viewport, adapter, updateActiveDoc],
  )

  const handleAddItem = useCallback(() => {
    const centerNum = viewport.viewStart + canvasSizeRef.current.width / 2 / viewport.pixelsPerUnit
    addItemAt(centerNum)
  }, [viewport, addItemAt])

  const handleZoomBy = useCallback((factor: number) => {
    const centerPx = canvasSizeRef.current.width / 2
    setViewport((prev) => {
      const nextPpu = Math.min(200, Math.max(0.05, prev.pixelsPerUnit * factor))
      const centerVal = prev.viewStart + centerPx / prev.pixelsPerUnit
      return {
        ...prev,
        pixelsPerUnit: nextPpu,
        viewStart: centerVal - centerPx / nextPpu,
      }
    })
  }, [])

  const handleReplaceDoc = useCallback(
    (nextDoc: TimelineDocument) => {
      updateActiveDoc(() => nextDoc)
      setSelectedItemId(null)
      setRevealedIds(new Set())
      setViewport(computeFitViewport(nextDoc, canvasSizeRef.current.width))
      setToast('Timeline updated from JSON')
    },
    [updateActiveDoc, computeFitViewport],
  )

  const handleMergeDoc = useCallback(
    (incoming: TimelineDocument) => {
      updateActiveDoc((prev) => {
        const trackMap = new Map<string, string>()
        const nextTracks = [...prev.tracks]

        for (const incTrack of incoming.tracks) {
          const existing = nextTracks.find(
            (t) => t.name.toLowerCase() === incTrack.name.toLowerCase(),
          )
          if (existing) {
            trackMap.set(incTrack.id, existing.id)
          } else {
            const newId = createId('t')
            trackMap.set(incTrack.id, newId)
            nextTracks.push({ ...incTrack, id: newId })
          }
        }

        const mergedItems = incoming.items.map((item) => ({
          ...item,
          id: createId('i'),
          trackId: trackMap.get(item.trackId) ?? nextTracks[0].id,
        }))

        return {
          ...prev,
          tracks: nextTracks,
          items: [...prev.items, ...mergedItems],
        }
      })
      setToast(`Merged ${incoming.items.length} items into timeline`)
    },
    [updateActiveDoc],
  )

  const handleToggleReveal = useCallback((itemId: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev)
      if (next.has(itemId)) {
        next.delete(itemId)
      } else {
        next.add(itemId)
      }
      return next
    })
  }, [])

  const handleRevealItem = useCallback((itemId: string) => {
    setRevealedIds((prev) => {
      if (prev.has(itemId)) return prev
      const next = new Set(prev)
      next.add(itemId)
      return next
    })
  }, [])

  // Keyboard shortcuts (Escape, Undo/Redo, Delete, Zoom)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      const isEditing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'

      if (e.key === 'Escape') {
        setNewModalOpen(false)
        setAiModalOpen(false)
        setShareModalOpen(false)
        setAboutModalOpen(false)
        setSelectedItemId(null)
        return
      }

      if (isEditing) return

      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) {
          handleRedo()
        } else {
          handleUndo()
        }
        return
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        handleRedo()
        return
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedItemId) {
        e.preventDefault()
        handleDeleteItem(selectedItemId)
      } else if (e.key === '=' || e.key === '+') {
        handleZoomBy(1.25)
      } else if (e.key === '-') {
        handleZoomBy(0.8)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedItemId, handleDeleteItem, handleZoomBy, handleUndo, handleRedo])

  const selectedItem = useMemo(
    () => doc.items.find((i) => i.id === selectedItemId) ?? null,
    [doc.items, selectedItemId],
  )

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#F8F9FA]">
      {/* Top Floating Chrome */}
      <TopBar
        timelines={timelines}
        activeId={activeId}
        doc={doc}
        onSelectTimeline={handleSelectTimeline}
        onRenameTimeline={handleRenameTimeline}
        onDeleteTimeline={handleDeleteTimeline}
        onOpenNewModal={() => setNewModalOpen(true)}
        onToggleTrack={handleToggleTrack}
        onAddTrack={handleAddTrack}
        onUpdateTrack={handleUpdateTrack}
        onDeleteTrack={handleDeleteTrack}
        onOpenAiModal={() => setAiModalOpen(true)}
        onOpenShareModal={() => setShareModalOpen(true)}
      />

      {/* Full-Viewport 2D Interactive Canvas */}
      <TimelineCanvas
        doc={doc}
        adapter={adapter}
        viewport={viewport}
        onViewportChange={setViewport}
        onContainerSizeChange={handleContainerSizeChange}
        selectedItemId={selectedItemId}
        onSelectItem={(item) => setSelectedItemId(item ? item.id : null)}
        onUpdateItem={handleUpdateItem}
        studyMode={studyMode}
        revealedIds={revealedIds}
        onToggleReveal={handleToggleReveal}
        onDoubleClickCanvas={addItemAt}
      />

      {/* Slide-over Floating Inspector Drawer */}
      <InspectorDrawer
        item={selectedItem}
        tracks={doc.tracks}
        scale={doc.scale}
        adapter={adapter}
        studyMode={studyMode}
        isRevealed={selectedItem ? revealedIds.has(selectedItem.id) : false}
        onReveal={handleRevealItem}
        onUpdate={handleUpdateItem}
        onDelete={handleDeleteItem}
        onClose={() => setSelectedItemId(null)}
      />

      {/* Bottom-Center Floating Pill Dock */}
      <FloatingDock
        onZoomIn={() => handleZoomBy(1.3)}
        onZoomOut={() => handleZoomBy(1 / 1.3)}
        onFitToView={handleFitToView}
        onAddItem={handleAddItem}
        studyMode={studyMode}
        onToggleStudyMode={() => {
          setStudyMode((s) => {
            if (!s) setRevealedIds(new Set())
            return !s
          })
        }}
        revealedCount={revealedIds.size}
        totalItems={doc.items.length}
        onResetReveals={() => setRevealedIds(new Set())}
        onOpenAbout={() => setAboutModalOpen(true)}
      />

      {/* One-time dismissible whisper hint */}
      {showHint && !toast && (
        <button
          type="button"
          onClick={() => {
            setShowHint(false)
            try {
              localStorage.setItem(HINT_STORAGE_KEY, '1')
            } catch {
              // ignore storage errors
            }
          }}
          className="floating-surface fixed bottom-[70px] left-1/2 z-20 -translate-x-1/2 rounded-full px-3.5 py-1 text-[11px] font-bold text-[#5F6368] transition hover:text-[#202124]"
        >
          Drag to pan • Scroll to zoom • Double-click to add an era{' '}
          <span className="ml-1 opacity-60">×</span>
        </button>
      )}

      {/* Modals */}
      <NewTimelineModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onCreate={handleCreateTimeline}
      />

      <AiJsonModal
        open={aiModalOpen}
        doc={doc}
        onClose={() => setAiModalOpen(false)}
        onReplace={handleReplaceDoc}
        onMerge={handleMergeDoc}
      />

      <ShareExportModal
        open={shareModalOpen}
        doc={doc}
        onClose={() => setShareModalOpen(false)}
        onImportDoc={handleCreateTimeline}
      />

      <AboutModal open={aboutModalOpen} onClose={() => setAboutModalOpen(false)} />

      {/* Subtle Toast Banner */}
      {toast && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#202124] px-4 py-2 text-xs font-extrabold text-white shadow-lg">
          {toast}
        </div>
      )}
    </main>
  )
}

export default App
