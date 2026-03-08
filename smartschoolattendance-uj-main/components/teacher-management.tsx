"use client"

import type React from "react"
import { Trash2, Edit, Download } from "lucide-react"
import { toast } from "@/hooks/use-toast"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { authService } from "@/lib/auth"
import { notifications } from "@/lib/notifications"

interface Teacher {
  id: string
  full_name: string
  email: string
  phone?: string
  subject?: string
  qualification?: string
  experience_years?: number
  created_at?: string
}

export function TeacherManagement() {
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    password: "",
    phone: "",
    subject: "",
    qualification: "",
    experience_years: "",
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null)
  const [schoolId, setSchoolId] = useState<string>("")

  useEffect(() => {
    const loadData = async () => {
      try {
        const user = authService.getCurrentUser()
        if (!user?.schoolId) {
          console.error("[v0] No school ID found")
          return
        }

        setSchoolId(user.schoolId)

        console.log("[v0] Fetching teachers for school:", user.schoolId)
        const response = await fetch(`/api/teachers?school_id=${user.schoolId}`)
        const data = await response.json()

        if (response.ok) {
          setTeachers(data.teachers || [])
          console.log("[v0] Teachers loaded:", data.teachers?.length || 0)
        } else {
          console.error("[v0] Error fetching teachers:", data.error)
          notifications.error("Error", "Failed to load teachers")
        }
      } catch (error) {
        console.error("[v0] Error loading teachers:", error)
        notifications.error("Error", "Failed to load teachers")
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)

    try {
      if (!editingTeacher && !formData.password) {
        notifications.error("Validation Error", "Password is required for new teachers")
        toast({
          title: "Validation Error",
          description: "Password is required for new teachers",
          variant: "destructive",
        })
        setIsSaving(false)
        return
      }

      const payload = {
        full_name: formData.full_name,
        email: formData.email,
        password: formData.password || "",
        phone: formData.phone,
        subject: formData.subject,
        qualification: formData.qualification,
        experience_years: formData.experience_years ? Number.parseInt(formData.experience_years) : undefined,
        school_id: schoolId,
        ...(editingTeacher && { id: editingTeacher.id }),
      }

      console.log("[v0] Saving teacher:", payload)

      const method = editingTeacher ? "PUT" : "POST"
      const response = await fetch("/api/teachers", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      const data = await response.json()

      if (response.ok) {
        if (editingTeacher) {
          notifications.success("Teacher Updated Successfully", "The teacher information has been updated.")
          toast({
            title: "Teacher Updated Successfully",
            description: "The teacher information has been updated.",
          })
        } else {
          notifications.success("Teacher Added Successfully", "New teacher has been added to the system.")
          toast({
            title: "Teacher Added Successfully",
            description: "New teacher has been added to the system.",
          })
        }

        // Refresh teachers list
        const listResponse = await fetch(`/api/teachers?school_id=${schoolId}`)
        const listData = await listResponse.json()
        setTeachers(listData.teachers || [])

        // Reset form
        setFormData({
          full_name: "",
          email: "",
          password: "",
          phone: "",
          subject: "",
          qualification: "",
          experience_years: "",
        })
        setEditingTeacher(null)
      } else {
        notifications.error("Error", data.error || "Failed to save teacher")
        toast({
          title: "Error",
          description: data.error || "Failed to save teacher",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("[v0] Error saving teacher:", error)
      notifications.error("Error", "Failed to save teacher")
      toast({
        title: "Error",
        description: "Failed to save teacher",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleEdit = (teacher: Teacher) => {
    setEditingTeacher(teacher)
    setFormData({
      full_name: teacher.full_name,
      email: teacher.email,
      password: "",
      phone: teacher.phone || "",
      subject: teacher.subject || "",
      qualification: teacher.qualification || "",
      experience_years: teacher.experience_years ? teacher.experience_years.toString() : "",
    })
  }

  const handleDelete = async (teacherId: string) => {
    if (!window.confirm("Are you sure you want to delete this teacher?")) {
      return
    }

    try {
      const response = await fetch(`/api/teachers?teacherId=${teacherId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        setTeachers(teachers.filter((t) => t.id !== teacherId))
        notifications.success("Teacher Deleted Successfully", "The teacher has been removed from the system.")
        toast({
          title: "Teacher Deleted Successfully",
          description: "The teacher has been removed from the system.",
        })
      } else {
        notifications.error("Error", "Failed to delete teacher")
        toast({
          title: "Error",
          description: "Failed to delete teacher",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("[v0] Error deleting teacher:", error)
      notifications.error("Error", "Failed to delete teacher")
      toast({
        title: "Error",
        description: "Failed to delete teacher",
        variant: "destructive",
      })
    }
  }

  const exportTeacherListToCSV = () => {
    console.log("[v0] Starting teacher list CSV export...")

    try {
      const headers = ["Name", "Email", "Phone", "Subject", "Qualification", "Experience (Years)"]

      const csvData = teachers.map((teacher) => [
        `"${teacher.full_name}"`,
        teacher.email,
        teacher.phone || "",
        `"${teacher.subject || ""}"`,
        `"${teacher.qualification || ""}"`,
        teacher.experience_years || "",
      ])

      const csvContent = [headers, ...csvData].map((row) => row.join(",")).join("\n")

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = `teachers_list_${new Date().toISOString().split("T")[0]}.csv`
      link.style.display = "none"

      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      setTimeout(() => {
        window.URL.revokeObjectURL(url)
      }, 100)

      notifications.success("Export Complete", `Successfully exported ${teachers.length} teachers to CSV`)
      toast({
        title: "Export Complete",
        description: `Successfully exported ${teachers.length} teachers to CSV`,
      })
    } catch (error) {
      console.error("[v0] CSV export error:", error)
      notifications.error("Export Failed", "Failed to export teacher list. Please try again.")
      toast({
        title: "Export Failed",
        description: "Failed to export teacher list. Please try again.",
        variant: "destructive",
      })
    }
  }

  if (isLoading) {
    return <div>Loading...</div>
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{editingTeacher ? "Edit Teacher" : "Add New Teacher"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Full Name *</Label>
                <Input
                  id="full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData((prev) => ({ ...prev, full_name: e.target.value }))}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="password">Password {!editingTeacher && "*"}</Label>
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData((prev) => ({ ...prev, password: e.target.value }))}
                  required={!editingTeacher}
                  placeholder={editingTeacher ? "Leave empty to keep current password" : "Enter password"}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData((prev) => ({ ...prev, phone: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  value={formData.subject}
                  onChange={(e) => setFormData((prev) => ({ ...prev, subject: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="qualification">Qualification</Label>
                <Input
                  id="qualification"
                  value={formData.qualification}
                  onChange={(e) => setFormData((prev) => ({ ...prev, qualification: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="experience_years">Experience (years)</Label>
                <Input
                  id="experience_years"
                  type="number"
                  value={formData.experience_years}
                  onChange={(e) => setFormData((prev) => ({ ...prev, experience_years: e.target.value }))}
                />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={isSaving}>
              {isSaving ? "Saving..." : editingTeacher ? "Update Teacher" : "Add Teacher"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Teachers List</CardTitle>
            <div className="flex gap-2">
              <Button onClick={exportTeacherListToCSV} disabled={teachers.length === 0} size="sm">
                <Download className="w-4 h-4 mr-2" />
                Export CSV
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Qualification</TableHead>
                  <TableHead>Experience</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teachers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                      No teachers registered yet
                    </TableCell>
                  </TableRow>
                ) : (
                  teachers.map((teacher) => (
                    <TableRow key={teacher.id}>
                      <TableCell className="font-medium">{teacher.full_name}</TableCell>
                      <TableCell>{teacher.email}</TableCell>
                      <TableCell>{teacher.phone || "-"}</TableCell>
                      <TableCell>{teacher.subject || "-"}</TableCell>
                      <TableCell>{teacher.qualification || "-"}</TableCell>
                      <TableCell>{teacher.experience_years ? `${teacher.experience_years} years` : "-"}</TableCell>
                      <TableCell className="space-x-2">
                        <Button variant="outline" size="sm" onClick={() => handleEdit(teacher)}>
                          <Edit className="w-4 h-4 mr-2" />
                          Edit
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => handleDelete(teacher.id)}>
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
