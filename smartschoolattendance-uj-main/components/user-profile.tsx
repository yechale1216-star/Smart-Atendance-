"use client"

import { useState, useEffect } from "react"
import { User, Mail, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { authService } from "@/lib/auth"
import { notifications } from "@/lib/notifications"

export function UserProfile() {
  const [user, setUser] = useState<any>(null)
  const [school, setSchool] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isEditing, setIsEditing] = useState(false)
  const [formData, setFormData] = useState<any>({})

  useEffect(() => {
    const loadUserProfile = async () => {
      try {
        const currentUser = authService.getCurrentUser()
        if (currentUser) {
          const response = await fetch(`/api/users/profile?userId=${currentUser.id}`)
          if (response.ok) {
            const data = await response.json()
            setUser(data.user)
            setFormData(data.user)
          } else {
            // Fall back to local user data
            setUser(currentUser)
            setFormData(currentUser)
          }

          if (currentUser.schoolId) {
            const schoolResponse = await fetch(`/api/schools/${currentUser.schoolId}`)
            if (schoolResponse.ok) {
              const schoolData = await schoolResponse.json()
              setSchool(schoolData.school)
            }
          }
        }
      } catch (error) {
        console.error("[v0] Error loading profile:", error)
        notifications.error("Failed to load profile")
      } finally {
        setIsLoading(false)
      }
    }

    loadUserProfile()
  }, [])

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev: any) => ({
      ...prev,
      [field]: value,
    }))
  }

  const handleSaveProfile = async () => {
    try {
      const response = await fetch("/api/users/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: user.id,
          full_name: formData.full_name,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to update profile")
      }

      const data = await response.json()
      setUser(data.user)
      setIsEditing(false)
      notifications.success("Profile updated successfully")
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Unknown error"
      console.error("[v0] Profile update error:", errorMsg)
      notifications.error(`Failed to update profile: ${errorMsg}`)
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-gradient-to-r from-blue-600 to-blue-800 text-white rounded-lg p-8 mb-6">
        <div className="flex items-center gap-4">
          <div className="bg-white text-blue-600 rounded-full p-4">
            <User className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">{user?.full_name || user?.name}</h1>
            <p className="text-blue-100 capitalize">{user?.role} Account</p>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        {/* Personal Information */}
        <div className="bg-white rounded-lg p-6">
          <h2 className="text-lg font-semibold mb-4">Personal Information</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <input
                type="text"
                value={formData.full_name || ""}
                onChange={(e) => handleInputChange("full_name", e.target.value)}
                disabled={!isEditing}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg disabled:bg-gray-50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
                <Mail className="w-4 h-4" />
                Email
              </label>
              <input
                type="email"
                value={formData.email || ""}
                disabled
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
              <input
                type="text"
                value={formData.role || ""}
                disabled
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50 capitalize"
              />
            </div>
          </div>
        </div>

        {/* School Information */}
        {school && (
          <div className="bg-white rounded-lg p-6">
            <h2 className="text-lg font-semibold mb-4">School Information</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">School Name</label>
                <input
                  type="text"
                  value={school.name || ""}
                  disabled
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={school.phone || ""}
                  disabled
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                />
              </div>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 justify-end">
          {!isEditing ? (
            <Button onClick={() => setIsEditing(true)} className="bg-blue-600 hover:bg-blue-700 text-white">
              Edit Profile
            </Button>
          ) : (
            <>
              <Button
                onClick={() => {
                  setIsEditing(false)
                  setFormData(user)
                }}
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSaveProfile}
                className="bg-green-600 hover:bg-green-700 text-white flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                Save Changes
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
