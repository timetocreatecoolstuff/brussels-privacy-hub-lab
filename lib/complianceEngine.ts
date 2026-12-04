import type { ContextInputs, RuleShift, RuleShiftChange } from '@/src/types'

export interface ComplianceEvaluation {
  riskLevel: 'Low' | 'Moderate' | 'Elevated' | 'Critical'
  tensions: string[]
  parajudicaPredicates: string[]
  recommendedToggleTip: string
}

const FIELD_LABELS: Record<keyof ContextInputs, string> = {
  data_source: 'Data Source',
  label_and_lifecycle: 'Label & Lifecycle',
  processing_purpose: 'Processing Purpose',
  system_architecture: 'System Architecture',
  querying_role: 'Querying Role',
}

export function evaluateComplianceContext(ctx: ContextInputs): ComplianceEvaluation {
  const tensions: string[] = []
  const predicates: string[] = []
  let score = 1

  // 1. Retention vs. minimization conflict
  if (
    ctx.processing_purpose === 'Tax & Audit (10-Year Mandate)' &&
    ctx.label_and_lifecycle === 'Active (Personal Data)'
  ) {
    score += 2
    tensions.push(
      '10-year tax/audit statutory retention mandate collides with GDPR Art. 5(1)(e) storage limitation because records remain in an Active personal-data store rather than segregated Archived audit storage.',
    )
    predicates.push('lifecycle_state(record, active_personal_data)', 'statutory_mandate(record, tax_10y)')
  } else if (
    ctx.processing_purpose === 'Tax & Audit (10-Year Mandate)' &&
    ctx.label_and_lifecycle === 'Archived (Audit Record)'
  ) {
    tensions.push(
      'Statutory 10-year audit hold is legally reconciled with GDPR Art. 5(1)(e) / Art. 17(3)(b) only if access is restricted to audit roles and operational processing is blocked.',
    )
    predicates.push('lifecycle_state(record, archived_audit)', 'access_restricted(audit_only)')
  } else if (ctx.processing_purpose === 'GDPR Minimization (5-Year Limit)') {
    tensions.push(
      'GDPR Art. 5(1)(e) 5-year storage ceiling requires automated purge/anonymization unless an explicit tax or AML legal-hold flag overrides deletion.',
    )
    predicates.push('retention_ceiling(record, 5y)', 'legal_hold_override(record)')
  }

  // 2. Unlabelled raw data & ISO 20022 formatting
  if (ctx.label_and_lifecycle === 'Unlabelled Raw Data') {
    score += 2
    tensions.push(
      'Unlabelled raw data prevents automated retention enforcement, purpose binding, and access filtering—breaking accountability under GDPR Art. 5(2).',
    )
    predicates.push('metadata_labelled(record, false)')
  }

  if (ctx.data_source === 'Payment Logs (ISO 20022)') {
    if (ctx.label_and_lifecycle === 'Unlabelled Raw Data' || ctx.system_architecture === 'Cross-System Sync') {
      score += 1
      tensions.push(
        'ISO 20022 / SWIFT AML screening requires structured <PstlAdr> elements (<StrtNm>, <PstCd>, <TwnNm>, <Ctry>); unlabelled free-text addresses cause cross-system schema validation failures.',
      )
      predicates.push('schema_valid(iso20022_pstl_adr)', 'aml_traceable(payment)')
    }
  }

  // 3. Multi-source join & secondary-purpose risks
  if (ctx.data_source === 'Multi-Source Join (Emails + Payments)') {
    score += 2
    tensions.push(
      'Joining Emails with ISO 20022 Payment Logs creates cross-context re-identification and secondary-purpose drift under GDPR Art. 5(1)(b) and Art. 6(4).',
    )
    predicates.push('joined_sources(emails, iso20022_payments)', 'compatibility_test_art6_4(required)')
  }

  // 4. Local LLM governance & architecture boundary
  if (ctx.system_architecture === 'Local Ollama (Internal Server)') {
    score += 1
    tensions.push(
      'Running Ollama locally avoids external cloud transfer (Schrems II / third-party processor risk) but does NOT remove GDPR purpose limitation, table-level RBAC, or output leakage risks.',
    )
    predicates.push('model_deployment(on_prem_ollama)', 'external_transfer(false)')
  } else if (ctx.system_architecture === 'Cross-System Sync') {
    score += 1
    tensions.push(
      'Cross-System Sync replicates personal attributes across boundaries, requiring lineage tracking and synchronized deletion/retention propagation.',
    )
    predicates.push('cross_system_replication(true)')
  }

  if (ctx.processing_purpose === 'Internal AI Retrieval / Tuning') {
    score += 1
    tensions.push(
      'Repurposing operational or audit records for Internal AI Retrieval / Tuning requires a distinct legal basis and RAG access-control enforcement (GDPR Art. 5(1)(b), Art. 25).',
    )
    predicates.push('ai_purpose(retrieval_or_tuning)')
  }

  // 5. Querying role mismatch
  if (ctx.querying_role === 'Junior Analyst') {
    score += 1
    tensions.push(
      'Junior Analyst lacks heightened statutory clearance; exposing full personal or unredacted audit payloads violates data minimization and least-privilege access (GDPR Art. 32).',
    )
    predicates.push('role(junior_analyst)', 'rbac_clearance(restricted)')
  } else if (ctx.querying_role === 'External Auditor') {
    tensions.push(
      'External Auditor access must be strictly scoped to Archived audit evidence under NDA/DPA and blocked from general AI tuning or live CRM exploration.',
    )
    predicates.push('role(external_auditor)', 'audit_scope_bound(true)')
  } else {
    predicates.push('role(compliance_officer)')
  }

  const riskLevel: ComplianceEvaluation['riskLevel'] =
    score >= 6 ? 'Critical' : score >= 4 ? 'Elevated' : score >= 2 ? 'Moderate' : 'Low'

  let recommendedToggleTip =
    'Try toggling **Label & Lifecycle** between `Active (Personal Data)` and `Archived (Audit Record)` to see how segregating audit records resolves the retention conflict.'
  if (ctx.data_source === 'Payment Logs (ISO 20022)' && ctx.label_and_lifecycle === 'Unlabelled Raw Data') {
    recommendedToggleTip =
      'Try switching **Label & Lifecycle** to `Archived (Audit Record)` or changing **Data Source** to `Multi-Source Join (Emails + Payments)` to observe how schema structure and joins change risk.'
  } else if (ctx.system_architecture === 'Local Ollama (Internal Server)') {
    recommendedToggleTip =
      'Try flipping **Querying Role** between `Junior Analyst` and `Compliance Officer` or switching **Data Source** to `Multi-Source Join (Emails + Payments)` to test local LLM RBAC boundaries.'
  } else if (ctx.data_source === 'Multi-Source Join (Emails + Payments)') {
    recommendedToggleTip =
      'Try switching **Data Source** back to `Emails` or changing **Processing Purpose** to `GDPR Minimization (5-Year Limit)` to isolate single-system vs. joined risk.'
  }

  return {
    riskLevel,
    tensions,
    parajudicaPredicates: Array.from(new Set(predicates)),
    recommendedToggleTip,
  }
}

