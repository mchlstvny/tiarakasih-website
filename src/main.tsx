import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { Aplikasi } from '@/app/Aplikasi'
import '@/app/styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Aplikasi />
    </BrowserRouter>
  </StrictMode>,
)
