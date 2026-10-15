import { useEffect, useState } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AppLayout } from '@/components/app-layout'
import { IdentityGate, type UserRole } from '@/components/identity-gate'
import { SdrChat } from '@/components/sdr-chat'
import { NewRunPage } from '@/pages/new-run'
import { NotFoundPage } from '@/pages/not-found'
import { SectionPage } from '@/pages/section-page'
import { SECTIONS } from '@/lib/sections'
import { MarketAnalyticsPage } from '@/features/karan/market-analytics/page'
import { WorkspaceSwitchProvider } from '@/lib/workspace-switch'

export function App() {
  const [role, setRole] = useState<UserRole | null>(null)
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // These are direct, shareable browser URLs. The workspace selector is a
  // presentation choice, never authentication or authorization.
  const isDirectSdrChat = pathname.toLowerCase() === '/sdrchat'
  const isMarketIntelligence = pathname.toLowerCase() === '/marketintelligence'
  const isLegacyMarketAnalytics = pathname.toLowerCase() === '/market-analytics'
  const isMarketRoute = isMarketIntelligence || isLegacyMarketAnalytics

  useEffect(() => {
    // A direct Market Intelligence link should also keep the SIR shell
    // available when the visitor later navigates to another SIR page.
    if (isMarketRoute) setRole('sir')
  }, [isMarketRoute])

  function switchWorkspace() {
    setRole(null)
    navigate('/')
  }

  function selectWorkspace(nextRole: UserRole) {
    setRole(nextRole)
    navigate(nextRole === 'sdr' ? '/SDRChat' : '/')
  }

  if (!role && !isDirectSdrChat && !isMarketRoute) {
    return <IdentityGate onSelect={selectWorkspace} />
  }

  // Browser Back from /SDRChat must not leave an SDR-only view at '/'.
  if (role === 'sdr' && !isDirectSdrChat && !isMarketRoute) {
    return <IdentityGate onSelect={selectWorkspace} />
  }

  return (
    <WorkspaceSwitchProvider onSwitch={switchWorkspace}>
      <Routes>
        <Route path="SDRChat" element={<SdrChat onBack={switchWorkspace} />} />
        <Route element={<AppLayout />}>
          <Route index element={<NewRunPage />} />
          <Route path="market-analytics" element={<MarketAnalyticsPage />} />
          <Route path="MarketIntelligence" element={<MarketAnalyticsPage />} />
          {SECTIONS.map((section) => (
            <Route key={section.path} path={section.path} element={<SectionPage section={section} />} />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </WorkspaceSwitchProvider>
  )
}
