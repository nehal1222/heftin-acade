import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AuthShell } from '@/components/auth/AuthShell'
import { IndividualSignupFlow } from '@/components/auth/IndividualSignupFlow'
import { ROUTES } from '@/lib/constants'

interface SignupPageProps {
  defaultMode?: 'b2b' | 'indiv'
}

export function SignupPage({ defaultMode }: SignupPageProps) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const urlMode = searchParams.get('mode')

  useEffect(() => {
    if (urlMode === 'b2b' || defaultMode === 'b2b') {
      navigate(ROUTES.REQUEST_ACCESS, { replace: true })
    }
  }, [defaultMode, navigate, urlMode])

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