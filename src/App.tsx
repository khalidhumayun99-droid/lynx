import { useEffect, useState } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AppLayout } from '@/components/app-layout'
import { IdentityGate, type SirDestination, type UserRole } from '@/components/identity-gate'
import { SdrChat } from '@/components/sdr-chat'
import { NewRunPage } from '@/pages/new-run'
import { NotFoundPage } from '@/pages/not-found'
import { SectionPage } from '@/pages/section-page'
import { SECTIONS } from '@/lib/sections'
import { MarketAnalyticsPage, MarketIntelligencePage } from '@/features/karan/market-analytics/page'
import { DomainEngineLivePage } from '@/features/karan/domain-engine/page'
import { WorkspaceSwitchProvider } from '@/lib/workspace-switch'

export function App() {
  const [role, setRole] = useState<UserRole | null>(null)
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // These are direct, shareable browser URLs. The workspace selector is a
  // presentation choice, never authentication or authorization.
  const isDirectSdrChat = pathname.toLowerCase() === '/sdrchat'
  const isMarketIntelligence = pathname.toLowerCase() === '/marketintelligence' ||
    pathname.toLowerCase().startsWith('/marketintelligence/')
  const isLegacyMarketAnalytics = pathname.toLowerCase() === '/market-analytics'
  const isCoeOps = pathname.toLowerCase() === '/coeops'
  const isMarketRoute = isMarketIntelligence || isLegacyMarketAnalytics

  useEffect(() => {
    // A direct Market Intelligence link should also keep the SIR shell
    // available when the visitor later navigates to another SIR page.
    if (isMarketRoute || isCoeOps) setRole('sir')
  }, [isMarketRoute, isCoeOps])

  function switchWorkspace() {
    setRole(null)
    navigate('/')
  }

  function selectWorkspace(nextRole: UserRole) {
    setRole(nextRole)
    navigate(nextRole === 'sdr' ? '/SDRChat' : '/')
  }

  function selectSirDestination(destination: SirDestination) {
    setRole('sir')

    if (destination === 'domain-engine') {
      navigate('/')
      return
    }

    if (destination === 'market-intelligence') {
      navigate('/MarketIntelligence')
      return
    }

    navigate('/COEOps')
  }

  if (!role && !isDirectSdrChat && !isMarketRoute && !isCoeOps) {
    return (
      <IdentityGate
        onSelect={selectWorkspace}
        onSelectSirDestination={selectSirDestination}
      />
    )
  }

  // Browser Back from /SDRChat must not leave an SDR-only view at '/'.
  if (role === 'sdr' && !isDirectSdrChat && !isMarketRoute && !isCoeOps) {
    return (
      <IdentityGate
        onSelect={selectWorkspace}
        onSelectSirDestination={selectSirDestination}
      />
    )
  }

  return (
    <WorkspaceSwitchProvider onSwitch={switchWorkspace}>
      <Routes>
        <Route path="SDRChat" element={<SdrChat onBack={switchWorkspace} />} />
        <Route element={<AppLayout />}>
          <Route index element={<DomainEngineLivePage />} />
          <Route path="ProspectingPreview" element={<NewRunPage />} />
          <Route path="market-analytics" element={<MarketAnalyticsPage />} />
          <Route path="MarketIntelligence" element={<MarketIntelligencePage />}>
            <Route index element={null} />
            <Route path="internal" element={null} />
            <Route path="external" element={null} />
            <Route path="implications" element={null} />
            <Route path="evidence" element={null} />
          </Route>
          <Route
            path="COEOps"
            element={
              <SectionPage
                section={{
                  path: 'COEOps',
                  group: 'SIR',
                  title: 'COE OPS',
                  body: 'COE operations workspace shell. Feature modules can be connected here without changing Domain Engine or Market Intelligence.',
                }}
              />
            }
          />
          {SECTIONS.map((section) => (
            <Route key={section.path} path={section.path} element={<SectionPage section={section} />} />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </WorkspaceSwitchProvider>
  )
}
