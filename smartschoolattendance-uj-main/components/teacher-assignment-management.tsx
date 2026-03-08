"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { Trash2, Plus } from "lucide-react"
import { authService } from "@/lib/auth"
import { notifications } from "@/lib/notifications"

interface Teacher {
  id: string
  full_name: string
  email: string
}

interface Class {
  id: string
  name: string
  grade: string
  section: string
  students: any[] // Assuming students data is available
}

interface TeacherAssignment {
  id: string
  teacher_id: string
  class_id: string
  subject?: string
  grade?: string
  section?: string
  stream?: string
}

export function TeacherAssignmentManagement() {
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [classes, setClasses] = useState<Class[]>([])
  const [assignments, setAssignments] = useState<TeacherAssignment[]>([])
  const [selectedTeacher, setSelectedTeacher] = useState("")
  const [selectedGrade, setSelectedGrade] = useState("")
  const [selectedSection, setSelectedSection] = useState("")
  const [selectedStream, setSelectedStream] = useState("")
  const [subject, setSubject] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [schoolId, setSchoolId] = useState<string>("")
  const { toast } = useToast()

  const GRADES = Array.from({ length: 12 }, (_, i) => (i + 1).toString())
  const SECTIONS = ["A", "B", "C", "D", "E"]
  const STREAMS = ["Natural", "Social"]

  useEffect(() => {
    const initializeAndLoad = async () => {
      try {
        const user = authService.getCurrentUser()

        if (!user?.schoolId) {
          throw new Error("School ID not found - please login again")
        }

        console.log("[v0] SchoolId from auth:", user.schoolId)
        setSchoolId(user.schoolId)
        await loadAllData(user.schoolId)
      } catch (error) {
        console.error("[v0] Error initializing teacher assignment:", error)
        toast({
          title: "Error",
          description: "Failed to initialize. Please refresh the page.",
          variant: "destructive",
        })
        setIsLoading(false)
      }
    }

    initializeAndLoad()
  }, [toast])

  const loadAllData = async (school: string) => {
    try {
      setIsLoading(true)

      console.log("[v0] Loading data for school:", school)

      const teachersRes = await fetch(`/api/teachers?school_id=${school}`)
      console.log("[v0] Teachers endpoint status:", teachersRes.status)

      const assignmentsRes = await fetch(`/api/teacher-assignments?school_id=${school}`)
      console.log("[v0] Assignments endpoint status:", assignmentsRes.status)

      let teachersData = []
      let assignmentsData = []

      if (teachersRes.ok) {
        try {
          const result = await teachersRes.json()
          teachersData = result.teachers || result || []
        } catch (e) {
          console.error("[v0] Error parsing teachers response:", e)
        }
      } else {
        console.error("[v0] Teachers endpoint failed with status:", teachersRes.status)
      }

      if (assignmentsRes.ok) {
        try {
          const result = await assignmentsRes.json()
          assignmentsData = result.assignments || result || []
        } catch (e) {
          console.error("[v0] Error parsing assignments response:", e)
        }
      } else {
        console.error("[v0] Assignments endpoint failed with status:", assignmentsRes.status)
      }

      console.log("[v0] Loaded data - Teachers:", teachersData.length, "Assignments:", assignmentsData.length)

      setTeachers(Array.isArray(teachersData) ? teachersData : [])
      setAssignments(Array.isArray(assignmentsData) ? assignmentsData : [])
    } catch (error) {
      console.error("[v0] Error loading data:", error)
      toast({
        title: "Error",
        description: "Failed to load data. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleAssignTeacher = async () => {
    const isHighGrade = selectedGrade === "11" || selectedGrade === "12"

    if (!selectedTeacher || !selectedGrade || !selectedSection) {
      toast({
        title: "Error",
        description: "Please select teacher, grade, and section",
        variant: "destructive",
      })
      return
    }

    if (isHighGrade && !selectedStream) {
      toast({
        title: "Error",
        description: "Stream is required for Grade 11 and 12",
        variant: "destructive",
      })
      return
    }

    try {
      const response = await fetch("/api/teacher-assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          school_id: schoolId,
          teacher_id: selectedTeacher,
          grade: selectedGrade,
          section: selectedSection,
          stream: selectedStream || null,
          subject: subject || null,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to assign teacher")
      }

      // Updated to standardized success notification with green text
      notifications.success("Teacher Assigned Successfully", "Teacher has been assigned to the class.")

      setSelectedTeacher("")
      setSelectedGrade("")
      setSelectedSection("")
      setSelectedStream("")
      setSubject("")
      await loadAllData(schoolId)
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    }
  }

  const handleRemoveAssignment = async (assignmentId: string) => {
    if (!confirm("Remove this assignment?")) return

    try {
      const response = await fetch(`/api/teacher-assignments?id=${assignmentId}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        throw new Error("Failed to remove assignment")
      }

      // Updated to standardized success notification with green text
      notifications.success("Assignment Removed Successfully", "Teacher assignment has been removed.")
      await loadAllData(schoolId)
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      })
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold">Manage Teacher Assignments</h2>
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Manage Teacher Assignments</h2>
        <p className="text-sm text-gray-600 mt-1">Assign teachers to classes with their subjects</p>
      </div>

      {/* Assignment Form */}
      <Card>
        <CardHeader>
          <CardTitle>New Assignment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Teacher Selection */}
            <div>
              <label className="block text-sm font-medium mb-2">Select Teacher</label>
              <select
                value={selectedTeacher}
                onChange={(e) => setSelectedTeacher(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Choose a Teacher --</option>
                {teachers.length > 0 ? (
                  teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.full_name}
                    </option>
                  ))
                ) : (
                  <option disabled>No teachers available</option>
                )}
              </select>
            </div>

            {/* Grade Selection */}
            <div>
              <label className="block text-sm font-medium mb-2">Select Grade</label>
              <select
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Choose Grade --</option>
                {GRADES.map((grade) => (
                  <option key={grade} value={grade}>
                    Grade {grade}
                  </option>
                ))}
              </select>
            </div>

            {/* Section Selection */}
            <div>
              <label className="block text-sm font-medium mb-2">Select Section</label>
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Choose Section --</option>
                {SECTIONS.map((section) => (
                  <option key={section} value={section}>
                    Section {section}
                  </option>
                ))}
              </select>
            </div>

            {/* Stream Selection */}
            <div>
              <label className="block text-sm font-medium mb-2">
                Select Stream
                {(selectedGrade === "11" || selectedGrade === "12") && <span className="text-red-600 ml-1">*</span>}
              </label>
              <select
                value={selectedStream}
                onChange={(e) => setSelectedStream(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={!selectedGrade}
              >
                <option value="">
                  {selectedGrade === "11" || selectedGrade === "12"
                    ? "-- Choose Stream (Required) --"
                    : "-- Choose Stream (Optional) --"}
                </option>
                {STREAMS.map((stream) => (
                  <option key={stream} value={stream}>
                    {stream}
                  </option>
                ))}
              </select>
              {selectedGrade && selectedGrade !== "11" && selectedGrade !== "12" && (
                <p className="text-xs text-gray-500 mt-1">Stream is optional for this grade</p>
              )}
            </div>

            {/* Subject Input */}
            <div>
              <label className="block text-sm font-medium mb-2">Subject (Optional)</label>
              <Input
                type="text"
                placeholder="e.g., Mathematics, English"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
          </div>

          {selectedGrade && selectedSection && (
            <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
              <p className="text-sm text-blue-800">
                Selected: <strong>Grade {selectedGrade}</strong> - <strong>Section {selectedSection}</strong>
                {selectedStream && (
                  <>
                    {" - "}
                    <strong>{selectedStream}</strong>
                  </>
                )}
              </p>
            </div>
          )}

          <Button
            onClick={handleAssignTeacher}
            className="w-full"
            disabled={
              !selectedTeacher ||
              !selectedGrade ||
              !selectedSection ||
              ((selectedGrade === "11" || selectedGrade === "12") && !selectedStream)
            }
          >
            <Plus className="w-4 h-4 mr-2" />
            Assign Teacher to Class
          </Button>
        </CardContent>
      </Card>

      {/* Assignments List */}
      <Card>
        <CardHeader>
          <CardTitle>Current Assignments</CardTitle>
          <p className="text-sm text-gray-500 mt-1">
            {assignments.length} assignment{assignments.length !== 1 ? "s" : ""}
          </p>
        </CardHeader>
        <CardContent>
          {assignments.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No teacher assignments yet. Create one above.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {assignments.map((assignment) => {
                const teacher = teachers.find((t) => t.id === assignment.teacher_id)
                const classItem = classes.find((c) => c.id === assignment.class_id)
                return (
                  <div
                    key={assignment.id}
                    className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-blue-50 rounded-lg border border-blue-100"
                  >
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900">{teacher?.full_name || "Unknown Teacher"}</p>
                      <p className="text-sm text-gray-600">
                        📚 {classItem?.name || "Unknown Class"} - Grade <strong>{assignment.grade}</strong> - Section{" "}
                        <strong>{assignment.section}</strong>
                        {assignment.stream && (
                          <>
                            {" - "}
                            <strong>{assignment.stream}</strong>
                          </>
                        )}
                      </p>
                      {assignment.subject && (
                        <p className="text-sm text-gray-700 mt-1">
                          Subject: <strong>{assignment.subject}</strong>
                        </p>
                      )}
                    </div>
                    <Button
                      onClick={() => handleRemoveAssignment(assignment.id)}
                      variant="ghost"
                      size="sm"
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
