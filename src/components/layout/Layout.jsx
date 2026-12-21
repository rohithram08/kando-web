import React, { useState, useEffect, useCallback } from 'react'
import { Outlet, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ErrorBoundary } from 'react-error-boundary'
import Sidebar from './Sidebar'
import Navbar from './Navbar'
import MobileNav from './MobileNav'
import { useCelebrationStore } from '../../store/celebrationStore'
import { lazyWithRetry } from '../../utils/lazyWithRetry'
import { useAlertInbox } from '../../hooks/useAlertInbox'
const CelebrationPortal = lazyWithRetry(() => import('../celebration/CelebrationPortal'))
const Notifications = lazyWithRetry(() => import('./Notifications'))
const SenseiCompanion = lazyWithRetry(() => import('../sensei/SenseiCompanion'))

const MOBILE_BREAKPOINT = 768
const SIDEBAR_OPEN_WIDTH = 256
const SIDEBAR_CLOSED_WIDTH = 72
const COLLAPSE_STORAGE_KEY = 'nihongo-sidebar-collapsed'

const Layout = () => {
  const celebrating = useCelebrationStore(s => Boolean(s.activeCelebration))
  const [secondary, setSecondary] = useState(false)
  useEffect(() => {
    const run = () => setSecondary(true)
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 1000 })
      return () => window.cancelIdleCallback(id)
    }
    const timer = setTimeout(run, 100)
    return () => clearTimeout(timer)
  }, [])
  // Study alerts other learners sent me -> notification bell.
  useAlertInbox()

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_STORAGE_KEY) === '1'
    } catch {
      return false
    }
  })
  const [isMobile, setIsMobile] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  const checkMobile = useCallback(() => {
    const mobile = window.innerWidth < MOBILE_BREAKPOINT
    setIsMobile(mobile)
    if (!mobile) setMobileDrawerOpen(false)
  }, [])

  useEffect(() => {
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => {
      window.removeEventListener('resize', checkMobile)
    }
  }, [checkMobile])

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? '1' : '0')
      } catch {
        /* localStorage unavailable — non-critical */
      }
      return next
    })
  }

  const sidebarWidth = isMobile ? 0 : collapsed ? SIDEBAR_CLOSED_WIDTH : SIDEBAR_OPEN_WIDTH

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground transition-colors duration-300 overflow-x-hidden">
      {/* ── Desktop sidebar: Full height on desktop, starting from top-0 ── */}
      {!isMobile && (
        <div
          className="fixed top-0 left-0 bottom-0 z-40 overflow-hidden transition-all duration-300"
          style={{ width: sidebarWidth }}
        >
          <Sidebar collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
        </div>
      )}

      {/* ── Fixed Navbar: on desktop sits right of sidebar, on mobile spans full width ── */}
      <div
        className="fixed top-0 right-0 z-30 transition-all duration-300"
        style={{ left: isMobile ? 0 : sidebarWidth }}
      >
        <Navbar onMobileMenuToggle={isMobile ? () => setMobileDrawerOpen((prev) => !prev) : undefined} />
      </div>

      {/* ── Body row: main content ── */}
      <div className="flex flex-1 pt-16 w-full min-w-0 overflow-x-hidden">
        {/* Main scrollable content — push right by sidebar width */}
        <main
          className="flex-1 min-w-0 min-h-[calc(100vh-4rem)] pb-24 md:pb-8 flex flex-col justify-between overflow-x-hidden transition-[margin-left] duration-300 ease-in-out"
          style={{
            marginLeft: isMobile ? 0 : sidebarWidth,
          }}
        >
          <div className="max-w-[1440px] 2xl:max-w-[1536px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-5 min-w-0">
            <Outlet />
          </div>

          <footer className="max-w-[1440px] 2xl:max-w-[1536px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-6 pb-4 mt-8 border-t border-border/50 text-2xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
            <span>© {new Date().getFullYear()} Kando Japanese</span>
            <nav className="flex flex-wrap items-center gap-3.5 pr-14 md:pr-16" aria-label="Legal and support">
              <Link to="/about" className="hover:text-foreground transition-colors">About</Link>
              <Link to="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-foreground transition-colors">Terms</Link>
              <Link to="/credits" className="hover:text-foreground transition-colors">Credits</Link>
              <Link to="/contact" className="hover:text-foreground transition-colors">Contact</Link>
            </nav>
          </footer>
        </main>
      </div>

      {/* ── Mobile bottom nav ── */}
      {isMobile && <MobileNav onMoreClick={() => setMobileDrawerOpen(true)} />}

      {/* ── Mobile sidebar drawer ── */}
      <AnimatePresence>
        {isMobile && mobileDrawerOpen && (
          <>
            <motion.div
              key="overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileDrawerOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              key="drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="fixed top-0 left-0 h-full z-50"
            >
              <Sidebar isMobileDrawer onClose={() => setMobileDrawerOpen(false)} />
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <ErrorBoundary fallback={null}>
        <React.Suspense fallback={null}>
          {secondary && <SenseiCompanion />}
        </React.Suspense>
      </ErrorBoundary>

      {/* ── Global 2D Celebration Portal (Level Up, XP Gain, Streak Step) ── */}
      <ErrorBoundary fallback={null}>
        <React.Suspense fallback={null}>{secondary && <Notifications />}</React.Suspense>
      </ErrorBoundary>
      <ErrorBoundary fallback={null}>
        <React.Suspense fallback={null}>{celebrating && <CelebrationPortal />}</React.Suspense>
      </ErrorBoundary>
    </div>
  )
}

export default Layout
