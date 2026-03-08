import { neon } from "@neondatabase/serverless"
import { type NextRequest, NextResponse } from "next/server"

const sql = neon(process.env.DATABASE_URL || "")

export async function GET(request: NextRequest) {
  try {
    const schoolId = request.nextUrl.searchParams.get("schoolId")
    const classId = request.nextUrl.searchParams.get("classId")
    const studentId = request.nextUrl.searchParams.get("studentId")

    if (!schoolId) {
      return NextResponse.json({ error: "School ID required" }, { status: 400 })
    }

    let query = `
      SELECT 
        ar.id,
        ar.student_id,
        ar.class_id,
        ar.month,
        ar.year,
        ar.total_days,
        ar.present_days,
        ar.absent_days,
        ar.late_days,
        ar.leave_days,
        ar.attendance_percentage,
        ar.created_at,
        ar.updated_at,
        s.first_name,
        s.last_name,
        s.roll_number,
        s.grade,
        s.section,
        s.stream
      FROM attendance_reports ar
      LEFT JOIN students s ON ar.student_id = s.id
      WHERE ar.student_id IN (SELECT id FROM students WHERE school_id = $1)
      ORDER BY ar.year DESC, ar.month DESC
    `

    const params = [schoolId]

    if (classId) {
      query += ` AND ar.class_id = $${params.length + 1}`
      params.push(classId)
    }

    if (studentId) {
      query += ` AND ar.student_id = $${params.length + 1}`
      params.push(studentId)
    }

    const reports = await sql(query, params)

    return NextResponse.json({ reports }, { status: 200 })
  } catch (error: any) {
    console.error("[v0] Error fetching reports:", error?.message || error)
    return NextResponse.json({ error: "Failed to fetch reports", reports: [] }, { status: 200 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const result = await sql`
      INSERT INTO attendance_reports (
        student_id,
        class_id,
        month,
        year,
        total_days,
        present_days,
        absent_days,
        late_days,
        leave_days,
        attendance_percentage,
        created_at,
        updated_at
      ) VALUES (
        ${body.student_id},
        ${body.class_id || null},
        ${body.month},
        ${body.year},
        ${body.total_days},
        ${body.present_days},
        ${body.absent_days},
        ${body.late_days},
        ${body.leave_days},
        ${body.attendance_percentage},
        NOW(),
        NOW()
      )
      RETURNING *
    `

    return NextResponse.json({ message: "Report created successfully", report: result[0] }, { status: 201 })
  } catch (error: any) {
    console.error("[v0] Error creating report:", error?.message || error)
    return NextResponse.json({ error: "Failed to create report" }, { status: 400 })
  }
}
