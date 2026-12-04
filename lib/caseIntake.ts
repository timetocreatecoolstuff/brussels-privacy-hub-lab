import { CASE_FACT_DEFINITIONS, type CaseFacts } from '@/src/types'

const GREETING_PATTERN =
  /^(hey|hi|hello|hola|salut|bonjour|yo|sup|good\s+(morning|afternoon|evening)|start|new\s+case)[!.,?\s]*$/i

const EVALUATE_REQUEST_PATTERN =
  /\b(analyze\s+now|evaluate\s+now|full\s+assessment|summarize\s+the\s+case|case\s+summary|ready\s+for\s+parajudica|give\s+me\s+the\s+assessment|assess\s+this\s+now)\b/i

export function isPureGreeting(text: string): boolean {
  return GREETING_PATTERN.test(text.trim())
}

export function isExplicitEvaluationRequest(text: string): boolean {
  return EVALUATE_REQUEST_PATTERN.test(text.trim())
}

function appendFact(existing: string | undefined, snippet: string): string {
  if (!existing) return snippet
  if (existing.toLowerCase().includes(snippet.toLowerCase())) return existing
  return `${existing}; ${snippet}`
}

/**
 * Extracts concrete case facts strictly from what the user actually wrote in their messages.
 * Never invents or pre-fills static assumptions.
 */
export function extractCaseFactsFromUserMessages(userMessages: string[], current: CaseFacts = {}): CaseFacts {
  const facts: CaseFacts = { ...current }

  for (const raw of userMessages) {
    const text = raw.trim()
    if (!text || isPureGreeting(text)) continue
    const lower = text.toLowerCase()

    // 1. Data Source & Format
    const sourceHits: string[] = []
    if (/\b(e-?mails?|mailbox(?:es)?|inbox|outlook|gmail|correspondence)\b/i.test(lower)) sourceHits.push('Emails')
    if (/\b(payments?|swift|iso\s*20022|pacs|iban|transactions?|wires?)\b/i.test(lower)) {
      sourceHits.push('Payment / ISO 20022 logs')
    }
    if (/\b(crm|customer\s+records?|client\s+database|profiles?|account\s+tables?)\b/i.test(lower)) {
      sourceHits.push('Client CRM')
    }
    if (/\b(pdfs?|documents?|contracts?|scans?|files?|spreadsheets?|csv|excel)\b/i.test(lower)) {
      sourceHits.push('Documents / files')
    }
    if (/\b(databases?|postgres|sql|tables?|warehouses?|logs?)\b/i.test(lower)) sourceHits.push('Database / logs')
    if (/\b(unstructured|free-?text|messy|unlabelled|unlabeled|raw)\b/i.test(lower)) {
      sourceHits.push('unstructured / raw format')
    } else if (/\b(xml|json|structured|schema|pstladr)\b/i.test(lower)) {
      sourceHits.push('structured format')
    }
    if (sourceHits.length > 0) {
      facts.data_source_and_format = appendFact(facts.data_source_and_format, sourceHits.join(', '))
    }

    // 2. Lifecycle & Status
    const lifecycleHits: string[] = []
    if (/\b(active|live|operational|production|in\s+use|current)\b/i.test(lower)) lifecycleHits.push('Active / operational')
    if (/\b(archiv|cold\s+storage|backup|immutable|frozen)\b/i.test(lower)) lifecycleHits.push('Archived')
    if (/\b(delet|purg|eras|expir|ttl)\b/i.test(lower)) lifecycleHits.push('Deletion / purge mentioned')
    const yearsMatch = text.match(/\b(\d{1,2})\s*(?:-|\s)?years?\b/i)
    if (yearsMatch) lifecycleHits.push(`${yearsMatch[1]}-year timeline`)
    if (lifecycleHits.length > 0) {
      facts.lifecycle_and_status = appendFact(facts.lifecycle_and_status, lifecycleHits.join(', '))
    }

    // 3. Labels & Sensitivity
    const labelHits: string[] = []
    if (/\b(personal\s+data|pii|identifiable|name|address|customer\s+info)\b/i.test(lower)) labelHits.push('Personal data')
    if (/\b(special\s+category|sensitive|health|biometric|criminal|financial\s+data)\b/i.test(lower)) {
      labelHits.push('Sensitive / regulated data')
    }
    if (/\b(audit\s+record|tax\s+record|financial\s+record|compliance\s+record)\b/i.test(lower)) {
      labelHits.push('Audit / financial record')
    }
    if (/\b(unlabelled|unlabeled|no\s+label|missing\s+label|unclassified|not\s+tagged)\b/i.test(lower)) {
      labelHits.push('Unlabelled / unclassified')
    }
    if (labelHits.length > 0) {
      facts.labels_and_sensitivity = appendFact(facts.labels_and_sensitivity, labelHits.join(', '))
    }

    // 4. Linking / Joins / AI Access
    const linkingHits: string[] = []
    if (/\b(join|link|combin|merge|cross-?system|sync|correlat|both\s+tables|multiple\s+sources)\b/i.test(lower)) {
      linkingHits.push('Cross-source linking / join')
    }
    if (/\b(ollama|llm|ai\s+model|chatbot|rag|retriev|fine-?tun|prompt|gpt|gemini)\b/i.test(lower)) {
      linkingHits.push(/\bollama\b/i.test(lower) ? 'Local Ollama / AI access' : 'AI / LLM pipeline access')
    }
    if (/\b(isolat|single\s+system|no\s+ai|not\s+linked|separate)\b/i.test(lower)) {
      linkingHits.push('Isolated / not joined')
    }
    if (linkingHits.length > 0) {
      facts.linking_or_ai_access = appendFact(facts.linking_or_ai_access, linkingHits.join(', '))
    }

    // 5. Original vs. New Purpose
    const purposeHits: string[] = []
    if (/\b(tax|audit|inspect|accounting|statutory)\b/i.test(lower)) purposeHits.push('Tax / audit compliance')
    if (/\b(aml|anti-?money|kyc|fraud|screening)\b/i.test(lower)) purposeHits.push('AML / screening')
    if (/\b(customer\s+service|support|advisory|billing|operations|onboarding)\b/i.test(lower)) {
      purposeHits.push('Original service / operations')
    }
    if (/\b(ai\s+retriev|rag|training|tuning|analytics|marketing|secondary\s+purpose|re-?us)\b/i.test(lower)) {
      purposeHits.push('AI retrieval / secondary reuse')
    }
    if (purposeHits.length > 0) {
      facts.original_vs_new_purpose = appendFact(facts.original_vs_new_purpose, purposeHits.join(', '))
    }

    // 6. Jurisdiction & Rules
    const ruleHits: string[] = []
    if (/\b(gdpr|art\.?\s*\d|storage\s+limitation|minimization|purpose\s+limitation)\b/i.test(lower)) ruleHits.push('GDPR')
    if (/\b(ai\s+act|nis2|dora|data\s+act|eprivacy)\b/i.test(lower)) ruleHits.push('EU digital regulation')
    if (/\b(belg|eu|europe|national\s+law|local\s+law|banking\s+law|tax\s+law|aml)\b/i.test(lower)) {
      ruleHits.push('National / sector law')
    }
    if (/\b(iso\s*20022|swift)\b/i.test(lower)) ruleHits.push('ISO 20022 / SWIFT rules')
    if (ruleHits.length > 0) {
      facts.jurisdiction_and_rules = appendFact(facts.jurisdiction_and_rules, ruleHits.join(', '))
    }

    // 7. Actor / Role & Scope
    const roleHits: string[] = []
    if (/\b(compliance\s+officer|dpo|legal\s+counsel)\b/i.test(lower)) roleHits.push('Compliance / DPO')
    if (/\b(analyst|junior|employee|staff|advisor|developer|engineer)\b/i.test(lower)) {
      roleHits.push('Internal staff / analyst')
    }
    if (/\b(auditor|regulator|external|third\s+party|vendor)\b/i.test(lower)) roleHits.push('External auditor / third party')
    if (/\b(automated|pipeline|cron|bot|service)\b/i.test(lower)) roleHits.push('Automated system')
    if (roleHits.length > 0) {
      facts.actor_role_and_scope = appendFact(facts.actor_role_and_scope, roleHits.join(', '))
    }
  }

  return facts
}

