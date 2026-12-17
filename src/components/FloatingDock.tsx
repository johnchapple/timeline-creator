import React from 'react'
import { GraduationCap, HelpCircle, Maximize2, Plus, ZoomIn, ZoomOut } from 'lucide-react'

interface FloatingDockProps {
  onZoomIn: () => void
  onZoomOut: () => void
  onFitToView: () => void
  onAddItem: () => void
  studyMode: boolean
  onToggleStudyMode: () => void
  revealedCount: number
  totalItems: number
  onResetReveals: () => void
  onOpenAbout: () => void
}

export const FloatingDock: React.FC<FloatingDockProps> = ({
  onZoomIn,
  onZoomOut,
  onFitToView,
  onAddItem,
  studyMode,
  onToggleStudyMode,
  revealedCount,
  totalItems,
  onResetReveals,
  onOpenAbout,
}) => {
  return (
    <div
      id="bottom-dock"
      className="floating-surface fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full px-2 py-1.5"
    >
      <button
        id="btn-zoom-out"
        type="button"
        onClick={onZoomOut}
        title="Zoom out"
        aria-label="Zoom out"
        className="flex h-9 w-9 items-center justify-center rounded-full text-[#202124] transition hover:bg-black/[0.06] active:scale-95"
      >
        <ZoomOut className="h-4 w-4" />
      </button>

      <button
        id="btn-zoom-in"
        type="button"
        onClick={onZoomIn}
        title="Zoom in"
        aria-label="Zoom in"
        className="flex h-9 w-9 items-center justify-center rounded-full text-[#202124] transition hover:bg-black/[0.06] active:scale-95"
      >
        <ZoomIn className="h-4 w-4" />
      </button>

      <button
        id="btn-fit-view"
        type="button"
        onClick={onFitToView}
        title="Fit timeline to view"
        className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold text-[#202124] transition hover:bg-black/[0.06] active:scale-95"
      >
        <Maximize2 className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Fit</span>
      </button>

      <div className="mx-1 h-5 w-[1.5px] bg-black/10" />

      <button
        id="btn-add-item"
        type="button"
        onClick={onAddItem}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#202124] px-4 text-xs font-extrabold text-white shadow-xs transition hover:bg-black active:scale-95"
      >
        <Plus className="h-4 w-4 stroke-[2.5]" />
        <span>Add Item</span>
      </button>

      <div className="mx-1 h-5 w-[1.5px] bg-black/10" />

      <button
        id="btn-study-mode"
        type="button"
        onClick={onToggleStudyMode}
        className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold transition active:scale-95 ${
          studyMode
            ? 'bg-[#FEF7E0] text-[#9A5B00] ring-1 ring-[#F9AB00]'
            : 'text-[#202124] hover:bg-black/[0.06]'
        }`}
      >
        <GraduationCap className="h-4 w-4" />
        <span>Study</span>
        {studyMode && (
          <span className="font-mono-tabular ml-0.5 rounded-full bg-[#F9AB00]/20 px-1.5 py-0.5 text-[10px]">
            {revealedCount}/{totalItems}
          </span>
        )}
      </button>

      {studyMode && revealedCount > 0 && (
        <button
          type="button"
          onClick={onResetReveals}
          className="rounded-full px-2.5 py-1 text-[11px] font-bold text-[#5F6368] transition hover:bg-black/[0.06] hover:text-[#202124]"
        >
          Hide All
        </button>
      )}

      <button
        id="btn-about"
        type="button"
        onClick={onOpenAbout}
        title="About Spanline & shortcuts"
        aria-label="About Spanline and shortcuts"
        className="flex h-9 w-9 items-center justify-center rounded-full text-[#5F6368] transition hover:bg-black/[0.06] hover:text-[#202124] active:scale-95"
      >
        <HelpCircle className="h-4 w-4" />
      </button>
    </div>
  )
}
