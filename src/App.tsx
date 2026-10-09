import { Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/components/app-layout'
import { NewRunPage } from '@/pages/new-run'
import { NotFoundPage } from '@/pages/not-found'
import { SectionPage } from '@/pages/section-page'
import { SECTIONS } from '@/lib/sections'
import { MarketAnalyticsPage } from '@/features/karan/market-analytics/page'

export function App() {
  return (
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
  )
}
