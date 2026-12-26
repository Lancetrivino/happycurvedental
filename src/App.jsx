import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import ServiceCategory from './pages/ServiceCategory'
import ServiceDetail from './pages/ServiceDetail'
import PriceList from './pages/PriceList'
import About from './pages/About'
import Contact from './pages/Contact'
import Book from './pages/Book'
import Privacy from './pages/Privacy'
import NotFound from './pages/NotFound'
import { loadClinicInfo, useClinicInfo } from './lib/clinicInfo'

// Loaded only when staff open it, so patients never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'))

export default function App() {
  // Show the hours and prices staff set in Admin. The public pages work without it.
  useClinicInfo()
  const isAdmin = useLocation().pathname.startsWith('/admin')
  useEffect(() => {
    if (!isAdmin) loadClinicInfo().catch(() => {})
  }, [isAdmin])

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="services/:slug" element={<ServiceCategory />} />
        <Route path="services/:slug/:service" element={<ServiceDetail />} />
        <Route path="prices" element={<PriceList />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="book" element={<Book />} />
        <Route path="privacy" element={<Privacy />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      {/* Staff dashboard has its own layout (no public nav/footer) */}
      <Route path="admin/*" element={<Suspense fallback={null}><AdminApp /></Suspense>} />
    </Routes>
  )
}
