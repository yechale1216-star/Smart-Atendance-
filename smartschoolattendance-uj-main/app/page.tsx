"use client"

import { useState, useEffect } from "react"
import dynamic from "next/dynamic"
import { AuthWrapper } from "@/components/auth-wrapper"
import { SchoolSetup } from "@/components/school-setup"
import { Header } from "@/components/header"
import { Navigation } from "@/components/navigation"
import { Dashboard } from "@/components/dashboard"
import { StudentManagement } from "@/components/student-management"
import { TeacherManagement } from "@/components/teacher-management"
import { AttendanceTracking } from "@/components/attendance-tracking"
import { Reports } from "@/components/reports"
import { Settings } from "@/components/settings"
import { OfflineIndicator } from "@/components/offline-indicator"
import { SyncManager } from "@/components/sync-manager"
import { authService } from "@/lib/auth"
import { TeacherAssignmentManagement } from "@/components/teacher-assignment-management"
import { UserProfile } from "@/components/user-profile"
import { ErrorBoundary } from "@/components/error-boundary"

// Lazy load PWA Install component
const PWAInstall = dynamic(() => import("@/components/pwa-install").then(mod => ({ default: mod.PWAInstall })), {
  ssr: false,
})

export default function Home() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [activeTab, setActiveTab] = useState("dashboard")
  const [isLoading, setIsLoading] = useState(true)
  const [needsSchoolSetup, setNeedsSchoolSetup] = useState(false)

  useEffect(() => {
    const registerServiceWorker = async () => {
      if ("serviceWorker" in navigator) {
        const isProduction = !window.location.hostname.includes("vusercontent")

        if (!isProduction) {
          console.log("[v0] Skipping service worker in preview environment. PWA will work on production deployment.")
          return
        }

        try {
          console.log("[v0] Registering service worker for production:", window.location.hostname)

          const registration = await navigator.serviceWorker.register("/sw.js", {
            scope: "/",
            updateViaCache: "none",
          })

          console.log("[v0] Service worker registered successfully:", registration)

          setInterval(() => {
            registration.update()
          }, 60000)
        } catch (error: any) {
          console.error("[v0] Service worker registration error:", error?.message || error)
        }
      }
    }

    registerServiceWorker()
  }, [])

  useEffect(() => {
    // Check authentication status
    const initializeApp = async () => {
      const authenticated = authService.isAuthenticated()
      setIsAuthenticated(authenticated)

      if (authenticated) {
        const user = authService.getCurrentUser()
        if (user?.role === "admin" && !user?.schoolId) {
          setNeedsSchoolSetup(true)
        }
      }

      setIsLoading(false)
    }

    initializeApp()
  }, [])

  const handleAuthSuccess = () => {
    setIsAuthenticated(true)
    const user = authService.getCurrentUser()
    if (user?.role === "admin" && !user?.schoolId) {
      setNeedsSchoolSetup(true)
    }
  }

  const handleSchoolSetupComplete = () => {
    setNeedsSchoolSetup(false)
    window.location.reload()
  }

  const handleLogout = () => {
    setIsAuthenticated(false)
    setNeedsSchoolSetup(false)
    setActiveTab("dashboard")
  }

  const handleNavigate = (tab: string) => {
    setActiveTab(tab)
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <AuthWrapper onAuthSuccess={handleAuthSuccess} />
  }

  if (needsSchoolSetup) {
    return <SchoolSetup onSetupComplete={handleSchoolSetupComplete} />
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <OfflineIndicator />
      <SyncManager />
      <Header onLogout={handleLogout} />
      <Navigation activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-lg shadow p-6">
          <ErrorBoundary>
            {activeTab === "dashboard" && <Dashboard onNavigate={handleNavigate} />}
            {activeTab === "students" && <StudentManagement />}
            {activeTab === "teachers" && authService.isAdmin() && <TeacherManagement />}
            {activeTab === "attendance" && <AttendanceTracking />}
            {activeTab === "reports" && <Reports />}
            {activeTab === "teacher-assignments" && authService.isAdmin() && <TeacherAssignmentManagement />}
            {activeTab === "settings" && authService.isAdmin() && <Settings />}
            {activeTab === "profile" && <UserProfile />}
          </ErrorBoundary>
        </div>
      </main>

      <PWAInstall />
    </div>
  )
}
