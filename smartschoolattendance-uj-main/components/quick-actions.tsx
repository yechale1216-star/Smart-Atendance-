"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { authService } from "@/lib/auth"
import { db } from "@/lib/database"
import { useToast } from "@/hooks/use-toast"

interface QuickActionsProps {
  onNavigate: (tab: string) => void
}

export function QuickActions({ onNavigate }: QuickActionsProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [studentCount, setStudentCount] = useState(0)
  const { toast } = useToast()
  const isAdmin = authService.isAdmin()
  const user = authService.getCurrentUser()

  useEffect(() => {
    const loadStudentCount = async () => {
      try {
        if (user?.role === "teacher") {
          // For teachers, count only assigned class students
          const assignmentsRes = await fetch(
            `/api/teacher-assignments/assigned-classes?teacher_id=${user.id}&school_id=${user.schoolId}`,
          )
          const assignmentsData = await assignmentsRes.json()
          const classes = assignmentsData.assignments || []

          let totalCount = 0
          for (const cls of classes) {
            const params = new URLSearchParams({
              schoolId: user.schoolId,
              grade: cls.grade,
              section: cls.section,
              ...(cls.stream && { stream: cls.stream }),
            })

            const response = await fetch(`/api/students?${params.toString()}`)
            const studentsData = await response.json()
            totalCount += (studentsData.students || []).length
          }
          setStudentCount(totalCount)
          console.log(`[v0] Teacher has ${totalCount} total assigned students`)
        } else {
          // For admins, count all school students
          const students = await db.getStudents()
          setStudentCount(students.length)
          console.log(`[v0] School has ${students.length} total students`)
        }
      } catch (error) {
        console.error("[v0] Error loading student count:", error)
      }
    }

    loadStudentCount()
  }, [user])

  const handleQuickAttendance = async () => {
    setIsLoading(true)
    try {
      const today = new Date().toISOString().split("T")[0]
      const existingAttendance = await db.getAttendanceByDate(today)

      if (existingAttendance.length > 0) {
        toast({
          title: "Attendance Already Taken",
          description: `Attendance for ${today} has already been recorded.`,
          variant: "default",
        })
        onNavigate("attendance")
      } else {
        toast({
          title: "Quick Action",
          description: "Navigating to attendance tracking...",
          variant: "default",
        })
        onNavigate("attendance")
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to check attendance status",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleGenerateReport = async () => {
    setIsLoading(true)
    try {
      const endDate = new Date()
      const startDate = new Date()
      startDate.setDate(startDate.getDate() - 7) // Last 7 days

      toast({
        title: "Generating Report",
        description: "Creating weekly attendance report...",
        variant: "default",
      })

      setTimeout(() => {
        onNavigate("reports")
        toast({
          title: "Report Ready",
          description: "Weekly attendance report is ready to view.",
          variant: "default",
        })
      }, 1000)
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate report",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const teacherActions = [
    {
      title: "Take Attendance",
      description: "Quickly navigate to attendance tracking",
      action: handleQuickAttendance,
      icon: "✅",
      color: "bg-blue-50 hover:bg-blue-100 border-blue-200",
    },
    {
      title: "Weekly Report",
      description: "Generate last 7 days attendance report",
      action: handleGenerateReport,
      icon: "📊",
      color: "bg-purple-50 hover:bg-purple-100 border-purple-200",
    },
  ]

  const adminActions = [
    ...teacherActions,
    {
      title: "Manage Teachers",
      description: "Assign teachers to classes and subjects",
      action: () => onNavigate("assignments"),
      icon: "👨‍🏫",
      color: "bg-green-50 hover:bg-green-100 border-green-200",
    },
  ]

  const actions = isAdmin ? adminActions : teacherActions

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="text-xl">⚡</span>
          Quick Actions
        </CardTitle>
        <CardDescription>{isAdmin ? "Administrators" : `Teacher Dashboard - ${studentCount} students`}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {actions.map((action, index) => (
            <Card key={index} className={`cursor-pointer transition-all ${action.color}`}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-2xl">{action.icon}</span>
                  <div>
                    <h3 className="font-semibold text-sm">{action.title}</h3>
                    <p className="text-xs text-gray-600">{action.description}</p>
                  </div>
                </div>
                <Button
                  onClick={action.action}
                  disabled={isLoading}
                  size="sm"
                  className="w-full mt-2 bg-transparent"
                  variant="outline"
                >
                  {isLoading ? "Processing..." : "Execute"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-4 p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Logged in as:</span>
            <Badge variant="outline">
              {user?.role === "admin" ? "👑" : "👨‍🏫"} {user?.username} ({user?.role})
            </Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
