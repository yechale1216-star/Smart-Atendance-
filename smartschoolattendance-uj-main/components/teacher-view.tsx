"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { BookOpen } from "lucide-react"

interface TeacherAssignment {
  id: string
  class_id: string
  class_name: string
  grade: string
  section: string
  stream?: string
  subject?: string
}

interface Student {
  id: string
  name: string
  student_id: string
  grade: string
  section: string
  parent_email?: string
  parent_phone?: string
}

export function TeacherView() {
  const [assignments, setAssignments] = useState<TeacherAssignment[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [selectedAssignment, setSelectedAssignment] = useState<TeacherAssignment | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    loadAssignmentsAndStudents()
  }, [])

  const loadAssignmentsAndStudents = async () => {
    setIsLoading(true)
    try {
      const currentUser = JSON.parse(localStorage.getItem("attendance_current_user") || "{}")

      if (!currentUser.id || !currentUser.schoolId || !currentUser.teacherId) {
        console.error("[v0] Missing user data in localStorage")
        toast({
          title: "Error",
          description: "User information not found",
          variant: "destructive",
        })
        return
      }

      const assignmentsResponse = await fetch(
        `/api/teacher-assignments?school_id=${currentUser.schoolId}&teacher_id=${currentUser.teacherId}`,
      )
      const assignmentsData = await assignmentsResponse.json()
      setAssignments(assignmentsData.assignments || [])

      // Fetch students only for classes assigned to this teacher
      const studentsResponse = await fetch(
        `/api/students/teacher?teacherId=${currentUser.teacherId}&schoolId=${currentUser.schoolId}`,
      )
      const studentsData = await studentsResponse.json()
      setStudents(studentsData.students || [])

      console.log("[v0] Loaded assignments:", assignmentsData.assignments?.length || 0)
      console.log("[v0] Loaded students for assigned classes:", studentsData.students?.length || 0)
    } catch (error) {
      console.error("[v0] Error loading teacher data:", error)
      toast({
        title: "Error",
        description: "Failed to load your assignments and students",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const getStudentsForClass = (classId: string | undefined) => {
    if (!classId) return []
    return students.filter((s) => s.grade === assignments.find((a) => a.class_id === classId)?.grade)
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-gray-900">My Class Assignments</h2>
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">My Class Assignments</h2>
        <p className="text-sm text-gray-600 mt-1">View your assigned classes and manage students</p>
      </div>

      {assignments.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BookOpen className="w-12 h-12 mx-auto text-gray-300 mb-4" />
            <p className="text-gray-600">You have no class assignments yet</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Assignments Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {assignments.map((assignment) => (
              <Card
                key={assignment.id}
                className={`cursor-pointer transition-all ${
                  selectedAssignment?.id === assignment.id ? "ring-2 ring-blue-600 bg-blue-50" : "hover:shadow-lg"
                }`}
                onClick={() => setSelectedAssignment(assignment)}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="font-semibold text-gray-900">{assignment.class_name}</h3>
                      <p className="text-sm text-gray-600">
                        Grade {assignment.grade} - Section {assignment.section}
                      </p>
                    </div>
                  </div>

                  {assignment.subject && (
                    <div className="pt-4 border-t">
                      <p className="text-sm text-gray-600">Subject</p>
                      <p className="font-medium text-gray-900">{assignment.subject}</p>
                    </div>
                  )}

                  {assignment.stream && (
                    <div className="pt-2">
                      <p className="text-sm text-gray-600">Stream</p>
                      <p className="font-medium text-gray-900">{assignment.stream}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Students List for Selected Class */}
          {selectedAssignment && (
            <div className="mt-8">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Students in {selectedAssignment.class_name}</h3>
              <Card>
                <CardContent className="p-6">
                  {students.length === 0 ? (
                    <p className="text-gray-600 text-center py-8">No students assigned to your classes yet</p>
                  ) : (
                    <div className="space-y-3">
                      {students.map((student) => (
                        <div key={student.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                          <div>
                            <p className="font-medium text-gray-900">{student.name}</p>
                            <p className="text-sm text-gray-600">Roll: {student.student_id}</p>
                          </div>
                          <div className="text-right">
                            {student.parent_phone && <p className="text-sm text-gray-600">{student.parent_phone}</p>}
                            {student.parent_email && <p className="text-sm text-gray-600">{student.parent_email}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
