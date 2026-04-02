export type RoleName =
  | 'ROLE_ACCUEIL'
  | 'ROLE_POLE_SCAN'
  | 'ROLE_CONSEILLER'
  | 'ROLE_GESTIONNAIRE'
  | 'ROLE_RESPONSABLE_AGENCE'
  | 'ROLE_DG'
  | 'ROLE_ADMIN_CENTRAL'
  | 'ROLE_SUPER_ADMIN'
  | 'ROLE_OPERATEUR'
  | 'ROLE_CONSULTATION';

export type RegistrationChannel =
  | 'HOME'
  | 'AGENCY'
  | 'ASSISTED_SCAN_POLE';

export type JobSeekerStatus =
  | 'PRE_REGISTERED'
  | 'PENDING_VALIDATION'
  | 'ACTIVE'
  | 'ACTION_PLAN_DEFINED'
  | 'IN_PROCESS'
  | 'TRAINING_ORIENTED'
  | 'TRAINING_IN_PROGRESS'
  | 'INSERTED_PENDING_CONFIRMATION'
  | 'INSERTED_CONFIRMED'
  | 'INACTIVE'
  | 'SUSPENDED'
  | 'CLOSED'
  | 'RADIATED';

export type PreRegistrationStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'DOCUMENTS_PENDING'
  | 'READY_FOR_COUNSELOR'
  | 'VALIDATED'
  | 'REJECTED'
  | 'CONVERTED_TO_JOB_SEEKER'
  | string;

export type DocumentOwnerType =
  | 'PRE_REGISTRATION'
  | 'JOB_SEEKER'
  | 'COMPANY';

export type DocumentType =
  | 'CV'
  | 'COVER_LETTER'
  | 'CNI'
  | 'CNIE'
  | 'PASSPORT'
  | 'CARTE_DE_SEJOUR'
  | 'PERMIS_DE_CONDUIRE'
  | 'ATTESTATION_NIP'
  | 'NIF'
  | 'ACTE_DE_NAISSANCE'
  | 'DIPLOME'
  | 'CERTIFICAT'
  | 'ATTESTATION'
  | 'PHOTO_IDENTITE'
  | 'JUSTIFICATIF_DOMICILE'
  | 'AUTRE';

export type DocumentSide =
  | 'RECTO'
  | 'VERSO'
  | 'RECTO_VERSO'
  | 'FULL'
  | 'NOT_APPLICABLE';

export type CounselorActionType =
  | 'WELCOME_ORIENTATION'
  | 'PRE_REGISTRATION_REVIEW'
  | 'DOCUMENT_VERIFICATION'
  | 'PROJECT_STABILIZATION'
  | 'VALIDATION'
  | 'ACTION_PLAN_CREATED'
  | 'FOLLOW_UP_CALL'
  | 'INTERVIEW_PROPOSAL'
  | 'INTERVIEW_FEEDBACK'
  | 'TRAINING_ORIENTATION'
  | 'STATUS_CHANGE'
  | 'NOTE'
  | 'ESCALATION';

export type InterviewStatus =
  | 'SCHEDULED'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'NO_SHOW'
  | 'POSTPONED'
  | 'CANCELLED'
  | 'REJECTED_BY_COMPANY'
  | 'HIRED'
  | 'CLOSED_NO_FOLLOW_UP';

export type ContractType =
  | 'CDI'
  | 'CDD'
  | 'STAGE'
  | 'INTERIM'
  | 'FREELANCE'
  | 'AUTRE';

export type PnpeCardStatus =
  | 'ACTIVE'
  | 'INACTIVE'
  | 'BLOCKED';

export type EmploymentStatus =
  | 'DECLARED'
  | 'CONFIRMED'
  | 'FAILED'
  | 'ENDED';

export type TrainingStatus =
  | 'DRAFT'
  | 'PLANNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export type EnrollmentStatus =
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'FAILED';

export interface AuthResponse {
  token: string;
  tokenType: string;
  userId: number;
  agentProfileId?: number | null;
  fullName: string;
  email: string;
  role: RoleName;
  agencyId?: number | null;
  agencyName?: string | null;
  departmentId?: number | null;
  departmentName?: string | null;
}

export interface Agency {
  id: number;
  code?: string | null;
  name: string;
  city?: string | null;
}

