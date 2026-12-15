import { AuthShell } from '@/components/auth/AuthShell'
import { IndividualSignupFlow } from '@/components/auth/IndividualSignupFlow'

export function SignupPage() {
  return (
    <AuthShell
      activeTab="individual"
      title="Create individual account"
      subtitle="Sign up, verify your email, and set up your exam profile."
      maxWidthClass="max-w-[580px]"
    >
      <IndividualSignupFlow />
    </AuthShell>
  )
}