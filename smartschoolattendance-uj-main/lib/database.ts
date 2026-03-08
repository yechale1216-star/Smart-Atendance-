"use client"

import { apiClient } from "./api-client"

export interface Student {
  id: string
  name: string
  student_id: string
  grade: string
  stream?: string
  section: string
  parent_email: string
  parent_phone: string
  parent_name: string
  gender?: string
  date_of_birth?: string
}

export interface AttendanceRecord {
  id: string
  student_id: string
  attendance_date: string // Changed from 'date' to 'attendance_date' to match database schema
  status: "present" | "late" | "absent" | "excused"
  remarks?: string // Changed from 'note' to 'remarks' to match database schema
  created_at: string
  updated_at?: string
  school_id?: string
  date?: string
}

export interface TeacherAssignment {
  id: string
  teacher_id: string
  class_id: string
  subject?: string
  teacher?: {
    id: string
    full_name: string
    email: string
  }
  class?: {
    id: string
    name: string
    grade: string
    section: string
  }
}

class Database {
  private currentSchoolId: string | null = null

  private setSchoolId(schoolId: string | number) {
    this.currentSchoolId = String(schoolId)
  }

  private getSchoolId(): string {
    if (!this.currentSchoolId) {
      const user = this.getCurrentUser()
      if (user?.schoolId) {
        this.currentSchoolId = String(user.schoolId)
        console.log("[v0] SchoolId loaded from user:", this.currentSchoolId)
      } else {
        console.warn("[v0] No schoolId found in user data. User:", user)
        return null as any
      }
    }
    return this.currentSchoolId || ""
  }

  private getCurrentUser(): any {
    if (typeof window === "undefined") return null
    try {
      const data = localStorage.getItem("attendance_current_user")
      const user = data ? JSON.parse(data) : null
      console.log("[v0] getCurrentUser retrieved:", user ? `{id: ${user.id}, schoolId: ${user.schoolId}}` : "null")
      return user
    } catch (error) {
      console.error("[v0] Error parsing user from localStorage:", error)
      return null
    }
  }

