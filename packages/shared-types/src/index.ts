export type ThemeMode = 'light' | 'dark' | 'system';

export type StorageSyncMode = 'cloud' | 'local-only';

export interface UserAccount {
  id: string;
  email: string;
  name: string;
  themePreference?: ThemeMode;
  localOnlyMode?: boolean;
  extensionConnectedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  token: string;
  user: UserAccount;
}

export interface UserProfile {
  id?: string;
  userId?: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  alternatePhone?: string;
  dateOfBirth?: string;
  gender?: string;
  currentCity: string;
  state: string;
  country: string;
  postalCode: string;
  fullAddress: string;
  linkedinUrl?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  headline?: string;
  summary?: string;
  updatedAt?: string;
}

export type ScoreType = 'cgpa' | 'percentage';

export interface EducationRecord {
  id: string;
  institution: string;
  degree: string;
  specialization: string;
  startYear: number;
  graduationYear?: number | null;
  score: string;
  scoreType: ScoreType;
  isCurrent: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type EmploymentType =
  | 'full-time'
  | 'part-time'
  | 'internship'
  | 'contract'
  | 'freelance';

export interface ExperienceRecord {
  id: string;
  companyName: string;
  jobTitle: string;
  employmentType: EmploymentType;
  startDate: string;
  endDate?: string | null;
  currentlyWorking: boolean;
  jobDescription: string;
  responsibilities: string[];
  createdAt?: string;
  updatedAt?: string;
}

export type SkillCategory =
  | 'technical'
  | 'programming_language'
  | 'framework'
  | 'cloud'
  | 'database'
  | 'soft_skill'
  | 'certification'
  | 'language';

export type SkillProficiency =
  | 'beginner'
  | 'intermediate'
  | 'advanced'
  | 'expert'
  | 'native'
  | 'fluent'
  | 'conversational';

export interface SkillRecord {
  id: string;
  category: SkillCategory;
  name: string;
  proficiency?: SkillProficiency;
  issuer?: string;
  issueDate?: string;
  expiryDate?: string;
  credentialUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type ResumeMimeType =
  | 'application/pdf'
  | 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export interface ParsedResumePreview {
  personal?: Partial<
    Pick<
      UserProfile,
      | 'firstName'
      | 'lastName'
      | 'fullName'
      | 'email'
      | 'phone'
      | 'linkedinUrl'
      | 'githubUrl'
      | 'portfolioUrl'
    >
  >;
  skills: string[];
  education: Array<{
    institution?: string;
    degree?: string;
    specialization?: string;
    graduationYear?: number;
    score?: string;
  }>;
  experience: Array<{
    companyName?: string;
    jobTitle?: string;
    startDate?: string;
    endDate?: string;
    jobDescription?: string;
  }>;
  extractedAt: string;
  parserMethod: 'heuristic' | 'ai';
}

export interface ResumeMetadata {
  id: string;
  title: string;
  originalFilename: string;
  mimeType: ResumeMimeType;
  fileSize: number;
  category: string;
  keywords: string[];
  isDefault: boolean;
  storageMode: 'cloud' | 'local';
  lastUsedAt?: string | null;
  usageCount: number;
  parsedPreview?: ParsedResumePreview | null;
  createdAt: string;
  updatedAt: string;
}

export type ApplicationStatus =
  | 'interested'
  | 'applied'
  | 'assessment'
  | 'interview'
  | 'selected'
  | 'rejected'
  | 'withdrawn';

export interface RecruiterDetails {
  name?: string;
  email?: string;
  phone?: string;
}

export interface ApplicationRecord {
  id: string;
  companyName: string;
  jobTitle: string;
  jobUrl: string;
  applicationDate: string;
  resumeId?: string | null;
  resumeTitle?: string;
  status: ApplicationStatus;
  notes?: string;
  recruiterDetails?: RecruiterDetails;
  platform?: PlatformId;
  createdAt: string;
  updatedAt: string;
}

export type PlatformId =
  | 'linkedin'
  | 'indeed'
  | 'naukri'
  | 'internshala'
  | 'wellfound'
  | 'greenhouse'
  | 'lever'
  | 'workday'
  | 'generic';

export type AutofillFieldKey =
  | 'firstName'
  | 'lastName'
  | 'fullName'
  | 'email'
  | 'phone'
  | 'alternatePhone'
  | 'dateOfBirth'
  | 'gender'
  | 'fullAddress'
  | 'currentCity'
  | 'state'
  | 'country'
  | 'postalCode'
  | 'linkedinUrl'
  | 'githubUrl'
  | 'portfolioUrl'
  | 'university'
  | 'degree'
  | 'specialization'
  | 'graduationYear'
  | 'cgpa'
  | 'companyName'
  | 'jobTitle'
  | 'experienceSummary'
  | 'skills'
  | 'resumeFile'
  | 'unknown';

export interface DetectedField {
  selector: string;
  elementId?: string;
  name?: string;
  tagName: string;
  inputType: string;
  label: string;
  placeholder?: string;
  ariaLabel?: string;
  required: boolean;
  mappedKey: AutofillFieldKey;
  confidence: number;
  matchReason: string;
  currentValue?: string;
}

export interface AutofillFieldOutcome {
  selector: string;
  label: string;
  mappedKey: AutofillFieldKey;
  confidence: number;
  status: 'filled' | 'skipped_low_confidence' | 'skipped_missing_value' | 'manual_attention' | 'error';
  reason?: string;
}

export interface ResumeAttachResult {
  attempted: boolean;
  attached: boolean;
  blockedReason?: string;
  fileInputCount: number;
  filename?: string;
  manualRequired: boolean;
}

export interface AutofillRunReport {
  platform: PlatformId;
  pageUrl: string;
  pageTitle: string;
  jobTitleGuess?: string;
  companyNameGuess?: string;
  totalDetected: number;
  filledCount: number;
  manualAttentionCount: number;
  fields: AutofillFieldOutcome[];
  resumeAttach: ResumeAttachResult;
  executedAt: string;
}

export interface ExtensionActivityRecord {
  id: string;
  platform: PlatformId;
  domain: string;
  jobTitle?: string;
  companyName?: string;
  fieldsDetected: number;
  fieldsFilled: number;
  manualAttentionCount: number;
  resumeId?: string | null;
  resumeAttached: boolean;
  createdAt: string;
}

export interface ExtensionBundle {
  profile: UserProfile | null;
  education: EducationRecord[];
  experience: ExperienceRecord[];
  skills: SkillRecord[];
  resumes: ResumeMetadata[];
}

export interface ResumeSelectionRecommendation {
  resume: ResumeMetadata | null;
  score: number;
  reason: string;
  matchedKeywords: string[];
}

export interface DashboardOverviewStats {
  totalResumes: number;
  activeProfiles: number;
  applicationsTracked: number;
  autofillActions: number;
  totalFieldsFilled: number;
  extensionConnected: boolean;
  extensionConnectedAt?: string | null;
  recentResumes: ResumeMetadata[];
  recentApplications: ApplicationRecord[];
  recentActivity: ExtensionActivityRecord[];
}
