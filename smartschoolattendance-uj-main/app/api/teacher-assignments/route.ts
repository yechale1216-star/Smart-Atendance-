import { neon } from "@neondatabase/serverless"
import { type NextRequest, NextResponse } from "next/server"

const sql = neon(process.env.DATABASE_URL || "")

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const schoolId = searchParams.get("school_id")
    const teacherId = searchParams.get("teacher_id")

    let query = `
      SELECT ta.id, ta.school_id, ta.teacher_id, ta.class_id, ta.grade, ta.section, ta.stream, ta.subject, ta.created_at, ta.updated_at,
             t.first_name, t.last_name, t.qualification,
             c.name as class_name
      FROM teacher_assignments ta
      JOIN teachers t ON ta.teacher_id = t.id
      LEFT JOIN classes c ON ta.class_id = c.id
      WHERE ta.school_id = $1
    `

    const params = [schoolId]

    if (teacherId) {
      query += ` AND ta.teacher_id = $2`
      params.push(teacherId)
    }

    query += ` ORDER BY ta.grade, ta.section, t.first_name`

    const assignments = await sql.query(query, params)

    console.log("[v0] Successfully fetched assignments:", assignments?.length || 0)
    return NextResponse.json({ assignments: Array.isArray(assignments) ? assignments : [] })
  } catch (error: any) {
    console.error("[v0] Error in teacher assignments GET:", error?.message || error)
    return NextResponse.json({ assignments: [] }, { status: 200 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { school_id, teacher_id, class_id, grade, section, stream, subject } = body

    const isHighGrade = grade === "11" || grade === "12"

    if (!school_id || !teacher_id || !grade || !section) {
      return NextResponse.json(
        { error: "Missing required fields: school_id, teacher_id, grade, section" },
        { status: 400 },
      )
    }

    if (isHighGrade && !stream) {
      return NextResponse.json({ error: "Stream is required for Grade 11 and 12" }, { status: 400 })
    }

    const result = await sql`
      INSERT INTO teacher_assignments (school_id, teacher_id, class_id, grade, section, stream, subject, created_at, updated_at)
      VALUES (${school_id}, ${teacher_id}, ${class_id || null}, ${grade}, ${section}, ${stream || null}, ${subject || null}, NOW(), NOW())
      RETURNING *
    `

    return NextResponse.json({ assignment: result[0] }, { status: 201 })
  } catch (error: any) {
    console.error("[v0] Error in teacher assignments POST:", error?.message || error)
    return NextResponse.json({ error: error.message || "Failed to create assignment" }, { status: 400 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const assignmentId = searchParams.get("id")

    if (!assignmentId) {
      return NextResponse.json({ error: "Assignment ID required" }, { status: 400 })
    }

    await sql`DELETE FROM teacher_assignments WHERE id = ${assignmentId}`

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("[v0] Error in teacher assignments DELETE:", error?.message || error)
    return NextResponse.json({ error: error.message || "Failed to delete assignment" }, { status: 400 })
  }
}
