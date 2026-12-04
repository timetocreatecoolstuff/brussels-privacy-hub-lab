'use client'

import { Code2, GitCompareArrows, ShieldAlert } from 'lucide-react'
import { evaluateComplianceContext } from '@/lib/complianceEngine'
import {
  DATA_SOURCES,
  LIFECYCLE_LABELS,
  PROCESSING_PURPOSES,
  QUERYING_ROLES,
  SYSTEM_ARCHITECTURES,
  type ContextInputs,
  type RuleShift,
} from '@/src/types'

interface ContextControlBarProps {
  value: ContextInputs
  onChange: (next: ContextInputs) => void
  rawDrawerOpen: boolean
  onToggleRawDrawer: () => void
  pendingShift: RuleShift | null
  showShiftDrawer: boolean
  onToggleShiftDrawer: () => void
}

const selectClass =
  'h-8 w-full rounded-lg border border-input bg-background/80 px-2.5 text-xs font-medium text-foreground outline-none transition-colors focus:border-accent'

export function ContextControlBar({
  value,
  onChange,
  rawDrawerOpen,
  onToggleRawDrawer,
  pendingShift,
  showShiftDrawer,
  onToggleShiftDrawer,
}: ContextControlBarProps) {
  const evaluation = evaluateComplianceContext(value)

  const riskBadgeClass =
    evaluation.riskLevel === 'Critical'
      ? 'border-destructive/35 bg-destructive/10 text-destructive'
      : evaluation.riskLevel === 'Elevated'
        ? 'border-accent/40 bg-accent/12 text-accent'
        : 'border-primary/25 bg-primary/8 text-primary'

  const update = <K extends keyof ContextInputs>(key: K, nextVal: ContextInputs[K]) => {
    onChange({ ...value, [key]: nextVal })
  }

  return (
    <div className="glass border-b border-border px-4 py-3 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Simulation Context Controls
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${riskBadgeClass}`}
          >
            <ShieldAlert className="size-3" />
            {evaluation.riskLevel} Risk ({evaluation.tensions.length}{' '}
            {evaluation.tensions.length === 1 ? 'tension' : 'tensions'})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleRawDrawer}
            aria-expanded={rawDrawerOpen}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
              rawDrawerOpen
                ? 'border-accent bg-accent text-accent-foreground'
                : 'border-border bg-background/70 text-foreground hover:border-accent hover:text-accent'
            }`}
          >
            <Code2 className="size-3.5" />
            Inspect Raw Data Record
          </button>

          <button
            type="button"
            onClick={onToggleShiftDrawer}
            aria-expanded={showShiftDrawer}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
              showShiftDrawer || pendingShift
                ? 'border-accent/50 bg-accent/10 text-accent'
                : 'border-border bg-background/70 text-muted-foreground hover:border-accent hover:text-foreground'
            }`}
          >
            <GitCompareArrows className="size-3.5" />
            Before vs. After Rule Shift
            {pendingShift ? ` (${pendingShift.changes.length})` : ''}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted-foreground">Data Source</span>
          <select
            value={value.data_source}
            onChange={(e) => update('data_source', e.target.value as ContextInputs['data_source'])}
            className={selectClass}
          >
            {DATA_SOURCES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted-foreground">Label &amp; Lifecycle</span>
          <select
            value={value.label_and_lifecycle}
            onChange={(e) => update('label_and_lifecycle', e.target.value as ContextInputs['label_and_lifecycle'])}
            className={selectClass}
          >
            {LIFECYCLE_LABELS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted-foreground">Processing Purpose</span>
          <select
            value={value.processing_purpose}
            onChange={(e) => update('processing_purpose', e.target.value as ContextInputs['processing_purpose'])}
            className={selectClass}
          >
            {PROCESSING_PURPOSES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted-foreground">System Architecture</span>
          <select
            value={value.system_architecture}
            onChange={(e) => update('system_architecture', e.target.value as ContextInputs['system_architecture'])}
            className={selectClass}
          >
            {SYSTEM_ARCHITECTURES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-muted-foreground">Querying Role</span>
          <select
            value={value.querying_role}
            onChange={(e) => update('querying_role', e.target.value as ContextInputs['querying_role'])}
            className={selectClass}
          >
            {QUERYING_ROLES.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  )
}
