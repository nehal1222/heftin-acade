import { AuthShell } from '@/components/auth/AuthShell'
import { IndividualSignupFlow } from '@/components/auth/IndividualSignupFlow'

export function SignupPage() {
  return (
    <AuthShell
      activeTab="signup"
      title="Sign Up"
      subtitle="Create your profile, verify your email, and set up your preferences."
      maxWidthClass="max-w-[580px]"
    >
      <IndividualSignupFlow />
    </AuthShell>
  )
}