"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { authService, type SignupCredentials } from "@/lib/auth"
import { notifications } from "@/lib/notifications"
import { ArrowLeft } from "lucide-react"

interface AdminSignupFormProps {
  onSignupSuccess: () => void
  onBack: () => void
}

export function AdminSignupForm({ onSignupSuccess, onBack }: AdminSignupFormProps) {
  const [credentials, setCredentials] = useState<SignupCredentials>({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "admin",
    name: "",
    schoolId: "",
    schoolName: "",
  })
  const [isLoading, setIsLoading] = useState(false)
  const [usernameSuggestions, setUsernameSuggestions] = useState<string[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [generalError, setGeneralError] = useState<string>("")

  const handleNameChange = (name: string) => {
    setCredentials((prev) => ({ ...prev, name }))
    if (name.length > 2) {
      const suggestions = authService.getSuggestedUsernames(name)
      setUsernameSuggestions(suggestions)
    }
    setFieldErrors((prev) => ({ ...prev, name: "" }))
  }

  const handleSuggestionClick = (suggestion: string) => {
    setCredentials((prev) => ({ ...prev, username: suggestion }))
    setShowSuggestions(false)
    setFieldErrors((prev) => ({ ...prev, username: "" }))
  }

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {}

    if (!credentials.name.trim()) {
      newErrors.name = "Admin name is required"
    }

    if (!credentials.username.trim()) {
      newErrors.username = "Username is required"
    } else if (credentials.username.length < 3) {
      newErrors.username = "Username must be at least 3 characters"
    } else if (!/^[a-zA-Z0-9_]+$/.test(credentials.username)) {
      newErrors.username = "Username can only contain letters, numbers, and underscores"
    }

    if (!credentials.email.trim()) {
      newErrors.email = "Email is required"
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(credentials.email)) {
      newErrors.email = "Please enter a valid email address"
    }

    if (!credentials.password) {
      newErrors.password = "Password is required"
    } else if (credentials.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters"
    }

    if (!credentials.confirmPassword) {
      newErrors.confirmPassword = "Please confirm your password"
    } else if (credentials.password !== credentials.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match"
    }

    setFieldErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setGeneralError("")

    if (!validateForm()) {
      setGeneralError("Please fix the errors below to continue")
      return
    }

    setIsLoading(true)

    try {
      const result = await authService.signup(credentials)

      if (result.success) {
        notifications.success(
          "Admin Account Created",
          `Welcome ${result.user.name}! Please set up your school information in Settings.`,
        )
        setTimeout(() => {
          onSignupSuccess()
        }, 1500)
      } else {
        const errorMessage = result.error || "Failed to create account"

        if (errorMessage.includes("Email already registered") || errorMessage.includes("already in use")) {
          setGeneralError("This email is already registered. Please use a different email or try logging in.")
          setFieldErrors((prev) => ({ ...prev, email: "Email already in use" }))
        } else if (errorMessage.includes("already taken") || errorMessage.includes("reserved")) {
          setGeneralError(`Username ${credentials.username} is already taken. Try one of the suggestions above.`)
          setFieldErrors((prev) => ({ ...prev, username: "Username already taken" }))
          setShowSuggestions(true)
        } else {
          setGeneralError(errorMessage)
        }

        notifications.error("Signup Failed", errorMessage)
      }
    } catch (error) {
      setGeneralError("An unexpected error occurred. Please try again.")
      notifications.error("Signup Error", "An unexpected error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  const renderFieldError = (fieldName: string) => {
    if (fieldErrors[fieldName]) {
      return (
        <p className="text-sm text-red-600 mt-1 flex items-center">
          <span className="mr-1">⚠</span>
          {fieldErrors[fieldName]}
        </p>
      )
    }
    return null
  }

  return (
    <div className="auth-background flex items-center justify-center min-h-screen p-0 md:p-4">
      <Card className="auth-card w-full h-full md:h-auto md:max-w-md md:rounded-lg rounded-none border-0 md:border overflow-y-auto">
        <CardHeader className="text-center space-y-2 pt-8 md:pt-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={onBack}
            className="absolute left-4 top-4 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <CardTitle className="text-2xl font-bold text-primary">Create Admin Account</CardTitle>
          <CardDescription className="text-muted-foreground">
            Register as an administrator for your school
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-8">
          {generalError && (
            <div className="bg-red-50 border border-red-300 rounded-lg p-4 mb-4 text-sm">
              <p className="text-red-800 font-semibold flex items-start">
                <span className="mr-2 text-lg">✕</span>
                <span>{generalError}</span>
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name" className="text-foreground">
                Admin Name
              </Label>
              <Input
                id="name"
                type="text"
                placeholder="Enter your full name"
                value={credentials.name}
                onChange={(e) => handleNameChange(e.target.value)}
                required
                className={`bg-background border-border text-foreground h-12 ${
                  fieldErrors.name ? "border-red-500 border-2" : ""
                }`}
              />
              {renderFieldError("name")}
            </div>

            <div className="space-y-2">
              <Label htmlFor="username" className="text-foreground">
                Username
              </Label>
              <Input
                id="username"
                type="text"
                placeholder="Choose a unique username"
                value={credentials.username}
                onChange={(e) => {
                  setCredentials((prev) => ({ ...prev, username: e.target.value }))
                  setFieldErrors((prev) => ({ ...prev, username: "" }))
                }}
                onFocus={() => setShowSuggestions(usernameSuggestions.length > 0)}
                required
                minLength={3}
                pattern="[a-zA-Z0-9_]+"
                title="Username can only contain letters, numbers, and underscores"
                className={`bg-background border-border text-foreground h-12 ${
                  fieldErrors.username ? "border-red-500 border-2" : ""
                }`}
              />
              {renderFieldError("username")}
              {showSuggestions && usernameSuggestions.length > 0 && (
                <div className="bg-muted border border-border rounded-md p-2 text-sm">
                  <p className="text-muted-foreground mb-1">Suggested usernames:</p>
                  <div className="flex flex-wrap gap-1">
                    {usernameSuggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => handleSuggestionClick(suggestion)}
                        className="px-2 py-1 bg-primary/10 text-primary rounded hover:bg-primary/20 transition-colors"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="text-foreground">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email address"
                value={credentials.email}
                onChange={(e) => {
                  setCredentials((prev) => ({ ...prev, email: e.target.value }))
                  setFieldErrors((prev) => ({ ...prev, email: "" }))
                }}
                required
                className={`bg-background border-border text-foreground h-12 ${
                  fieldErrors.email ? "border-red-500 border-2" : ""
                }`}
              />
              {renderFieldError("email")}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-foreground">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                placeholder="Create a password (min 6 characters)"
                value={credentials.password}
                onChange={(e) => {
                  setCredentials((prev) => ({ ...prev, password: e.target.value }))
                  setFieldErrors((prev) => ({ ...prev, password: "" }))
                }}
                required
                minLength={6}
                className={`bg-background border-border text-foreground h-12 ${
                  fieldErrors.password ? "border-red-500 border-2" : ""
                }`}
              />
              {renderFieldError("password")}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-foreground">
                Confirm Password
              </Label>
              <Input
                id="confirmPassword"
                type="password"
                placeholder="Confirm your password"
                value={credentials.confirmPassword}
                onChange={(e) => {
                  setCredentials((prev) => ({ ...prev, confirmPassword: e.target.value }))
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: "" }))
                }}
                required
                minLength={6}
                className={`bg-background border-border text-foreground h-12 ${
                  fieldErrors.confirmPassword ? "border-red-500 border-2" : ""
                }`}
              />
              {renderFieldError("confirmPassword")}
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
              <p className="text-xs text-blue-800">
                <strong>Note:</strong> After creating your account, you'll need to set up your School Name and School ID
                (max 10 characters) in the Settings page.
              </p>
            </div>

            <Button type="submit" className="w-full h-12 text-base" disabled={isLoading}>
              {isLoading ? "Creating Admin Account..." : "Create Admin Account"}
            </Button>
          </form>

          <div className="mt-6 pt-4 border-t border-border space-y-2 text-xs text-muted-foreground">
            <p>
              <strong className="text-foreground">Admin Account Responsibilities:</strong>
            </p>
            <ul className="list-disc list-inside space-y-1">
              <li>Create and manage teacher accounts with secure credentials</li>
              <li>Register students and organize them by grade and section</li>
              <li>Monitor and review attendance records</li>
              <li>Generate reports and analytics</li>
              <li>Configure school settings and system preferences</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
