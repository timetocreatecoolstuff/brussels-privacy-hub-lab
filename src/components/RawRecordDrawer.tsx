'use client'

import { X } from 'lucide-react'
import { buildSyntheticRawRecord, evaluateComplianceContext } from '@/lib/complianceEngine'
import type { ContextInputs, RuleShift } from '@/src/types'

interface RawRecordDrawerProps {
  open: boolean
  onClose: () => void
  contextInputs: ContextInputs
}

export function RawRecordDrawer({ open, onClose, contextInputs }: RawRecordDrawerProps) {
  if (!open) return null

  const record = buildSyntheticRawRecord(contextInputs)
  const evaluation = evaluateComplianceContext(contextInputs)

  return (
    <div className="border-b border-border bg-background/85 px-4 py-3.5 backdrop-blur-md md:px-6">
      <div className="flex items-start justify-between gap-4 pb-2.5">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-foreground">{record.title}</span>
            <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted-foreground">
              {record.format}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Live synthetic payload: flags update automatically when you change the 5 context controls above.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close raw data drawer"
          className="rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <pre className="max-h-56 overflow-auto rounded-xl border border-border bg-primary/4 p-3 font-mono text-xs leading-relaxed text-foreground lg:col-span-2">
          <code>{record.payload}</code>
        </pre>

        <div className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card/90 p-3 text-xs">
          <div>
            <p className="font-semibold text-foreground">Pre-Parajudica Predicates</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {evaluation.parajudicaPredicates.map((pred) => (
                <code
                  key={pred}
                  className="rounded-md border border-border bg-secondary/70 px-1.5 py-0.5 font-mono text-[11px] text-foreground"
                >
                  {pred}
                </code>
              ))}
            </div>
          </div>
          <div className="border-t border-border pt-2">
            <p className="font-semibold text-foreground">Primary Active Tension</p>
            <p className="mt-1 leading-relaxed text-muted-foreground">
              {evaluation.tensions[0] ?? 'No direct conflict detected under current constraints.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function RuleShiftBadge({ shift, compact = false }: { shift: RuleShift; compact?: boolean }) {
  return (
    <div
      className={`rounded-xl border border-accent/35 bg-accent/8 px-3.5 py-2.5 text-xs ${
        compact ? 'mb-2' : 'mx-4 mt-3 md:mx-6'
      }`}
    >
      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-accent">
        <span>Before vs. After Rule Shift</span>
        <span className="text-muted-foreground">·</span>
        <span className="font-normal text-foreground">
          {shift.changes.map((c, idx) => (
            <span key={c.field}>
              {idx > 0 ? ', ' : ''}
              <strong>{c.label}</strong>: <span className="line-through opacity-65">{c.before}</span> →{' '}
              <span className="font-semibold text-accent">{c.after}</span>
            </span>
          ))}
        </span>
      </div>
      <p className="mt-1 leading-relaxed text-foreground/85">{shift.tensionSummary}</p>
    </div>
  )
}