  async getStudents(): Promise<Student[]> {
    try {
      const schoolId = this.getSchoolId()
      if (!schoolId) {
        console.log("[v0] No schoolId available - admin needs to set up school first")
        return []
      }
      console.log("[v0] Fetching students for school:", schoolId)

      let lastError: Error | null = null
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const data = await apiClient.getStudents(schoolId)
          console.log("[v0] Students fetched successfully on attempt", attempt, ":", data.students?.length || 0)
          return data.students || []
        } catch (error) {
          lastError = error as Error
          console.error(`[v0] Attempt ${attempt} failed:`, lastError.message)
          if (attempt < 3) {
            const delayMs = Math.min(1000 * Math.pow(2, attempt - 1), 5000)
            console.log(`[v0] Retrying in ${delayMs}ms...`)
            await new Promise((resolve) => setTimeout(resolve, delayMs))
          }
        }
      }
      throw lastError
    } catch (error) {
      console.error("[v0] Error loading students after all retries:", error)
      return []
    }
  }

  async addStudent(student: Partial<Student>): Promise<Student> {
    try {
      const schoolId = this.getSchoolId()
      if (!schoolId) throw new Error("School ID not found")

      const payload = {
        school_id: schoolId,
        name: student.name || "",
        student_id: student.student_id || "",
        grade: student.grade || "",
        stream: student.stream || "",
        section: student.section || "",
        parent_email: student.parent_email || "",
        parent_phone: student.parent_phone || "",
        parent_name: student.parent_name || "",
        gender: student.gender || "",
        date_of_birth: student.date_of_birth || "",
      }

      const result = await apiClient.createStudent(payload)
      return result.student
    } catch (error) {
      console.error("Error adding student:", error)
      throw error
    }
  }

  async updateStudent(id: string, data: Partial<Student>): Promise<void> {
    try {
      const payload = {
        id,
        ...data,
      }
      await apiClient.updateStudent(payload)
    } catch (error) {
      console.error("Error updating student:", error)
      throw error
    }
  }

  async deleteStudent(id: string): Promise<void> {
    try {
      await apiClient.deleteStudent(id)
    } catch (error) {
      console.error("Error deleting student:", error)
      throw error
    }
  }

  async getAttendance(): Promise<AttendanceRecord[]> {
    try {
      const schoolId = this.getSchoolId()
      if (!schoolId) return []
      console.log("[v0] getAttendance called for schoolId:", schoolId)
      const data = await apiClient.getAttendance(schoolId)
      console.log("[v0] getAttendance API returned:", data.attendance?.length || 0, "records")
      const mapped = (data.attendance || []).map((record: any) => ({
        ...record,
        date: record.attendance_date || record.date,
      }))
      console.log("[v0] getAttendance returning:", mapped.length, "mapped records")
      return mapped
    } catch (error) {
      console.error("[v0] Error loading attendance:", error)
      return []
    }
  }

  async getAttendanceByDate(date: string): Promise<AttendanceRecord[]> {
    try {
      const schoolId = this.getSchoolId()
      if (!schoolId) return []
      console.log("[v0] getAttendanceByDate called for schoolId:", schoolId, "date:", date)
      const data = await apiClient.getAttendance(schoolId, undefined, date)
      console.log("[v0] getAttendanceByDate API returned:", data.attendance?.length || 0, "records")
      const mapped = (data.attendance || []).map((record: any) => ({
        ...record,
        date: record.attendance_date || record.date,
        note: record.remarks || record.note || "",
      }))
      console.log("[v0] getAttendanceByDate returning:", mapped.length, "mapped records")
      return mapped
    } catch (error) {
      console.error("[v0] Error loading attendance by date:", error)
      return []
    }
  }

  async getAllAttendance(): Promise<AttendanceRecord[]> {
    return this.getAttendance()
  }

  async markAttendance(records: Partial<AttendanceRecord>[]): Promise<void> {
    try {
      const schoolId = this.getSchoolId()
      if (!schoolId) throw new Error("School ID not found")

      console.log("[v0] markAttendance called with", records.length, "records")
      console.log("[v0] schoolId:", schoolId)
      console.log("[v0] Raw records:", JSON.stringify(records, null, 2))

      const payload = {
        school_id: schoolId,
        records: records.map((r) => {
          const attendanceDate = r.date || r.attendance_date
          console.log(
            `[v0] Mapping record with date: ${attendanceDate}, has date: ${r.date}, has attendance_date: ${r.attendance_date}`,
          )

          return {
            student_id: r.student_id,
            date: attendanceDate, // Send as 'date' for API to map to 'attendance_date'
            status: r.status,
            note: r.remarks || "",
          }
        }),
      }

      console.log("[v0] Payload being sent to API:", JSON.stringify(payload, null, 2))

      await apiClient.recordAttendance(payload)
      console.log("[v0] Attendance records sent to API successfully")
    } catch (error) {
      console.error("[v0] Error marking attendance:", error)
      throw error
    }
  }

  async saveAttendance(record: Partial<AttendanceRecord>): Promise<AttendanceRecord> {
    try {
      const schoolId = this.getSchoolId()
      if (!schoolId) throw new Error("School ID not found")

      const payload = {
        school_id: schoolId,
        student_id: record.student_id,
        date: record.attendance_date, // Map attendance_date to 'date' for API compatibility
        status: record.status,
        note: record.remarks || "",
      }

      const result = await apiClient.recordAttendance(payload)
      return result.record
    } catch (error) {
      console.error("Error saving attendance:", error)
      throw error
    }
  }

  async getSettings(): Promise<any> {
    try {
      const schoolId = this.getSchoolId()
      if (!schoolId) {
        console.log("[v0] No schoolId available for settings")
        return this.getDefaultSettings()
      }

      const response = await fetch(`/api/schools/${schoolId}`)
      if (!response.ok) {
        console.warn("[v0] Failed to fetch school settings, using defaults")
        return this.getDefaultSettings()
      }

      const data = await response.json()
      const school = data.school

      console.log("[v0] Retrieved school from database:", {
        name: school?.name,
        phone: school?.phone,
      })

      return {
        schoolName: school?.name || "Smart Attendance Tracker",
        schoolPhone: school?.phone || "",
        schoolAddress: school?.address || "",
        academicYear: new Date().getFullYear().toString(),
        emailNotifications: true,
        smsNotifications: false,
        dailyReports: false,
        notificationTime: "16:00",
        attendanceThreshold: 75,
        gradeSystem: "standard",
        allowLateMark: true,
      }
    } catch (error) {
      console.error("[v0] Error getting settings:", error)
      return this.getDefaultSettings()
    }
  }

  private getDefaultSettings(): any {
    return {
      schoolName: "Smart Attendance Tracker",
      schoolPhone: "",
      schoolAddress: "",
      academicYear: new Date().getFullYear().toString(),
      emailNotifications: true,
      smsNotifications: false,
      dailyReports: false,
      notificationTime: "16:00",
      attendanceThreshold: 75,
      gradeSystem: "standard",
      allowLateMark: true,
    }
  }

  async updateSettings(settings: any): Promise<void> {
    try {
      const schoolId = this.getSchoolId()
      if (!schoolId) return

      if (settings.schoolPhone) {
        await apiClient.updateSchool({
          id: schoolId,
          name: settings.schoolName,
          phone: settings.schoolPhone,
        })
        console.log("[v0] School phone saved to database:", settings.schoolPhone)
      }

      // Also store in localStorage for offline access
      if (typeof window !== "undefined") {
        const user = this.getCurrentUser()
        const key = `attendance_settings_${user?.schoolId || "default"}`
        localStorage.setItem(key, JSON.stringify(settings))
      }
    } catch (error) {
      console.error("[v0] Error updating settings:", error)
      throw error
    }
  }

  async resetSettings(): Promise<void> {
    if (typeof window !== "undefined") {
      const user = this.getCurrentUser()
      const key = `attendance_settings_${user?.schoolId || "default"}`
      localStorage.removeItem(key)
    }
  }

  async clearAllData(): Promise<void> {
    // This should not be used with live backend
    console.warn("clearAllData should not be called with live backend")
  }

  async initializeSchoolData(schoolId: string | number): Promise<void> {
    this.setSchoolId(schoolId)
    console.log("[v0] School initialized with ID:", this.currentSchoolId)
  }

  async addSchool(schoolData: {
    name: string
    code: string
    email: string
    phone: string
    address: string
    admin_id: string
  }): Promise<string | null> {
    try {
      console.log("[v0] Creating new school:", schoolData)
      const result = await apiClient.createSchool(schoolData)

      if (result.school?.id) {
        console.log("[v0] School created successfully with ID:", result.school.id)
        return result.school.id
      }

      return null
    } catch (error) {
      console.error("[v0] Error creating school:", error)
      return null
    }
  }

  async getTeacherAssignments(schoolId?: string, teacherId?: string): Promise<TeacherAssignment[]> {
    try {
      const id = schoolId || this.getSchoolId()
      if (!id) return []

      let url = `/api/teacher-assignments?school_id=${id}`
      if (teacherId) {
        url += `&teacher_id=${teacherId}`
      }

      const response = await fetch(url)
      if (!response.ok) return []

      const data = await response.json()
      return data.assignments || []
    } catch (error) {
      console.error("[v0] Error fetching teacher assignments:", error)
      return []
    }
  }

  async assignTeacherToClass(teacherId: string, classId: string, subject?: string): Promise<TeacherAssignment | null> {
    try {
      const schoolId = this.getSchoolId()
      if (!schoolId) throw new Error("School ID not found")

      const response = await fetch("/api/teacher-assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          school_id: schoolId,
          teacher_id: teacherId,
          class_id: classId,
          subject,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }

      const data = await response.json()
      return data.assignment
    } catch (error) {
      console.error("[v0] Error assigning teacher to class:", error)
      throw error
    }
  }

  async removeTeacherAssignment(assignmentId: string): Promise<void> {
    try {
      const response = await fetch(`/api/teacher-assignments?id=${assignmentId}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error)
      }
    } catch (error) {
      console.error("[v0] Error removing teacher assignment:", error)
      throw error
    }
  }

  async getUserByEmail(email: string): Promise<any> {
    try {
      const response = await fetch("/api/get-user-by-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      })

      if (!response.ok) {
        console.error("[v0] Error getting user by email, status:", response.status)
        return null
      }

      const data = await response.json()
      return data.user || null
    } catch (error) {
      console.error("[v0] Error getting user by email:", error)
      return null
    }
  }

  async getSchoolById(schoolId: string): Promise<any> {
    try {
      const response = await fetch(`/api/schools/${schoolId}`)
      if (!response.ok) {
        console.error("[v0] Error fetching school, status:", response.status)
        return null
      }
      const data = await response.json()
      return data.school || null
    } catch (error) {
      console.error("[v0] Error fetching school:", error)
      return null
    }
  }

  async updateUserProfile(userId: string, profileData: any): Promise<void> {
    try {
      const response = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: userId,
          name: profileData.name,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to update profile")
      }
    } catch (error) {
      console.error("[v0] Error updating user profile:", error)
      throw error
    }
  }

  async storePasswordResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<boolean> {
    try {
      const response = await fetch("/api/password-reset-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          token_hash: tokenHash,
          expires_at: expiresAt.toISOString(),
        }),
      })
      return response.ok
    } catch (error) {
      console.error("[v0] Error storing password reset token:", error)
      return false
    }
  }

  async verifyResetToken(email: string, token: string): Promise<{ valid: boolean; userId?: string }> {
    try {
      const response = await fetch("/api/verify-reset-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token }),
      })
      if (!response.ok) return { valid: false }
      const data = await response.json()
      return data
    } catch (error) {
      console.error("[v0] Error verifying reset token:", error)
      return { valid: false }
    }
  }

  async updatePassword(userId: string, newPassword: string): Promise<boolean> {
    try {
      const response = await fetch("/api/update-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: userId, password: newPassword }),
      })
      return response.ok
    } catch (error) {
      console.error("[v0] Error updating password:", error)
      return false
    }
  }
}

export const db = new Database()

export const database = db
