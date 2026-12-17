import React from 'react'
import { Keyboard, Lock, Sparkles, X } from 'lucide-react'

interface AboutModalProps {
  open: boolean
  onClose: () => void
}

const SHORTCUTS = [
  { keys: 'Drag canvas', desc: 'Pan horizontally or vertically' },
  { keys: 'Scroll / Pinch', desc: 'Zoom in or out around cursor' },
  { keys: 'Double-click', desc: 'Create a new era at that point in time' },
  { keys: 'Drag pill / edge', desc: 'Move an item or resize its duration' },
  { keys: 'Cmd / Ctrl + Z', desc: 'Undo last change (Shift+Z to redo)' },
  { keys: 'Delete', desc: 'Remove the selected item' },
]

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        id="about-modal"
        className="floating-surface w-full max-w-[480px] overflow-hidden rounded-[26px] bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4">
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-[#202124]">
              About Spanline
            </h2>
            <p className="text-xs font-medium text-[#5F6368]">
              Free multi-track visual timeline maker
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close about dialog"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#5F6368] hover:bg-black/5 hover:text-[#202124]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          {/* Privacy & Free Trust Banner */}
          <div className="flex items-start gap-3 rounded-2xl border border-[#34A853]/25 bg-[#E6F4EA]/60 p-3.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#0D652D]" />
            <div className="text-xs leading-relaxed text-[#0D652D]">
              <span className="font-extrabold">100% free &amp; private.</span> No account, no
              server, no tracking. Your timelines stay in your browser and can be exported as JSON
              or shared via compressed URL links.
            </div>
          </div>

          {/* AI-Native Callout */}
          <div className="flex items-start gap-3 rounded-2xl border border-[#4285F4]/25 bg-[#E8F0FE]/60 p-3.5">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#174EA6]" />
            <div className="text-xs leading-relaxed text-[#174EA6]">
              <span className="font-extrabold">Built for AI workflows.</span> Click{' '}
              <strong>AI JSON</strong> to copy a prompt tailored to your active scale, or point any
              LLM to <code className="font-mono-tabular font-semibold">/llms.txt</code> for the
              schema.
            </div>
          </div>

          {/* Quick Controls */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
              <Keyboard className="h-3.5 w-3.5" />
              Controls &amp; Shortcuts
            </div>
            <div className="divide-y divide-black/[0.05] rounded-2xl border border-black/[0.07] bg-[#F8F9FA]">
              {SHORTCUTS.map((s) => (
                <div key={s.keys} className="flex items-center justify-between gap-3 px-3.5 py-2">
                  <span className="font-mono-tabular rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-[#202124] ring-1 ring-black/10">
                    {s.keys}
                  </span>
                  <span className="text-right text-xs font-medium text-[#5F6368]">{s.desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
