import { z } from 'zod'
import {
  DATA_SOURCES,
  LIFECYCLE_LABELS,
  PROCESSING_PURPOSES,
  QUERYING_ROLES,
  SYSTEM_ARCHITECTURES,
} from '@/src/types'

export const contextInputsSchema = z.object({
  data_source: z.enum(DATA_SOURCES),
  label_and_lifecycle: z.enum(LIFECYCLE_LABELS),
  processing_purpose: z.enum(PROCESSING_PURPOSES),
  system_architecture: z.enum(SYSTEM_ARCHITECTURES),
  querying_role: z.enum(QUERYING_ROLES),
})

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name (at least 2 characters).').max(80),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
})

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Email is required.').max(160),
  password: z.string().min(1, 'Password is required.').max(128),
})

export const createSessionSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  active_preset: z.string().trim().max(80).nullable().optional(),
  context_inputs: contextInputsSchema.optional(),
})

export const updateSessionSchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty.').max(120).optional(),
  active_preset: z.string().trim().max(80).nullable().optional(),
  context_inputs: contextInputsSchema.optional(),
})

export const chatRequestSchema = z.object({
  session_id: z.string().uuid('Valid session_id is required.'),
  message: z.string().trim().min(1, 'Message cannot be empty.').max(4000),
  context_inputs: contextInputsSchema,
})
