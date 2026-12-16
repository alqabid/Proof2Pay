import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from '@/components/common/ProtectedRoute'
import { AuthLayout } from '@/layouts/AuthLayout'
import { DashboardLayout } from '@/layouts/DashboardLayout'
import { PublicLayout } from '@/layouts/PublicLayout'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { SignupPage } from '@/pages/auth/SignupPage'
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage'
import { HiringPage } from '@/pages/hiring/HiringPage'
import { AIProjectAssistantPage } from '@/pages/client/AIProjectAssistantPage'
import { ClientDashboardPage } from '@/pages/client/ClientDashboardPage'
import {
  ClientContributorsPage,
  ClientMessagesPage,
  ClientPaymentsPage,
  ClientProjectsPage,
  ClientReviewsPage,
  ClientSettingsPage,
} from '@/pages/client/ClientSubPages'
import { ContributorDashboardPage } from '@/pages/contributor/ContributorDashboardPage'
import {
  ContributorApplicationsPage,
  ContributorEarningsPage,
  ContributorMessagesPage,
  ContributorSettingsPage,
} from '@/pages/contributor/ContributorSubPages'
import { LandingPage } from '@/pages/landing/LandingPage'
import { MessagesGatePage } from '@/pages/messages/MessagesGatePage'
import { ContributorProfilePage } from '@/pages/profile/ContributorProfilePage'
import { TalentDirectoryPage } from '@/pages/profile/TalentDirectoryPage'
import { OpportunityDiscoveryPage } from '@/pages/projects/OpportunityDiscoveryPage'
import { ProjectWorkspacePage } from '@/pages/projects/ProjectWorkspacePage'
import { ProofOfWorkPage } from '@/pages/proof-of-work/ProofOfWorkPage'
import { VerifyCertificatePage } from '@/pages/proof-of-work/VerifyCertificatePage'

export function AppRouter() {
  return (
    <Routes>
        {/* Public marketing & discovery routes */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/opportunities" element={<OpportunityDiscoveryPage />} />
          <Route path="/hiring" element={<HiringPage />} />
          <Route path="/proof-of-work" element={<ProofOfWorkPage />} />
          <Route path="/verify" element={<VerifyCertificatePage />} />
          <Route path="/verify/:certificateNumber" element={<VerifyCertificatePage />} />
          <Route path="/talent" element={<TalentDirectoryPage />} />
          <Route path="/post-project" element={<AIProjectAssistantPage publicShell />} />
          <Route path="/messages" element={<MessagesGatePage />} />
          <Route path="/contributors/:id" element={<ContributorProfilePage />} />
        </Route>

        {/* Authentication routes */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
        </Route>

        {/* Client Dashboard routes */}
        <Route
          element={
            <ProtectedRoute allowedRole="client">
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/client/dashboard" element={<ClientDashboardPage />} />
          <Route path="/client/ai-assistant" element={<AIProjectAssistantPage />} />
          <Route path="/client/projects" element={<ClientProjectsPage />} />
          <Route path="/client/contributors" element={<ClientContributorsPage />} />
          <Route path="/workspace/proj-mensah-pastry" element={<ProjectWorkspacePage />} />
          <Route path="/client/messages" element={<ClientMessagesPage />} />
          <Route path="/client/payments" element={<ClientPaymentsPage />} />
          <Route path="/client/reviews" element={<ClientReviewsPage />} />
          <Route path="/client/settings" element={<ClientSettingsPage />} />
        </Route>

        {/* Contributor Dashboard routes */}
        <Route
          element={
            <ProtectedRoute allowedRole="contributor">
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/contributor/dashboard" element={<ContributorDashboardPage />} />
          <Route path="/contributor/applications" element={<ContributorApplicationsPage />} />
          <Route path="/contributor/earnings" element={<ContributorEarningsPage />} />
          <Route path="/contributor/messages" element={<ContributorMessagesPage />} />
          <Route path="/contributor/settings" element={<ContributorSettingsPage />} />
        </Route>

        {/* Shared Authenticated Workspace */}
        <Route
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/workspace/:projectId" element={<ProjectWorkspacePage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
  )
}
