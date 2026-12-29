export type UserRole = 'client' | 'contributor'

export interface User {
  id: string
  fullName: string
  email: string
  role: UserRole
  avatarUrl?: string
  country: string
  city: string
  whatsappNumber?: string
  whatsappVerified?: boolean
  emailVerified: boolean
  accountType?: 'individual' | 'company'
  businessName?: string
  displayAs?: 'company' | 'personal'
  createdAt: string
}

export interface AuthResponse {
  accessToken: string
  tokenType: string
  user: User
}

export interface LoginPayload {
  email: string
  password: string
}

export interface SignupPayload {
  fullName: string
  email: string
  password: string
  role: UserRole
  country: string
  city: string
  avatarUrl?: string
  whatsappNumber?: string
  primaryField?: string
  offeredFields?: string[]
  skills?: string[]
  socialLinks?: Record<string, string>
  accountType?: 'individual' | 'company'
  businessName?: string
  displayAs?: 'company' | 'personal'
}

// --- AI Business Intelligence & Project Generation (Modules A - D) ---

export interface BusinessAnalysisRequest {
  description: string
  country?: string
  currency?: string
  budgetHint?: string
}

export interface BudgetEstimate {
  minimum: number | null
  maximum: number | null
  currency: string
  confidence: 'high' | 'medium' | 'low' | 'insufficient_market_data'
  isIndicative: true
  factors: string[]
}

export interface EstimatedDuration {
  minimumWeeks: number
  maximumWeeks: number
}

export interface SuggestedMilestone {
  id: string
  title: string
  description: string
  deliverables: string[]
  estimatedDays: number
}

export interface ProjectTrack {
  trackId: string
  category: ServiceCategory
  title: string
  overview: string
  services: string[]
  requiredSkills: string[]
  deliverables: string[]
  budgetMin: number
  budgetMax: number
  durationWeeks: number
  whySeparate: string
}

export interface AIProjectAnalysisResponse {
  analysisId: string
  originalRequest: string
  businessType: string
  identifiedProblem: string
  primaryObjective: string
  projectTitle: string
  projectOverview: string
  recommendedServices: string[]
  requiredSkills: string[]
  deliverables: string[]
  suggestedMilestones: SuggestedMilestone[]
  estimatedDuration: EstimatedDuration
  budgetEstimate: BudgetEstimate
  requiresClarification: boolean
  clarificationQuestions: string[]
  assumptions: string[]
  projectTracks?: ProjectTrack[]
}

export interface ClarificationSubmission {
  analysisId: string
  answers: Record<string, string>
}

export interface AIChatAttachment {
  filename: string
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf'
  dataBase64: string
  previewUrl?: string
}

export interface AIChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  intent?: 'greeting' | 'discovery' | 'platform_help' | 'business_advice' | 'off_topic' | 'project_brief' | 'refinement'
  suggestedReplies?: string[]
  hasBriefUpdate?: boolean
  attachmentName?: string
  attachmentPreviewUrl?: string
  createdAt: string
}

export interface AIChatResponse {
  reply: string
  intent: 'greeting' | 'discovery' | 'platform_help' | 'business_advice' | 'off_topic' | 'project_brief' | 'refinement'
  suggestedReplies: string[]
  brief?: AIProjectAnalysisResponse | null
  aiProvider?: string
  modelUsed?: string | null
}

// --- Projects & Opportunity Marketplace (Module F & H) ---

export type ProjectStatus =
  | 'draft'
  | 'open'
  | 'in_progress'
  | 'in_review'
  | 'completed'

export type ServiceCategory =
  | 'Technology & Software'
  | 'Graphic Design & Creative'
  | 'Digital Marketing'
  | 'Business & Professional'
  | 'Writing & Communication'

export interface Project {
  id: string
  clientId: string
  clientName: string
  clientBusiness: string
  clientAvatarUrl?: string
  title: string
  overview: string
  businessContext: string
  problemStatement: string
  category: ServiceCategory
  services: string[]
  requiredSkills: string[]
  deliverables: string[]
  budgetMin: number
  budgetMax: number
  currency: string
  durationWeeks: number
  location: string
  status: ProjectStatus
  applicantCount: number
  createdAt: string
  aiGenerated?: boolean
}

