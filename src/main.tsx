import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './styles/globals.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import {isOgPreview,installPreviewTransport} from './features/lynx-og/preview-client'

installPreviewTransport()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={isOgPreview?'/preview':undefined}>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
