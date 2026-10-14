import { useState } from 'react'
import { Route, Routes } from 'react-router-dom'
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

  if (!role) {
    return <IdentityGate onSelect={setRole} />
  }

  if (role === 'sdr') {
    return <SdrChat onBack={() => setRole(null)} />
  }

  return (
    <WorkspaceSwitchProvider onSwitch={() => setRole(null)}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<NewRunPage />} />
          <Route path="market-analytics" element={<MarketAnalyticsPage />} />
          {SECTIONS.map((section) => (
            <Route key={section.path} path={section.path} element={<SectionPage section={section} />} />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </WorkspaceSwitchProvider>
  )
}