export interface ProjectApplication {
  id: string
  projectId: string
  projectTitle: string
  clientBusiness: string
  contributorId: string
  contributorName: string
  coverNote: string
  proposedBudget: number
  currency: string
  estimatedWeeks: number
  status: 'pending' | 'shortlisted' | 'accepted' | 'declined'
  appliedAt: string
}

// --- Project Workspace (Module H) ---

export type MilestoneStatus = 'pending' | 'in_progress' | 'submitted' | 'approved' | 'revision_requested'

export interface WorkspaceMilestone {
  id: string
  title: string
  description: string
  dueDate: string
  status: MilestoneStatus
  deliverables: string[]
}

export interface WorkspaceSubmission {
  id: string
  milestoneId: string
  submittedBy: string
  summary: string
  fileUrls: string[]
  submittedAt: string
  feedback?: string
  status: 'pending_review' | 'approved' | 'revision_requested'
}

export interface WorkspaceMessage {
  id: string
  senderId: string
  senderName: string
  senderRole: UserRole
  content: string
  sentAt: string
}

export interface ProjectWorkspace {
  project: Project
  contributorId: string
  contributorName: string
  contributorHeadline: string
  progressPercent: number
  milestones: WorkspaceMilestone[]
  submissions: WorkspaceSubmission[]
  messages: WorkspaceMessage[]
}

// --- Contributors & Proof of Work (Module E & F) ---

export interface PortfolioItem {
  id: string
  title: string
  description: string
  skillsUsed: string[]
  link?: string
  githubUrl?: string
  imageUrl?: string
  previewTitle?: string
  previewDescription?: string
  previewImage?: string
  previewDomain?: string
  category: string
  aiStructured?: boolean
}

export interface Proof2PayCertificate {
  id: string
  certificateNumber: string
  recipientName: string
  projectTitle: string
  clientOrOrganisation: string
  rolePerformed: string
  skillsDemonstrated: string[]
  deliverables: string[]
  issuedAt: string
  verificationHash: string
}

export interface ProofOfWorkRecord {
  id: string
  contributorId: string
  contributorName: string
  projectTitle: string
  clientOrOrganisation: string
  role: string
  summary: string
  skillsDemonstrated: string[]
  deliverables: string[]
  completionDate: string
  verificationStatus: 'verified' | 'pending_client_approval'
  clientFeedback?: string
  rating?: number
  evidenceUrl?: string
  workImageUrl?: string
  githubUrl?: string
  certificate?: Proof2PayCertificate
}

export interface ContributorReview {
  id: string
  clientName: string
  clientBusiness: string
  projectTitle: string
  rating: number
  comment: string
  createdAt: string
}

export interface ContributorProfile {
  id: string
  userId?: string
  fullName: string
  headline: string
  bio: string
  primaryField?: string
  offeredFields?: string[]
  avatarUrl?: string
  coverImageUrl?: string
  country: string
  city: string
  availability: 'available' | 'limited' | 'unavailable'
  hourlyRateUsd?: number
  backgroundType: 'self_taught' | 'recent_graduate' | 'freelancer'
  skills: string[]
  interests: string[]
  qualifications: string[]
  socialLinks?: Record<string, string>
  portfolio: PortfolioItem[]
  proofOfWork: ProofOfWorkRecord[]
  reviews: ContributorReview[]
  completedProjectsCount: number
  resumeFilename?: string
  resumeText?: string
  resumeUpdatedAt?: string
  hasResume?: boolean
  matchScore?: number
  matchReason?: string
}

export interface ResumeParseResult {
  headline: string
  bio: string
  backgroundType: 'self_taught' | 'recent_graduate' | 'freelancer'
  skills: string[]
  interests: string[]
  qualifications: string[]
  portfolioItems: PortfolioItem[]
  extractedText: string
  filename: string
  saved: boolean
}

// --- Payments & Notifications ---

export interface PaymentRecord {
  id: string
  projectTitle: string
  counterparty: string
  amount: number
  currency: string
  status: 'escrow' | 'released' | 'pending'
  escrowStatus?: string
  checkoutUrl?: string | null
  reference?: string | null
  date: string
}

export interface NotificationItem {
  id: string
  title: string
  message: string
  read: boolean
  createdAt: string
}