export interface Department {
  id: number;
  name: string;
  type?: string | null;
}

export interface CounselorReference {
  id: number;
  agentCode?: string | null;
  specialty?: string | null;
  userId?: number | null;
  fullName?: string | null;
  email?: string | null;
}

export interface DashboardAgencySummary {
  agencyId: number;
  agencyCode: string;
  agencyName: string;
  counselors: number;
  jobSeekers: number;
  preRegistrations: number;
}

export interface DashboardSummary {
  totalUsers: number;
  totalCounselors: number;
  totalJobSeekers: number;
  totalPreRegistrations: number;
  totalCompanies: number;
  totalInterviews: number;
  scheduledInterviews: number;
  completedInterviews: number;
  totalPlacements: number;
  agencies: DashboardAgencySummary[];
}

export interface PreRegistrationRequest {
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
  city?: string;
  dateOfBirth?: string;
  educationLevel?: string;
  primarySkill?: string;
  autonomousOnPortal?: boolean;
  hasRequiredDocuments?: boolean;
  projectSummary?: string;
  welcomeNotes?: string;
  agencyId?: number;
  referredCounselorId?: number;
  registrationChannel?: RegistrationChannel;
}

export interface PnpeCardResponse {
  id: number;
  cardNumber: string;
  status: PnpeCardStatus | string;
  qrCodeBase64?: string | null;
  qrPayload?: string | null;
  generatedAutomatically?: boolean | null;
  createdAt?: string | null;
}

export interface PreRegistrationResponse {
  id: number;
  requestNumber: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
  registrationChannel: RegistrationChannel | string;
  status: PreRegistrationStatus;
  agencyName?: string | null;
  counselorName?: string | null;
  submittedAt?: string | null;
  documentsVerifiedByScan?: boolean | null;
  documentsVerifiedAt?: string | null;
  documentsVerifiedByName?: string | null;
  pnpeCard?: PnpeCardResponse | null;
}

export interface JobSeekerResponse {
  id: number;
  dossierNumber: string;
  openNumber?: string | null;
  firstName: string;
  lastName: string;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
  primarySkill?: string | null;
  status: JobSeekerStatus | string;
  agencyName?: string | null;
  assignedAgentName?: string | null;
  noShowCount?: number | null;
  selfRegistered?: boolean | null;
}

export interface CompanyResponse {
  id: number;
  name: string;
  sector?: string | null;
  city?: string | null;
  address?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  partnershipNotes?: string | null;
  status?: string | null;
  totalInterviews?: number | null;
  totalHires?: number | null;
}

export interface InterviewResponse {
  id: number;
  jobSeekerName: string;
  companyName: string;
  agentName: string;
  jobTitle: string;
  interviewDate: string;
  location?: string | null;
  mode?: string | null;
  status: InterviewStatus | string;
  followUpDecision?: string | null;
}

export interface DocumentResponse {
  id: number;
  ownerType: DocumentOwnerType | string;
  documentType: DocumentType | string;
  documentSide: DocumentSide | string;
  originalFilename: string;
  label?: string | null;
  documentNumber?: string | null;
  verified?: boolean | null;
  downloadUrl?: string | null;
}

export interface CounselorActionResponse {
  id: number;
  jobSeekerId: number;
  jobSeekerName: string;
  counselorId: number;
  counselorName: string;
  actionType: CounselorActionType | string;
  actionDate: string;
  summary: string;
  details?: string | null;
  nextActionDate?: string | null;
}

export interface CounselorPerformanceResponse {
  counselorId: number;
  counselorName: string;
  agencyName: string;
  portfolioSize: number;
  totalInterviews: number;
  totalPlacements: number;
  totalActions: number;
}

export interface TrainingProgramResponse {
  id: number;
  title: string;
  description?: string | null;
  trainerName?: string | null;
  location?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  capacity?: number | null;
  status?: TrainingStatus | string | null;
  agencyName?: string | null;
  enrollmentCount?: number | null;
}

export interface PlacementResponse {
  id: number;
  jobSeekerName: string;
  companyName: string;
  counselorName: string;
  positionTitle?: string | null;
  startDate?: string | null;
  contractType?: ContractType | string | null;
  employmentStatus?: EmploymentStatus | string | null;
  notes?: string | null;
}