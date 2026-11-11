import { useEffect, useState } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AppLayout } from '@/components/app-layout'
import { IdentityGate, type SirDestination, type UserRole } from '@/components/identity-gate'
import { SdrChat } from '@/components/sdr-chat'
import { SdrWorkspaceHome, SdrMindMapPage } from '@/features/sdr/workspace'
import { SdrInsightsPage } from '../insights/page'
import { NewRunPage } from '@/pages/new-run'
import { NotFoundPage } from '@/pages/not-found'
import { SectionPage } from '@/pages/section-page'
import { SECTIONS } from '@/lib/sections'
import { MarketAnalyticsPage, MarketIntelligencePage } from '@/features/karan/market-analytics/page'
import { DomainEngineLivePage } from '@/features/karan/domain-engine/page'
import { WorkspaceSwitchProvider } from '@/lib/workspace-switch'
import { OperationsHubPage } from '@/features/operations/page'

export function App() {
  const [role, setRole] = useState<UserRole | null>(null)
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // These are direct, shareable browser URLs. The workspace selector is a
  // presentation choice, never authentication or authorization.
  const isDirectSdrChat = pathname.toLowerCase() === '/sdrchat'
  const isSdrWorkspace = ['/sdr', '/sdr/insights', '/sdr/mindmap'].includes(pathname.toLowerCase())
  const isMarketIntelligence = pathname.toLowerCase() === '/marketintelligence' ||
    pathname.toLowerCase().startsWith('/marketintelligence/')
  const isLegacyMarketAnalytics = pathname.toLowerCase() === '/market-analytics'
  const isMarketRoute = isMarketIntelligence || isLegacyMarketAnalytics
  const isOperationsRoute = ['/operations', '/coeops'].includes(pathname.toLowerCase())

  useEffect(() => {
    // A direct Market Intelligence link should also keep the SIR shell
    // available when the visitor later navigates to another SIR page.
    if (isSdrWorkspace || isDirectSdrChat) setRole('sdr')
    else if (isMarketRoute || isOperationsRoute) setRole('sir')
  }, [isDirectSdrChat, isSdrWorkspace, isMarketRoute, isOperationsRoute])

  function switchWorkspace() {
    setRole(null)
    navigate('/')
  }

  function selectWorkspace(nextRole: UserRole) {
    setRole(nextRole)
    navigate(nextRole === 'sdr' ? '/SDR' : '/')
  }

  function selectSirDestination(destination: SirDestination) {
    setRole('sir')

    if (destination === 'operations') {
      navigate('/COEOps')
      return
    }

    if (destination === 'market-intelligence') {
      navigate('/MarketIntelligence')
      return
    }

    navigate('/')
  }

  if (!role && !isDirectSdrChat && !isSdrWorkspace && !isMarketRoute && !isOperationsRoute) {
    return (
      <IdentityGate
        onSelect={selectWorkspace}
        onSelectSirDestination={selectSirDestination}
      />
    )
  }

  // Browser Back from an SDR page must still show the workspace selector at '/'.
  if (role === 'sdr' && !isDirectSdrChat && !isSdrWorkspace && !isMarketRoute && !isOperationsRoute) {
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
        <Route path="SDR" element={<SdrWorkspaceHome />} />
        <Route path="SDR/Insights" element={<SdrInsightsPage />} />
        <Route path="SDR/MindMap" element={<SdrMindMapPage />} />
        <Route path="SDRChat" element={<SdrChat onBack={switchWorkspace} />} />
        <Route element={<AppLayout />}>
          <Route index element={<DomainEngineLivePage />} />
          <Route path="ProspectingPreview" element={<NewRunPage />} />
          <Route path="market-analytics" element={<MarketAnalyticsPage />} />
          <Route path="operations" element={<OperationsHubPage />} />
          <Route path="COEOps" element={<OperationsHubPage />} />
          <Route path="MarketIntelligence" element={<MarketIntelligencePage />}>
            <Route index element={null} />
            <Route path="internal" element={null} />
            <Route path="external" element={null} />
            <Route path="implications" element={null} />
            <Route path="evidence" element={null} />
          </Route>
          {SECTIONS.map((section) => (
            <Route key={section.path} path={section.path} element={<SectionPage section={section} />} />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </WorkspaceSwitchProvider>
  )
}
