import 'bootstrap/js/dist/collapse'
import 'bootstrap/js/dist/dropdown'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router'
import { Analytics } from '@vercel/analytics/react'
import { AuthProvider } from './auth'
import { BanGuard } from './components/BanGuard'
import { Nav } from './components/Nav'
import { AdminPage } from './pages/Admin'
import { LogInPage, SignUpPage } from './pages/Auth'
import { GuidePage } from './pages/Guide'
import { HistoryPage } from './pages/History'
import { Home } from './pages/Home'
import { LevelPage } from './pages/Level'
import { RandomPage, RecentPage, SearchPage } from './pages/Lists'
import { SettingsPage } from './pages/Settings'

// The editor is the only page that needs Tiptap.
const EditPage = lazy(() => import('./pages/Edit'))

function Pages() {
  const { pathname } = useLocation()
  return (
    <>
      {/* Keyed by path so menus close and page state resets on navigation. */}
      <Nav key={`nav:${pathname}`} />
      <BanGuard />
      <main className="container-xl mt-3 mb-5 pb-5" key={pathname}>
        <Suspense fallback={<p>Loading</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/level/:level" element={<LevelPage />} />
            <Route path="/g/:slug" element={<GuidePage />} />
            <Route path="/g/:slug/edit" element={<EditPage />} />
            <Route path="/g/:slug/history" element={<HistoryPage />} />
            <Route path="/new" element={<EditPage />} />
            <Route path="/recent" element={<RecentPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/random" element={<RandomPage />} />
            <Route path="/login" element={<LogInPage />} />
            <Route path="/signup" element={<SignUpPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<p>Not found. <Link to="/">Home</Link></p>} />
          </Routes>
        </Suspense>
      </main>
    </>
  )
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Pages />
        <Analytics />
      </BrowserRouter>
    </AuthProvider>
  )
}