export function getFactCompletion(facts: CaseFacts): {
  collectedCount: number
  totalCount: number
  missing: Array<{ key: keyof CaseFacts; label: string; hint: string }>
} {
  const missing = CASE_FACT_DEFINITIONS.filter((def) => !facts[def.key]?.trim())
  return {
    collectedCount: CASE_FACT_DEFINITIONS.length - missing.length,
    totalCount: CASE_FACT_DEFINITIONS.length,
    missing,
  }
}

export function buildConversationalFallback(
  latestMessage: string,
  facts: CaseFacts,
  turnCount: number,
): string {
  const { collectedCount, missing } = getFactCompletion(facts)

  if (turnCount <= 1 && isPureGreeting(latestMessage)) {
    return `Hey! Let's build and explore your case step by step before moving into formal reasoning in *Parajudica*.

First, what kind of data are we looking at, and which system or source does it live in right now?`
  }

  if (isExplicitEvaluationRequest(latestMessage) || collectedCount >= 5) {
    const knownLines = CASE_FACT_DEFINITIONS.filter((d) => facts[d.key])
      .map((d) => `- **${d.label}:** ${facts[d.key]}`)
      .join('\n')

    const unknownLines =
      missing.length > 0
        ? missing.map((m) => `- **${m.label}** *(still unspecified — ${m.hint})*`).join('\n')
        : '- All 7 core intake dimensions have initial facts captured.'

    return `**Case Summary & Readiness for Parajudica**

**Collected Case Facts**
${knownLines || '- Only initial context has been shared so far.'}

**Open Questions / Potential Tensions**
${unknownLines}

**Bridge to Parajudica**
Before formalizing rules in *Parajudica*, confirm the exact metadata labels, system boundaries (including any joins or AI access), and actor permissions so each legal rule binds to verifiable data predicates.`
  }

  const nextOne = missing[0]
  const nextTwo = missing[1]
  const questions: string[] = []
  if (nextOne) questions.push(`**${nextOne.label}:** ${nextOne.hint}`)
  if (nextTwo) questions.push(`**${nextTwo.label}:** ${nextTwo.hint}`)

  const ack =
    collectedCount > 0
      ? `Got it—I've noted that context (${collectedCount}/7 core case facts captured so far).`
      : `Thanks—let's pin down the concrete data facts for this case.`

  return `${ack}

To map out the regulatory boundary clearly before formal reasoning:
${questions.map((q) => `- ${q}`).join('\n')}`
}
