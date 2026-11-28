import { StrictMode, lazy, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { Loading } from './ui'
import './style.css'

const Admin = lazy(() => import('./admin'))
const Guest = lazy(() => import('./guest'))
const path = window.location.pathname.replace(/\/+$/, '') || '/'
const isAdmin = path === '/' || path === '/admin'
const guestSlug = path.match(/^\/wifi\/([a-z0-9]+(?:-[a-z0-9]+)*)$/)?.[1]
if (!isAdmin) document.title = 'Wi-Fi para convidados | LOCALWAY'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<main className="center-page"><Loading /></main>}>
      {isAdmin ? <Admin /> : <Guest slug={guestSlug && guestSlug.length <= 80 ? guestSlug : undefined} />}
    </Suspense>
  </StrictMode>,
)
