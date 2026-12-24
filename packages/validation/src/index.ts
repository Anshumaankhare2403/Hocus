import { z } from 'zod';

const httpUrlRegex = /^https?:\/\/.+/i;

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || httpUrlRegex.test(val), {
    message: 'Must be a valid http:// or https:// URL',
  });

export const requiredHttpUrlSchema = z
  .string()
  .trim()
  .min(1, 'URL is required')
  .refine((val) => httpUrlRegex.test(val), {
    message: 'Must be a valid http:// or https:// URL',
  });

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
    .regex(/[a-z]/, 'Password must include at least one lowercase letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Reset token is invalid'),
  password: registerSchema.shape.password,
});

export const userSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  themePreference: z.enum(['light', 'dark', 'system']).optional(),
  localOnlyMode: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: registerSchema.shape.password,
});

export const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  fullName: z.string().trim().min(1, 'Full name is required').max(160),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().trim().min(6, 'Valid phone number is required').max(30),
  alternatePhone: z.string().trim().max(30).optional().default(''),
  dateOfBirth: z.string().trim().max(20).optional().default(''),
  gender: z.string().trim().max(40).optional().default(''),
  currentCity: z.string().trim().min(1, 'City is required').max(100),
  state: z.string().trim().min(1, 'State is required').max(100),
  country: z.string().trim().min(1, 'Country is required').max(100),
  postalCode: z.string().trim().min(2, 'Postal code is required').max(20),
  fullAddress: z.string().trim().min(3, 'Full address is required').max(400),
  linkedinUrl: safeHttpUrlSchema.optional().default(''),
  githubUrl: safeHttpUrlSchema.optional().default(''),
  portfolioUrl: safeHttpUrlSchema.optional().default(''),
  headline: z.string().trim().max(180).optional().default(''),
  summary: z.string().trim().max(2000).optional().default(''),
});

export const educationSchema = z.object({
  institution: z.string().trim().min(2, 'Institution name is required').max(200),
  degree: z.string().trim().min(1, 'Degree is required').max(120),
  specialization: z.string().trim().min(1, 'Specialization is required').max(160),
  startYear: z.coerce.number().int().min(1950).max(2040),
  graduationYear: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? null : Number(val)),
    z.number().int().min(1950).max(2045).nullable()
  ),
  score: z.string().trim().min(1, 'CGPA or percentage is required').max(20),
  scoreType: z.enum(['cgpa', 'percentage']),
  isCurrent: z.boolean().default(false),
});

export const experienceSchema = z.object({
  companyName: z.string().trim().min(1, 'Company name is required').max(160),
  jobTitle: z.string().trim().min(1, 'Job title is required').max(160),
  employmentType: z.enum([
    'full-time',
    'part-time',
    'internship',
    'contract',
    'freelance',
  ]),
  startDate: z.string().trim().min(4, 'Start date is required').max(30),
  endDate: z.string().trim().max(30).nullable().optional().default(null),
  currentlyWorking: z.boolean().default(false),
  jobDescription: z.string().trim().max(4000).optional().default(''),
  responsibilities: z.array(z.string().trim().min(1).max(500)).default([]),
});

export const skillCategoryEnum = z.enum([
  'technical',
  'programming_language',
  'framework',
  'cloud',
  'database',
  'soft_skill',
  'certification',
  'language',
]);

export const skillProficiencyEnum = z.enum([
  'beginner',
  'intermediate',
  'advanced',
  'expert',
  'native',
  'fluent',
  'conversational',
]);

export const skillSchema = z.object({
  category: skillCategoryEnum,
  name: z.string().trim().min(1, 'Skill or certification name is required').max(120),
  proficiency: skillProficiencyEnum.optional(),
  issuer: z.string().trim().max(160).optional().default(''),
  issueDate: z.string().trim().max(30).optional().default(''),
  expiryDate: z.string().trim().max(30).optional().default(''),
  credentialUrl: safeHttpUrlSchema.optional().default(''),
});

export const resumeUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Resume name is required').max(160).optional(),
  category: z.string().trim().min(1, 'Category is required').max(100).optional(),
  keywords: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
});

export const applicationStatusEnum = z.enum([
  'interested',
  'applied',
  'assessment',
  'interview',
  'selected',
  'rejected',
  'withdrawn',
]);

export const platformIdEnum = z.enum([
  'linkedin',
  'indeed',
  'naukri',
  'internshala',
  'wellfound',
  'greenhouse',
  'lever',
  'workday',
  'generic',
]);

export const applicationSchema = z.object({
  companyName: z.string().trim().min(1, 'Company name is required').max(160),
  jobTitle: z.string().trim().min(1, 'Job title is required').max(160),
  jobUrl: requiredHttpUrlSchema,
  applicationDate: z.string().trim().min(4, 'Application date is required').max(40),
  resumeId: z.string().trim().nullable().optional().default(null),
  resumeTitle: z.string().trim().max(160).optional().default(''),
  status: applicationStatusEnum.default('interested'),
  notes: z.string().trim().max(4000).optional().default(''),
  recruiterDetails: z
    .object({
      name: z.string().trim().max(120).optional().default(''),
      email: z
        .string()
        .trim()
        .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
          message: 'Invalid recruiter email',
        })
        .optional()
        .default(''),
      phone: z.string().trim().max(30).optional().default(''),
    })
    .optional()
    .default({ name: '', email: '', phone: '' }),
  platform: platformIdEnum.optional().default('generic'),
});

export const extensionConnectSchema = z.object({
  deviceName: z.string().trim().min(1).max(120).optional().default('Chrome Extension'),
  extensionVersion: z.string().trim().max(32).optional().default('1.0.0'),
});

export const extensionActivitySchema = z.object({
  platform: platformIdEnum,
  domain: z.string().trim().min(1).max(255),
  jobTitle: z.string().trim().max(200).optional().default(''),
  companyName: z.string().trim().max(200).optional().default(''),
  fieldsDetected: z.number().int().min(0).max(500),
  fieldsFilled: z.number().int().min(0).max(500),
  manualAttentionCount: z.number().int().min(0).max(500),
  resumeId: z.string().trim().nullable().optional().default(null),
  resumeAttached: z.boolean().default(false),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;
export type EducationInput = z.infer<typeof educationSchema>;
export type ExperienceInput = z.infer<typeof experienceSchema>;
export type SkillInput = z.infer<typeof skillSchema>;
export type ResumeUpdateInput = z.infer<typeof resumeUpdateSchema>;
export type ApplicationInput = z.infer<typeof applicationSchema>;
export type ExtensionActivityInput = z.infer<typeof extensionActivitySchema>;
