import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './style.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { OperationsHubPage } from '../src/features/operations/page'

// Standalone mount: no LYNX App, user-role selector, or unrelated page routes.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <OperationsHubPage />
  </StrictMode>,
)