export function computeRuleShift(prev: ContextInputs | null | undefined, next: ContextInputs): RuleShift | null {
  if (!prev) return null
  const changes: RuleShiftChange[] = []
  const keys = Object.keys(FIELD_LABELS) as (keyof ContextInputs)[]

  for (const key of keys) {
    if (prev[key] !== next[key]) {
      changes.push({
        field: key,
        label: FIELD_LABELS[key],
        before: prev[key],
        after: next[key],
      })
    }
  }

  if (changes.length === 0) return null

  const evalNext = evaluateComplianceContext(next)
  const tensionSummary =
    evalNext.tensions[0] ??
    `Shifted ${changes.map((c) => c.label).join(', ')} — risk posture is now ${evalNext.riskLevel}.`

  return { changes, tensionSummary }
}

export function buildSyntheticRawRecord(ctx: ContextInputs): {
  format: 'json' | 'xml' | 'sql'
  title: string
  payload: string
} {
  const retentionFlag =
    ctx.processing_purpose === 'Tax & Audit (10-Year Mandate)'
      ? 'RETAIN_10Y_STATUTORY_HOLD'
      : ctx.processing_purpose === 'GDPR Minimization (5-Year Limit)'
        ? 'PURGE_OR_ANONYMIZE_AT_5Y'
        : 'BLOCKED_PENDING_AI_PURPOSE_CHECK'

  const sensitivityLabel =
    ctx.label_and_lifecycle === 'Active (Personal Data)'
      ? 'PII_ACTIVE_OPERATIONAL'
      : ctx.label_and_lifecycle === 'Archived (Audit Record)'
        ? 'IMMUTABLE_AUDIT_ARCHIVE'
        : 'UNLABELLED_UNCLASSIFIED_RAW'

  const accessScope =
    ctx.querying_role === 'Compliance Officer'
      ? 'FULL_POLICY_OVERSIGHT'
      : ctx.querying_role === 'External Auditor'
        ? 'SCOPED_AUDIT_EVIDENCE_ONLY'
        : 'LEAST_PRIVILEGE_REDACTED_VIEW'

  if (ctx.data_source === 'Payment Logs (ISO 20022)') {
    const isUnlabelled = ctx.label_and_lifecycle === 'Unlabelled Raw Data'
    const addressBlock = isUnlabelled
      ? `    <!-- WARNING: Unlabelled legacy unstructured line fails ISO 20022 schema validation -->
    <PstlAdr>
      <AdrLine>Pleinlaan 2 1050 Brussels Belgium</AdrLine>
    </PstlAdr>`
      : `    <PstlAdr>
      <StrtNm>Pleinlaan 2</StrtNm>
      <PstCd>1050</PstCd>
      <TwnNm>Brussels</TwnNm>
      <Ctry>BE</Ctry>
    </PstlAdr>`

    return {
      format: 'xml',
      title: 'ISO 20022 pacs.008 Payment Record (Synthetic)',
      payload: `<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.008.001.10">
  <FIToFICstmrCdtTrf>
    <GrpHdr>
      <MsgId>BPH-TX-2026-009412</MsgId>
      <RetentionFlag>${retentionFlag}</RetentionFlag>
      <SensitivityLabel>${sensitivityLabel}</SensitivityLabel>
      <ArchitectureBoundary>${ctx.system_architecture}</ArchitectureBoundary>
      <AccessScope>${accessScope}</AccessScope>
    </GrpHdr>
    <Dbtr>
      <Nm>Jan Peeters</Nm>
${addressBlock}
    </Dbtr>
  </FIToFICstmrCdtTrf>
</Document>`,
    }
  }

  if (ctx.data_source === 'Multi-Source Join (Emails + Payments)') {
    return {
      format: 'sql',
      title: 'Cross-System Join Payload (Emails + ISO 20022 Payments)',
      payload: `-- Synthetic Materialized View (High Re-Identification Surface)
SELECT
  e.thread_id,
  e.sender_email,
  e.subject_summary,
  p.iban_masked,
  p.tx_amount_eur,
  p.iso_country_code,
  '${retentionFlag}' AS retention_flag,
  '${sensitivityLabel}' AS sensitivity_label,
  '${ctx.processing_purpose}' AS purpose_tag,
  '${ctx.system_architecture}' AS architecture_boundary,
  '${accessScope}' AS access_scope
FROM bank_emails e
INNER JOIN iso20022_payments p
  ON e.customer_ref = p.debtor_ref
WHERE e.lifecycle_state = '${ctx.label_and_lifecycle}';`,
    }
  }

  if (ctx.data_source === 'Client CRM') {
    return {
      format: 'json',
      title: 'Client CRM Profile Record (Synthetic)',
      payload: JSON.stringify(
        {
          record_id: 'crm_cust_84920',
          full_name: 'Sofie De Vries',
          jurisdiction: 'BE / EU',
          kyc_tier: 'Retail Banking',
          retention_flag: retentionFlag,
          sensitivity_label: sensitivityLabel,
          purpose_tag: ctx.processing_purpose,
          architecture_boundary: ctx.system_architecture,
          access_scope: accessScope,
          ollama_rag_eligible:
            ctx.system_architecture === 'Local Ollama (Internal Server)' &&
            ctx.querying_role === 'Compliance Officer' &&
            ctx.label_and_lifecycle !== 'Unlabelled Raw Data',
        },
        null,
        2,
      ),
    }
  }

  return {
    format: 'json',
    title: 'Banking Email Metadata Record (Synthetic)',
    payload: JSON.stringify(
      {
        message_id: 'msg_bph_2026_4418',
        mailbox: 'retail-advisory@example-bank.eu',
        created_year: 2019,
        age_years: 7,
        contains_personal_data: ctx.label_and_lifecycle !== 'Archived (Audit Record)',
        retention_flag: retentionFlag,
        sensitivity_label: sensitivityLabel,
        purpose_tag: ctx.processing_purpose,
        architecture_boundary: ctx.system_architecture,
        access_scope: accessScope,
      },
      null,
      2,
    ),
  }
}

