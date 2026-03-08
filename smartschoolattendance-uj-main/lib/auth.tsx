import { apiClient } from "./api-client"

export interface User {
  id: string
  username: string
  email: string
  role: "admin" | "teacher"
  name: string
  schoolId: string
  schoolName: string
  created_at: string
  teacherId?: string
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface SignupCredentials {
  email: string
  password: string
  confirmPassword: string
  role: "admin" | "teacher"
  name: string
  schoolId?: string
  schoolName?: string
  username?: string
}

class AuthService {
  private readonly CURRENT_USER_KEY = "attendance_current_user"

  private isClient(): boolean {
    return typeof window !== "undefined" && typeof localStorage !== "undefined"
  }

  async login(credentials: {
    email: string
    password: string
  }): Promise<{ user: User | null; success: boolean; error?: string }> {
    try {
      const result = await apiClient.login(credentials.email, credentials.password)

      if (result.success && result.user) {
        const user: User = {
          id: result.user.id,
          username: result.user.username || result.user.email.split("@")[0],
          email: result.user.email,
          role: result.user.role,
          name: result.user.name,
          schoolId: result.user.schoolId,
          schoolName: result.user.schoolName,
          teacherId: result.user.teacherId,
          created_at: new Date().toISOString(),
        }

        if (this.isClient()) {
          localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(user))

          const { db } = await import("./database")
          if (result.user.schoolId) {
            db.initializeSchoolData(result.user.schoolId)
          }
        }

        return {
          user,
          success: true,
        }
      }

      return {
        user: null,
        success: false,
        error: result.error || "Invalid credentials",
      }
    } catch (error: any) {
      console.error("[v0] Login error:", error)
      return {
        user: null,
        success: false,
        error: error.message || "Login failed. Please try again.",
      }
    }
  }

  async logout(): Promise<void> {
    if (this.isClient()) {
      localStorage.removeItem(this.CURRENT_USER_KEY)
    }
  }

  getCurrentUser(): User | null {
    if (!this.isClient()) return null

    try {
      const data = localStorage.getItem(this.CURRENT_USER_KEY)
      return data ? JSON.parse(data) : null
    } catch (error) {
      console.error("Error getting current user:", error)
      return null
    }
  }

  isAuthenticated(): boolean {
    return this.getCurrentUser() !== null
  }

  hasRole(role: "admin" | "teacher"): boolean {
    const user = this.getCurrentUser()
    return user?.role === role
  }

  isAdmin(): boolean {
    return this.hasRole("admin")
  }

  isTeacher(): boolean {
    return this.hasRole("teacher")
  }

  async signup(credentials: SignupCredentials): Promise<{ user: User | null; success: boolean; error?: string }> {
    try {
      if (credentials.password !== credentials.confirmPassword) {
        return {
          user: null,
          success: false,
          error: "Passwords do not match",
        }
      }

      if (credentials.password.length < 6) {
        return {
          user: null,
          success: false,
          error: "Password must be at least 6 characters long",
        }
      }

      if (credentials.role === "teacher" && !credentials.schoolId) {
        return {
          user: null,
          success: false,
          error: "School ID is required for teacher signup",
        }
      }

      const result = await apiClient.register({
        email: credentials.email,
        password: credentials.password,
        name: credentials.name,
        role: credentials.role,
        school_id: credentials.schoolId || "",
        school_name: credentials.schoolName || "",
        username: credentials.username || credentials.email.split("@")[0],
      })

      if (result.success && result.user) {
        const user: User = {
          id: result.user.id,
          username: result.user.username || credentials.username || result.user.email.split("@")[0],
          email: result.user.email,
          role: result.user.role,
          name: result.user.name,
          schoolId: result.user.schoolId,
          schoolName: result.user.schoolName,
          teacherId: result.user.teacherId,
          created_at: new Date().toISOString(),
        }

        if (this.isClient()) {
          localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(user))

          const { db } = await import("./database")
          if (result.user.schoolId) {
            db.initializeSchoolData(result.user.schoolId)
          }
        }

        return {
          user,
          success: true,
        }
      }

      return {
        user: null,
        success: false,
        error: result.error || "Signup failed",
      }
    } catch (error: any) {
      console.error("[v0] Signup error:", error)
      return {
        user: null,
        success: false,
        error: error.message || "Signup failed. Please try again.",
      }
    }
  }

  async updateSchoolInfo(
    schoolName: string,
    schoolId: string | number,
    schoolPhone?: string,
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const currentUser = this.getCurrentUser()
      if (!currentUser) {
        return { success: false, error: "No user logged in" }
      }

      if (!schoolName || schoolName.trim().length < 3) {
        return { success: false, error: "School name must be at least 3 characters long" }
      }

      const schoolIdStr = String(schoolId).trim()
      if (!schoolIdStr || schoolIdStr.length < 1) {
        return { success: false, error: "School ID/Code is required" }
      }

      console.log(
        "[v0] Updating school with ID:",
        currentUser.schoolId,
        "and code:",
        schoolIdStr,
        "phone:",
        schoolPhone,
      )

      if (!currentUser.schoolId) {
        console.log("[v0] No school ID found, creating new school for admin")
        const { db } = await import("./database")
        const newSchool = await db.addSchool({
          name: schoolName,
          code: schoolIdStr,
          email: currentUser.email,
          phone: schoolPhone || "", // now includes school phone
          address: "",
          admin_id: currentUser.id,
        })

        if (!newSchool) {
          return { success: false, error: "Failed to create school" }
        }

        console.log("[v0] School created with ID:", newSchool)

        // Update user with new school ID
        const updatedUser = { ...currentUser, schoolName, schoolId: newSchool }
        if (this.isClient()) {
          localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(updatedUser))
          db.initializeSchoolData(newSchool)
        }

        return { success: true }
      }

      await apiClient.updateSchool({
        id: currentUser.schoolId,
        name: schoolName,
        code: schoolIdStr,
        phone: schoolPhone || "",
      })

      const updatedUser = { ...currentUser, schoolName }
      if (this.isClient()) {
        localStorage.setItem(this.CURRENT_USER_KEY, JSON.stringify(updatedUser))
      }

      return { success: true }
    } catch (error: any) {
      console.error("[v0] Update school info error:", error)
      return { success: false, error: error.message || "Failed to update school information" }
    }
  }

  hasAnyUsers(): boolean {
    return true
  }

  getAllUsers(): User[] {
    return []
  }

  getSuggestedUsernames(baseName: string): string[] {
    return []
  }

  async requestPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch("/api/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })

      if (!response.ok) {
        const error = await response.json()
        return { success: false, error: error.error }
      }

      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }

  async verifyResetToken(token: string): Promise<{ valid: boolean; error?: string }> {
    return { valid: true }
  }

  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch("/api/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: newPassword }),
      })

      if (!response.ok) {
        const error = await response.json()
        return { success: false, error: error.error }
      }

      return { success: true }
    } catch (error: any) {
      return { success: false, error: error.message }
    }
  }
}

export const authService = new AuthService()
