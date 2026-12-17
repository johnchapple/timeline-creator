import React, { useRef, useState } from 'react'
import { Check, Copy, Download, Link2, Upload, X } from 'lucide-react'
import { encodeTimelineToUrl } from '../lib/storage'
import { validateTimelineJSON } from '../lib/validation'
import type { TimelineDocument } from '../types/timeline'

interface ShareExportModalProps {
  open: boolean
  doc: TimelineDocument
  onClose: () => void
  onImportDoc: (doc: TimelineDocument) => void
}

export const ShareExportModal: React.FC<ShareExportModalProps> = ({
  open,
  doc,
  onClose,
  onImportDoc,
}) => {
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedJson, setCopiedJson] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  if (!open) return null

  const shareUrl = encodeTimelineToUrl(doc)

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(shareUrl)
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2200)
  }

  const handleCopyJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify(doc, null, 2))
    setCopiedJson(true)
    setTimeout(() => setCopiedJson(false), 2200)
  }

  const handleDownloadJson = () => {
    const slug = doc.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${slug || 'timeline'}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : ''
      const res = validateTimelineJSON(text)
      if (!res.ok) {
        setImportError(res.error)
      } else {
        setImportError(null)
        onImportDoc(res.doc)
        onClose()
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        id="share-export-modal"
        className="floating-surface w-full max-w-[500px] overflow-hidden rounded-[26px] bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4">
          <div>
            <h2 className="text-base font-extrabold tracking-tight text-[#202124]">
              Share &amp; Export
            </h2>
            <p className="text-xs font-medium text-[#5F6368]">
              Zero-backend sharing — everything lives in the URL or JSON file.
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

        <div className="space-y-4 px-6 py-5">
          {/* One-Click Share Link */}
          <div className="rounded-2xl border border-[#4285F4]/30 bg-[#E8F0FE]/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-[#174EA6]">Compressed Share Link</div>
                <p className="mt-0.5 text-[11px] text-[#174EA6]/80">
                  Encodes your entire timeline into the URL hash via lz-string.
                </p>
              </div>
              <button
                id="btn-copy-share-link"
                type="button"
                onClick={handleCopyLink}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#4285F4] px-4 py-2 text-xs font-extrabold text-white transition hover:brightness-95 active:scale-95"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    Copy Link
                  </>
                )}
              </button>
            </div>
            <div className="font-mono-tabular mt-2.5 truncate rounded-xl bg-white/85 px-3 py-1.5 text-[10.5px] text-[#5F6368]">
              {shareUrl}
            </div>
          </div>

          {/* Export / Import Grid */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-black/10 bg-[#F8F9FA] p-4 text-xs font-extrabold text-[#202124] transition hover:border-black/25 hover:bg-white"
            >
              <Download className="h-4 w-4 text-[#34A853]" />
              Download JSON
            </button>

            <button
              type="button"
              onClick={handleCopyJson}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-black/10 bg-[#F8F9FA] p-4 text-xs font-extrabold text-[#202124] transition hover:border-black/25 hover:bg-white"
            >
              {copiedJson ? (
                <Check className="h-4 w-4 text-[#34A853]" />
              ) : (
                <Copy className="h-4 w-4 text-[#4285F4]" />
              )}
              {copiedJson ? 'JSON Copied!' : 'Copy JSON'}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-black/10 bg-[#F8F9FA] p-4 text-xs font-extrabold text-[#202124] transition hover:border-black/25 hover:bg-white"
            >
              <Upload className="h-4 w-4 text-[#F9AB00]" />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileImport}
              className="hidden"
            />
          </div>

          {importError && (
            <div className="rounded-xl bg-[#FCE8E6] px-3 py-2 text-xs font-bold text-[#A50E0E]">
              {importError}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
