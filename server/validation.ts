import { z } from 'zod';

export const languages = ['te', 'hi', 'ta', 'kn', 'bn', 'mr', 'en'] as const;
export const platforms = ['Swiggy', 'Zomato', 'Rapido', 'Uber', 'Ola', 'Urban Company', 'Blinkit', 'Zepto', 'Porter', 'Other'] as const;
export const workTypes = [
  'Food delivery',
  'Bike taxi',
  'Cab driving',
  'Home services',
  'Grocery delivery',
  'Courier delivery',
  'Other',
] as const;
export const grievanceStatuses = [
  'Draft',
  'Received by GigSuno',
  'Under Admin Review',
  'Additional Information Required',
  'Ready for External Submission',
  'Submitted to External Platform',
  'Awaiting External Response',
  'External Response Received',
  'Escalation Prepared',
  'Resolved',
  'Rejected / Unresolved',
] as const;
export const priorities = ['Low', 'Medium', 'High', 'Urgent'] as const;
export const submissionMethods = ['partner app', 'official email', 'other official channel'] as const;
export const evidenceCategories = [
  'Incident Evidence',
  'Support ticket confirmation',
  'Platform replies',
  'Payment statements',
  'Refund confirmation',
  'Other',
] as const;

const passwordSchema = z.string().min(12).max(72).refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'Password must be no more than 72 UTF-8 bytes.',
);
const loginPasswordSchema = z.string().min(1).max(72).refine(
  (value) => Buffer.byteLength(value, 'utf8') <= 72,
  'Password must be no more than 72 UTF-8 bytes.',
);
function normalizeIndianMobile(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 14 && digits.startsWith('0091')) return digits.slice(4);
  return digits;
}

const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Enter a valid calendar date.');

export const workerRegistrationSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string()
    .transform(normalizeIndianMobile)
    .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.')),
  email: z.union([z.string().trim().email().max(254), z.literal('')]).optional(),
  password: passwordSchema,
  preferredLanguages: z.array(z.enum(languages)).min(1).max(3).refine((value) => new Set(value).size === value.length),
  workPlatforms: z.array(z.enum(platforms)).min(1).refine((value) => new Set(value).size === value.length),
  otherPlatformName: z.string().trim().max(120).optional(),
  workType: z.enum(workTypes),
}).superRefine((value, ctx) => {
  if (value.workPlatforms.includes('Other') && !value.otherPlatformName?.trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['otherPlatformName'], message: 'Enter the platform name.' });
  }
});

export const workerLoginSchema = z.object({
  identifier: z.string().trim().min(1).max(254).transform((value) => (
    value.includes('@') ? value : normalizeIndianMobile(value)
  )),
  password: loginPasswordSchema,
});

export const ownerLoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: loginPasswordSchema,
});

export const workerProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.union([z.string().trim().email().max(254), z.literal('')]).optional(),
  preferredLanguages: z.array(z.enum(languages)).min(1).max(3).refine((value) => new Set(value).size === value.length),
  workPlatforms: z.array(z.enum(platforms)).min(1).refine((value) => new Set(value).size === value.length),
  otherPlatformName: z.string().trim().max(120).optional(),
  workType: z.enum(workTypes),
});

const grievanceFields = {
  platform: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(120),
  incidentDate: isoDateSchema.nullable().optional(),
  referenceId: z.string().trim().max(160).nullable().optional(),
  disputedAmount: z.number().finite().min(0).max(1_000_000_000).nullable().optional(),
  description: z.string().trim().min(1).max(20_000),
  workerArgument: z.string().trim().max(20_000).optional(),
  requestedResolution: z.string().trim().max(20_000).optional(),
  preferredLanguage: z.enum(languages),
  englishComplaint: z.string().max(50_000).optional(),
  translatedComplaint: z.string().max(50_000).optional(),
};

export const grievanceCreateSchema = z.object({
  ...grievanceFields,
  clientCaseReference: z.string().regex(/^GS-\d{4}-\d{1,12}$/).optional(),
});
export const grievanceUpdateSchema = z.object({
  ...grievanceFields,
  platform: grievanceFields.platform.optional(),
  category: grievanceFields.category.optional(),
  description: grievanceFields.description.optional(),
  preferredLanguage: grievanceFields.preferredLanguage.optional(),
}).partial();

export const adminGrievanceUpdateSchema = z.object({
  status: z.enum(grievanceStatuses).optional(),
  priority: z.enum(priorities).optional(),
  category: z.string().trim().min(1).max(120).optional(),
  englishComplaint: z.string().max(50_000).optional(),
  translatedComplaint: z.string().max(50_000).optional(),
  infoRequestNote: z.string().trim().max(2_000).optional(),
});

export const noteSchema = z.object({ note: z.string().trim().min(1).max(10_000) });

export const submissionSchema = z.object({
  confirmed: z.literal(true),
  ticketId: z.string().trim().min(1).max(160).optional(),
  submissionDate: isoDateSchema,
  submissionMethod: z.enum(submissionMethods),
  notes: z.string().trim().min(1).max(10_000).optional(),
  confirmationReference: z.string().trim().min(1).max(255).optional(),
}).refine(
  (value) => Boolean(value.ticketId || value.confirmationReference || value.notes),
  'Enter a ticket ID, confirmation reference, or submission evidence note.',
);

export const externalResponseSchema = z.object({
  responseDate: isoDateSchema,
  summary: z.string().trim().min(1).max(10_000),
  status: z.enum(['External Response Received', 'Additional Information Required', 'Escalation Prepared', 'Rejected / Unresolved']),
});

export const resolutionRecordSchema = z.object({
  outcome: z.enum(['Full refund', 'Partial refund', 'Payment correction', 'Other resolution']),
  confirmedAmount: z.number().finite().min(0).max(1_000_000_000),
  responseDate: isoDateSchema,
  responseSummary: z.string().trim().min(1).max(10_000),
  notes: z.string().trim().max(10_000).optional(),
});

export const workerResolutionConfirmSchema = z.object({
  confirmed: z.boolean(),
  note: z.string().trim().max(2_000).optional(),
});

export const evidenceCategorySchema = z.object({
  category: z.enum(evidenceCategories).default('Incident Evidence'),
});
