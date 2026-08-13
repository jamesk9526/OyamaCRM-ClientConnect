import { z } from 'zod'

const optionalText = z.string().trim().max(500).optional().nullable()
const optionalDate = z.string().date().optional().nullable()

export const loginSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(200)
})

export const clientInputSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  middleName: optionalText,
  lastName: z.string().trim().min(1).max(100),
  preferredName: optionalText,
  dateOfBirth: optionalDate,
  phone: optionalText,
  email: z.union([z.string().trim().email(), z.literal(''), z.null()]).optional(),
  addressLine1: optionalText,
  addressLine2: optionalText,
  city: optionalText,
  state: optionalText,
  postalCode: optionalText,
  preferredContactMethod: z.enum(['PHONE', 'TEXT', 'EMAIL', 'NONE']).default('PHONE'),
  okayToLeaveVoicemail: z.boolean().default(false),
  okayToText: z.boolean().default(false),
  contactInstructions: optionalText,
  status: z.enum(['ACTIVE', 'INACTIVE', 'GRADUATED', 'ARCHIVED']).default('ACTIVE'),
  intakeDate: z.string().date().optional(),
  referralSource: optionalText,
  language: optionalText,
  maritalStatus: optionalText,
  ethnicity: optionalText,
  employmentStatus: optionalText,
  housingStatus: optionalText,
  emergencyContactName: optionalText,
  emergencyContactPhone: optionalText,
  emergencyContactRelation: optionalText
})

export const pregnancyInputSchema = z.object({
  estimatedDueDate: optionalDate,
  lastMenstrualPeriod: optionalDate,
  pregnancyTestDate: optionalDate,
  pregnancyTestResult: optionalText,
  gravida: z.number().int().min(0).max(30).optional().nullable(),
  para: z.number().int().min(0).max(30).optional().nullable(),
  outcome: z.enum(['PREGNANT', 'PARENTING', 'ADOPTION', 'MISCARRIAGE', 'STILLBIRTH', 'ABORTION', 'UNKNOWN']).optional().nullable(),
  outcomeDate: optionalDate,
  prenatalCareProvider: optionalText,
  notes: z.string().trim().max(5000).optional().nullable()
})

export const appointmentInputSchema = z.object({
  clientId: z.string().min(1),
  staffId: z.string().optional().nullable(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  type: z.string().trim().min(1).max(150),
  status: z.enum(['SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).default('SCHEDULED'),
  location: optionalText,
  privateNote: z.string().trim().max(5000).optional().nullable()
}).refine((value) => new Date(value.endsAt) > new Date(value.startsAt), { message: 'End time must be after start time', path: ['endsAt'] })

export const visitInputSchema = z.object({
  occurredAt: z.string().datetime().optional(),
  visitType: z.string().trim().min(1).max(150),
  summary: z.string().trim().max(10000).optional().nullable(),
  followUpAt: z.string().datetime().optional().nullable(),
  services: z.array(z.object({ serviceTypeId: z.string().min(1), quantity: z.number().int().min(1).max(100), note: optionalText })).default([])
})

export const noteInputSchema = z.object({
  body: z.string().trim().min(1).max(20000),
  private: z.boolean().default(true)
})

export const staffInputSchema = z.object({
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(200),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  role: z.enum(['ADMIN', 'DIRECTOR', 'NURSE', 'ADVOCATE', 'VIEWER'])
})

export const initialAdminSchema = z.object({
  setupToken: z.string().min(32).max(500),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(200),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100)
})

export type ClientInput = z.infer<typeof clientInputSchema>
