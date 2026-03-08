"use client"

import type React from "react"
import { Info } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { authService, type LoginCredentials } from "@/lib/auth"
import { notifications } from "@/lib/notifications"

interface LoginFormProps {
  onLoginSuccess: () => void
  onShowForgotPassword: () => void
  onShowAdminSignup?: () => void
}

export function LoginForm({ onLoginSuccess, onShowForgotPassword, onShowAdminSignup }: LoginFormProps) {
  const [credentials, setCredentials] = useState<LoginCredentials>({
    email: "",
    password: "",
  })
  const [isLoading, setIsLoading] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError(null)

    if (!credentials.email || !credentials.password) {
      const errorMsg = "Please fill in all fields"
      setLoginError(errorMsg)
      notifications.error("Validation Error", errorMsg)
      return
    }

    if (!credentials.email.includes("@")) {
      const errorMsg = "Please enter a valid email address"
      setLoginError(errorMsg)
      notifications.error("Validation Error", errorMsg)
      return
    }

    if (credentials.password.length < 6) {
      const errorMsg = "Password must be at least 6 characters long"
      setLoginError(errorMsg)
      notifications.error("Validation Error", errorMsg)
      return
    }

    setIsLoading(true)

    try {
      const result = await authService.login({
        email: credentials.email,
        password: credentials.password,
      })

      if (result.success) {
        setLoginError(null)
        notifications.success("Welcome Back!", `${result.user?.name || "User"}, you've successfully logged in.`)
        onLoginSuccess()
      } else {
        const errorMessage = result.error || "Invalid email or password"
        setLoginError(errorMessage)
        notifications.error("Login Failed", errorMessage)
      }
    } catch (error) {
      const errorMsg = "An unexpected error occurred. Please try again."
      setLoginError(errorMsg)
      notifications.error("Login Error", errorMsg)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="auth-background flex items-center justify-center min-h-screen p-0 md:p-4">
      <div className="w-full h-full md:h-auto md:max-w-md flex flex-col">
        {/* Hero Image Section - Desktop Only */}
        <div className="hidden md:flex bg-gradient-to-b from-blue-50 to-white rounded-t-lg p-6 items-center justify-center border-b border-gray-200">
          <img 
            src="/school-hero.png" 
            alt="Teacher in classroom" 
            className="w-full h-48 object-cover rounded-lg"
          />
        </div>

        <Card className="auth-card w-full h-full md:h-auto md:max-w-md rounded-none md:rounded-b-lg border-0 md:border md:border-t-0">
          <CardHeader className="text-center space-y-2 pt-8 md:pt-6 md:hidden">
            <CardTitle className="text-2xl font-bold text-primary">Zetime</CardTitle>
            <CardDescription className="text-muted-foreground">School Attendance System</CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-8">
            {loginError && (
              <Alert className="mb-4 bg-red-50 border-red-200">
                <AlertDescription className="text-red-800 text-sm font-medium">{loginError}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-foreground">
                  Email Address
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  value={credentials.email}
                  onChange={(e) => {
                    setCredentials((prev) => ({ ...prev, email: e.target.value }))
                    setLoginError(null)
                  }}
                  required
                  className="bg-background border-border text-foreground h-12"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-foreground">
                  Password
                </Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={credentials.password}
                  onChange={(e) => {
                    setCredentials((prev) => ({ ...prev, password: e.target.value }))
                    setLoginError(null)
                  }}
                  required
                  className="bg-background border-border text-foreground h-12"
                />
              </div>

              <Button type="submit" className="w-full h-12 text-base" disabled={isLoading}>
                {isLoading ? "Logging in..." : "Login"}
              </Button>
            </form>

            <div className="mt-6 space-y-3 text-center">
              <Button
                variant="link"
                onClick={onShowForgotPassword}
                className="text-sm text-primary hover:text-primary/80"
              >
                Forgot your password?
              </Button>

              {onShowAdminSignup && (
                <div className="pt-2 border-t border-border">
                  <Button
                    variant="link"
                    onClick={onShowAdminSignup}
                    className="text-sm text-primary hover:text-primary/80"
                  >
                    Create Admin Account
                  </Button>
                </div>
              )}
            </div>

            <div className="mt-6 space-y-3">
              <Alert className="bg-blue-50 border-blue-200">
                <Info className="h-4 w-4 text-blue-600" />
                <AlertDescription className="text-blue-800 text-xs">
                  <strong>For Teachers:</strong> Your school administrator will create your account and provide you with
                  your login email and password. Your school will be automatically detected during login.
                </AlertDescription>
              </Alert>

              <Alert className="bg-amber-50 border-amber-200">
                <Info className="h-4 w-4 text-amber-600" />
                <AlertDescription className="text-amber-800 text-xs">
                  <strong>For Administrators:</strong> Create your admin account to manage teachers, students, and
                  attendance records for your school. You will have full access to all system features including
                  reporting and data management.
                </AlertDescription>
              </Alert>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
