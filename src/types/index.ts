export interface Session {
  id: string
  name: string
  email: string
}

export interface CaseFacts {
  data_source_and_format?: string
  lifecycle_and_status?: string
  labels_and_sensitivity?: string
  linking_or_ai_access?: string
  original_vs_new_purpose?: string
  jurisdiction_and_rules?: string
  actor_role_and_scope?: string
}

export const CASE_FACT_DEFINITIONS: ReadonlyArray<{
  key: keyof CaseFacts
  label: string
  hint: string
}> = [
  {
    key: 'data_source_and_format',
    label: 'Data Source & Format',
    hint: 'Where the data lives (emails, payment logs, CRM, files) and whether it is structured or raw/unlabelled.',
  },
  {
    key: 'lifecycle_and_status',
    label: 'Lifecycle & Status',
    hint: 'Active/operational vs. archived, and any retention or deletion timeline.',
  },
  {
    key: 'labels_and_sensitivity',
    label: 'Labels & Sensitivity',
    hint: 'Personal data, sensitive/special category, audit record, or missing classification.',
  },
  {
    key: 'linking_or_ai_access',
    label: 'Linking / Joins / AI Access',
    hint: 'Whether datasets are joined across systems or queried through an AI/Ollama setup.',
  },
  {
    key: 'original_vs_new_purpose',
    label: 'Original vs. New Purpose',
    hint: 'Why the data was originally collected vs. the intended use now.',
  },
  {
    key: 'jurisdiction_and_rules',
    label: 'Jurisdiction & Rules',
    hint: 'Which laws or organizational rules apply or collide.',
  },
  {
    key: 'actor_role_and_scope',
    label: 'Actor, Role & Scope',
    hint: 'Who is acting or querying the data and within what boundary.',
  },
]

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  model_used?: string | null
  created_at?: string
}

export interface ChatSession {
  id: string
  title: string
  case_facts: CaseFacts
  created_at: string
  updated_at: string
  message_count?: number
}