export function buildFallbackComplianceReply(
  question: string,
  ctx: ContextInputs,
  evaluation: ComplianceEvaluation,
  ruleShift: RuleShift | null,
): string {
  const shiftNote = ruleShift
    ? `Following your context shift (${ruleShift.changes.map((c) => `${c.label}: ${c.before} -> ${c.after}`).join('; ')}), the compliance risk is **${evaluation.riskLevel}**.`
    : `Under the active configuration, the compliance risk posture is **${evaluation.riskLevel}**.`

  const tensionsBullets = evaluation.tensions.map((t) => `- ${t}`).join('\n')
  const predicatesText = evaluation.parajudicaPredicates.map((p) => `\`${p}\``).join(', ')

  return `**1. Direct Assessment**
${shiftNote} Evaluating "${question.slice(0, 140)}" against \`${ctx.data_source}\` (\`${ctx.label_and_lifecycle}\`) for \`${ctx.processing_purpose}\` via \`${ctx.system_architecture}\` queried by \`${ctx.querying_role}\` shows that compliance cannot be treated as a single static yes/no rule without resolving metadata labels and system boundaries first.

**2. Active Regulatory & Data Tension**
${tensionsBullets}

**3. What Changes If You Flip One Variable**
- ${evaluation.recommendedToggleTip}

**4. Bridge to Parajudica**
Before formalizing automated compliance rules in Parajudica, you must encode exact data-state predicates (${predicatesText}) rather than abstract statutory clauses alone.

*(Generated via the deterministic compliance pre-evaluator fallback while the live Gemini API quota recovers.)*`
}
