export const DATA_SOURCES = [
  'Emails',
  'Payment Logs (ISO 20022)',
  'Client CRM',
  'Multi-Source Join (Emails + Payments)',
] as const

export const LIFECYCLE_LABELS = [
  'Active (Personal Data)',
  'Archived (Audit Record)',
  'Unlabelled Raw Data',
] as const

export const PROCESSING_PURPOSES = [
  'Tax & Audit (10-Year Mandate)',
  'GDPR Minimization (5-Year Limit)',
  'Internal AI Retrieval / Tuning',
] as const

export const SYSTEM_ARCHITECTURES = [
  'Local Ollama (Internal Server)',
  'Cross-System Sync',
  'Standard Isolated DB',
] as const

export const QUERYING_ROLES = [
  'Compliance Officer',
  'Junior Analyst',
  'External Auditor',
] as const

export type DataSource = (typeof DATA_SOURCES)[number]
export type LifecycleLabel = (typeof LIFECYCLE_LABELS)[number]
export type ProcessingPurpose = (typeof PROCESSING_PURPOSES)[number]
export type SystemArchitecture = (typeof SYSTEM_ARCHITECTURES)[number]
export type QueryingRole = (typeof QUERYING_ROLES)[number]

export interface ContextInputs {
  data_source: DataSource
  label_and_lifecycle: LifecycleLabel
  processing_purpose: ProcessingPurpose
  system_architecture: SystemArchitecture
  querying_role: QueryingRole
}

export const DEFAULT_CONTEXT_INPUTS: ContextInputs = {
  data_source: 'Emails',
  label_and_lifecycle: 'Active (Personal Data)',
  processing_purpose: 'Tax & Audit (10-Year Mandate)',
  system_architecture: 'Standard Isolated DB',
  querying_role: 'Compliance Officer',
}

export interface Session {
  id: string
  name: string
  email: string
}

export interface RuleShiftChange {
  field: keyof ContextInputs
  label: string
  before: string
  after: string
}

export interface RuleShift {
  changes: RuleShiftChange[]
  tensionSummary: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  context_inputs?: ContextInputs | null
  rule_shift?: RuleShift | null
  model_used?: string | null
  created_at?: string
}

export interface ChatSession {
  id: string
  title: string
  active_preset: string | null
  context_inputs: ContextInputs
  created_at: string
  updated_at: string
  message_count?: number
}

export interface ScenarioPreset {
  id: string
  title: string
  subtitle: string
  starter_question: string
  default_context: ContextInputs
  sort_order: number
}

export const FALLBACK_PRESETS: ScenarioPreset[] = [
  {
    id: 'retention-conflict',
    title: 'Retention Conflict (Banking Emails)',
    subtitle: '10-year tax/audit mandate vs. GDPR Art. 5(1)(e) 5-year storage limitation.',
    starter_question:
      'A bank keeps customer correspondence in active email folders for 8 years to satisfy tax inspections. Under these settings, is retention compliant, and what shifts if we reclassify the emails as Archived (Audit Record) or change the purpose?',
    default_context: {
      data_source: 'Emails',
      label_and_lifecycle: 'Active (Personal Data)',
      processing_purpose: 'Tax & Audit (10-Year Mandate)',
      system_architecture: 'Standard Isolated DB',
      querying_role: 'Compliance Officer',
    },
    sort_order: 1,
  },
  {
    id: 'iso-20022-formatting',
    title: 'Cross-System Formatting (ISO 20022)',
    subtitle: 'Translating AML obligations into strict <PstlAdr> XML schema fields.',
    starter_question:
      'Our legacy payment export leaves street and country fields unlabelled in a free-text line. Why does this break ISO 20022 / SWIFT compliance across systems, and how must structured <PstlAdr> elements be enforced?',
    default_context: {
      data_source: 'Payment Logs (ISO 20022)',
      label_and_lifecycle: 'Unlabelled Raw Data',
      processing_purpose: 'Tax & Audit (10-Year Mandate)',
      system_architecture: 'Cross-System Sync',
      querying_role: 'Compliance Officer',
    },
    sort_order: 2,
  },
  {
    id: 'local-llm-governance',
    title: 'Local LLM Governance (Ollama)',
    subtitle: 'Why on-premise AI still carries access, scope, and purpose risk.',
    starter_question:
      'If we deploy an open-weights model on an internal Ollama server with zero external cloud calls, do GDPR and data governance obligations disappear for a Junior Analyst querying Client CRM records?',
    default_context: {
      data_source: 'Client CRM',
      label_and_lifecycle: 'Active (Personal Data)',
      processing_purpose: 'Internal AI Retrieval / Tuning',
      system_architecture: 'Local Ollama (Internal Server)',
      querying_role: 'Junior Analyst',
    },
    sort_order: 3,
  },
  {
    id: 'multi-source-linking',
    title: 'Multi-Source Data Linking',
    subtitle: 'Re-identification and secondary-purpose risk when joining emails + payments.',
    starter_question:
      'What new compliance and re-identification risks arise when we join banking Email Logs with ISO 20022 Payment Logs for internal AI retrieval, even if individual tables looked low-risk on their own?',
    default_context: {
      data_source: 'Multi-Source Join (Emails + Payments)',
      label_and_lifecycle: 'Active (Personal Data)',
      processing_purpose: 'Internal AI Retrieval / Tuning',
      system_architecture: 'Cross-System Sync',
      querying_role: 'External Auditor',
    },
    sort_order: 4,
  },
]
