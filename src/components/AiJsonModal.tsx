import React, { useEffect, useMemo, useState } from 'react'
import { AlertCircle, Check, CheckCircle2, Copy, Merge, Replace, Sparkles, X } from 'lucide-react'
import { buildAIPromptForScale, validateTimelineJSON } from '../lib/validation'
import type { TimelineDocument } from '../types/timeline'

interface AiJsonModalProps {
  open: boolean
  doc: TimelineDocument
  onClose: () => void
  onReplace: (nextDoc: TimelineDocument) => void
  onMerge: (incomingDoc: TimelineDocument) => void
}

export const AiJsonModal: React.FC<AiJsonModalProps> = ({
  open,
  doc,
  onClose,
  onReplace,
  onMerge,
}) => {
  const [jsonText, setJsonText] = useState('')
  const [topicHint, setTopicHint] = useState('')
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  useEffect(() => {
    if (open) {
      setJsonText(JSON.stringify(doc, null, 2))
      setCopiedPrompt(false)
    }
  }, [open, doc])

  const validation = useMemo(() => validateTimelineJSON(jsonText), [jsonText])

  if (!open) return null

  const handleCopyPrompt = async () => {
    const prompt = buildAIPromptForScale(doc.scale, topicHint.trim() || '[YOUR TOPIC HERE]')
    await navigator.clipboard.writeText(prompt)
    setCopiedPrompt(true)
    setTimeout(() => setCopiedPrompt(false), 2200)
  }

  const canMerge = validation.ok && validation.doc.scale.type === doc.scale.type

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        id="ai-json-modal"
        className="floating-surface flex max-h-[86vh] w-full max-w-[740px] flex-col overflow-hidden rounded-[26px] bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#E8F0FE] text-[#4285F4]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-[#202124]">
                AI Prompt &amp; Live JSON
              </h2>
              <p className="text-xs font-medium text-[#5F6368]">
                Generate timeline JSON with any LLM, then paste below to replace or merge.
              </p>
            </div>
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

        {/* One-Click Copy AI Prompt Strip */}
        <div className="border-b border-black/[0.06] bg-[#F8F9FA] px-6 py-3.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={topicHint}
              onChange={(e) => setTopicHint(e.target.value)}
              placeholder={`Topic for AI prompt (active scale: ${doc.scale.type})...`}
              className="min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-3.5 py-2 text-xs font-bold text-[#202124] outline-none focus:border-[#4285F4]"
            />
            <button
              id="btn-copy-ai-prompt"
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#4285F4] px-4 py-2 text-xs font-extrabold text-white shadow-xs transition hover:brightness-95 active:scale-95"
            >
              {copiedPrompt ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Prompt Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy AI Prompt
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live JSON Editor */}
        <div className="flex min-h-0 flex-1 flex-col px-6 py-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#5F6368]">
              Timeline JSON (Schema v1)
            </span>
            {validation.ok ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-bold text-[#0D652D]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Valid • {validation.doc.tracks.length} tracks, {validation.doc.items.length} items
              </span>
            ) : (
              <span className="inline-flex max-w-[420px] items-center gap-1 truncate rounded-full bg-[#FCE8E6] px-2.5 py-0.5 text-[11px] font-bold text-[#A50E0E]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{validation.error}</span>
              </span>
            )}
          </div>

          <textarea
            id="ai-json-textarea"
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            spellCheck={false}
            className="font-mono-tabular min-h-[300px] flex-1 resize-none rounded-2xl border border-black/12 bg-[#F8F9FA] p-4 text-xs leading-relaxed text-[#202124] outline-none focus:border-[#202124] focus:bg-white"
          />
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] px-6 py-3.5">
          <button
            type="button"
            onClick={() => setJsonText(JSON.stringify(doc, null, 2))}
            className="rounded-full px-3 py-1.5 text-xs font-bold text-[#5F6368] hover:bg-black/5 hover:text-[#202124]"
          >
            Reset to Current
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canMerge}
              title={
                canMerge
                  ? 'Merge tracks and items into active timeline'
                  : 'Merge requires valid JSON with the same scale type'
              }
              onClick={() => {
                if (validation.ok) {
                  onMerge(validation.doc)
                  onClose()
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 py-2 text-xs font-extrabold text-[#202124] transition hover:bg-black/[0.04] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Merge className="h-3.5 w-3.5" />
              Merge Into Current
            </button>

            <button
              id="btn-apply-json"
              type="button"
              disabled={!validation.ok}
              onClick={() => {
                if (validation.ok) {
                  onReplace(validation.doc)
                  onClose()
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#202124] px-5 py-2 text-xs font-extrabold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Replace className="h-3.5 w-3.5" />
              Replace Timeline
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
