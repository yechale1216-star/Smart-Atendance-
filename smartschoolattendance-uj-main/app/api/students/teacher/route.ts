import { neon } from "@neondatabase/serverless"
import { type NextRequest, NextResponse } from "next/server"
import { handleError } from "@/lib/error-handler"

const sql = neon(process.env.DATABASE_URL || "")

export async function GET(request: NextRequest) {
  try {
    const teacherId = request.nextUrl.searchParams.get("teacherId")
    const schoolId = request.nextUrl.searchParams.get("schoolId")

    console.log("[v0] GET /api/students/teacher called with teacherId:", teacherId, "schoolId:", schoolId)

    if (!teacherId || !schoolId) {
      return NextResponse.json({ error: "Teacher ID and School ID are required" }, { status: 400 })
    }

    // First get the classes assigned to this teacher
    const teacherAssignments = await sql`
      SELECT DISTINCT class_id FROM teacher_assignments
      WHERE teacher_id = ${teacherId} AND school_id = ${schoolId}
    `

    if (!teacherAssignments || teacherAssignments.length === 0) {
      console.log("[v0] No class assignments found for teacher:", teacherId)
      return NextResponse.json({ students: [] }, { status: 200 })
    }

    const classIds = teacherAssignments.map((assignment: any) => assignment.class_id).filter(Boolean)

    if (classIds.length === 0) {
      console.log("[v0] Teacher has assignments but no class_ids assigned")
      return NextResponse.json({ students: [] }, { status: 200 })
    }

    // Then fetch students from those classes
    const result = await sql`
      SELECT id, school_id, first_name, last_name, roll_number, date_of_birth, parent_name, parent_phone, parent_email, address, class_id, grade, stream, section, gender
      FROM students 
      WHERE school_id = ${schoolId} AND class_id = ANY(${classIds}::uuid[])
      ORDER BY first_name ASC
    `

    const students = result || []

    const mappedStudents = students.map((student: any) => ({
      id: student.id,
      name: `${student.first_name || ""} ${student.last_name || ""}`.trim(),
      student_id: student.roll_number,
      enrollment_number: student.roll_number,
      grade: student.grade,
      stream: student.stream,
      section: student.section,
      gender: student.gender,
      date_of_birth: student.date_of_birth,
      parent_email: student.parent_email,
      parent_phone: student.parent_phone,
      parent_name: student.parent_name,
      address: student.address,
      class_id: student.class_id,
    }))

    console.log(`[v0] Successfully fetched ${mappedStudents?.length || 0} students for teacher ${teacherId}`)
    return NextResponse.json({ students: mappedStudents || [] }, { status: 200 })
  } catch (error) {
    console.error("[v0] Unexpected error in GET /api/students/teacher:", error)
    return handleError(error)
  }
}
