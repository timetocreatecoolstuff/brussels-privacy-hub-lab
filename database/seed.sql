-- Seed the 4 built-in educational scenario presets

INSERT INTO scenario_presets (id, title, subtitle, starter_question, default_context, sort_order)
VALUES
  (
    'retention-conflict',
    'Retention Conflict (Banking Emails)',
    '10-year tax/audit mandate vs. GDPR Art. 5(1)(e) 5-year storage limitation.',
    'A bank keeps customer correspondence in active email folders for 8 years to satisfy tax inspections. Under these settings, is retention compliant, and what shifts if we reclassify the emails as Archived (Audit Record) or change the purpose?',
    '{"data_source":"Emails","label_and_lifecycle":"Active (Personal Data)","processing_purpose":"Tax & Audit (10-Year Mandate)","system_architecture":"Standard Isolated DB","querying_role":"Compliance Officer"}'::jsonb,
    1
  ),
  (
    'iso-20022-formatting',
    'Cross-System Formatting (ISO 20022)',
    'Translating AML obligations into strict <PstlAdr> XML schema fields.',
    'Our legacy payment export leaves street and country fields unlabelled in a free-text line. Why does this break ISO 20022 / SWIFT compliance across systems, and how must structured <PstlAdr> elements be enforced?',
    '{"data_source":"Payment Logs (ISO 20022)","label_and_lifecycle":"Unlabelled Raw Data","processing_purpose":"Tax & Audit (10-Year Mandate)","system_architecture":"Cross-System Sync","querying_role":"Compliance Officer"}'::jsonb,
    2
  ),
  (
    'local-llm-governance',
    'Local LLM Governance (Ollama)',
    'Why on-premise AI still carries access, scope, and purpose risk.',
    'If we deploy an open-weights model on an internal Ollama server with zero external cloud calls, do GDPR and data governance obligations disappear for a Junior Analyst querying Client CRM records?',
    '{"data_source":"Client CRM","label_and_lifecycle":"Active (Personal Data)","processing_purpose":"Internal AI Retrieval / Tuning","system_architecture":"Local Ollama (Internal Server)","querying_role":"Junior Analyst"}'::jsonb,
    3
  ),
  (
    'multi-source-linking',
    'Multi-Source Data Linking',
    'Re-identification and secondary-purpose risk when joining emails + payments.',
    'What new compliance and re-identification risks arise when we join banking Email Logs with ISO 20022 Payment Logs for internal AI retrieval, even if individual tables looked low-risk on their own?',
    '{"data_source":"Multi-Source Join (Emails + Payments)","label_and_lifecycle":"Active (Personal Data)","processing_purpose":"Internal AI Retrieval / Tuning","system_architecture":"Cross-System Sync","querying_role":"External Auditor"}'::jsonb,
    4
  )
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  starter_question = EXCLUDED.starter_question,
  default_context = EXCLUDED.default_context,
  sort_order = EXCLUDED.sort_order;
