import { neon } from "@neondatabase/serverless"
import { type NextRequest, NextResponse } from "next/server"

const sql = neon(process.env.DATABASE_URL || "")

export async function GET(request: NextRequest) {
  try {
    const schoolId = request.nextUrl.searchParams.get("schoolId")
    const studentId = request.nextUrl.searchParams.get("studentId")
    const date = request.nextUrl.searchParams.get("date")

    console.log("[v0] Attendance GET called with schoolId:", schoolId, "studentId:", studentId, "date:", date)

    if (!schoolId) {
      return NextResponse.json({ error: "School ID required" }, { status: 400 })
    }

    let attendance
    if (date && studentId) {
      attendance = await sql`
        SELECT ar.id, ar.student_id, ar.class_id, ar.attendance_date, ar.status, ar.remarks, ar.created_at
        FROM attendance_records ar
        JOIN students s ON ar.student_id = s.id
        WHERE s.school_id = ${schoolId}
        AND ar.student_id = ${studentId}
        AND ar.attendance_date = ${date}
        ORDER BY ar.attendance_date DESC
      `
    } else if (date) {
      attendance = await sql`
        SELECT ar.id, ar.student_id, ar.class_id, ar.attendance_date, ar.status, ar.remarks, ar.created_at
        FROM attendance_records ar
        JOIN students s ON ar.student_id = s.id
        WHERE s.school_id = ${schoolId}
        AND ar.attendance_date = ${date}
        ORDER BY ar.attendance_date DESC
      `
    } else if (studentId) {
      attendance = await sql`
        SELECT ar.id, ar.student_id, ar.class_id, ar.attendance_date, ar.status, ar.remarks, ar.created_at
        FROM attendance_records ar
        JOIN students s ON ar.student_id = s.id
        WHERE s.school_id = ${schoolId}
        AND ar.student_id = ${studentId}
        ORDER BY ar.attendance_date DESC
      `
    } else {
      attendance = await sql`
        SELECT ar.id, ar.student_id, ar.class_id, ar.attendance_date, ar.status, ar.remarks, ar.created_at
        FROM attendance_records ar
        JOIN students s ON ar.student_id = s.id
        WHERE s.school_id = ${schoolId}
        ORDER BY ar.attendance_date DESC
      `
    }

    console.log("[v0] Query returned", attendance?.length || 0, "records")

    const attendanceRecords = attendance || []

    const studentIds = [...new Set(attendanceRecords.map((r: any) => r.student_id))]

    let studentMap: Record<string, any> = {}
    if (studentIds.length > 0) {
      const studentsResult = await sql`SELECT id, first_name, last_name FROM students WHERE id = ANY(${studentIds})`
      studentMap = (studentsResult || []).reduce((map, student: any) => {
        map[student.id] = student
        return map
      }, {})
    }

    const mappedAttendance = attendanceRecords.map((record: any) => ({
      ...record,
      students: studentMap[record.student_id]
        ? {
            name: `${studentMap[record.student_id].first_name}${studentMap[record.student_id].last_name ? " " + studentMap[record.student_id].last_name : ""}`.trim(),
            student_id: studentMap[record.student_id].id,
          }
        : null,
    }))

    console.log("[v0] Returning", mappedAttendance.length, "attendance records")

    return NextResponse.json({ attendance: mappedAttendance }, { status: 200 })
  } catch (error) {
    console.error("[v0] Attendance GET error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    console.log("[v0] Attendance POST received body:", JSON.stringify(body, null, 2))

    const records = Array.isArray(body.records) ? body.records : [body]
    console.log("[v0] Processing", records.length, "attendance records")

    const recordsWithClassId = []
    for (const record of records) {
      const studentResult = await sql`SELECT class_id FROM students WHERE id = ${record.student_id}`
      const classId = studentResult?.[0]?.class_id || null

      recordsWithClassId.push({
        student_id: record.student_id,
        class_id: classId,
        attendance_date: record.date,
        status: record.status,
        remarks: record.note || "",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
    }

    console.log("[v0] Final records to insert:", JSON.stringify(recordsWithClassId, null, 2))

    for (const record of recordsWithClassId) {
      await sql`
        INSERT INTO attendance_records 
        (student_id, class_id, attendance_date, status, remarks, created_at, updated_at)
        VALUES 
        (${record.student_id}, ${record.class_id}, ${record.attendance_date}, ${record.status}, ${record.remarks}, ${record.created_at}, ${record.updated_at})
        ON CONFLICT (student_id, attendance_date) 
        DO UPDATE SET status = EXCLUDED.status, remarks = EXCLUDED.remarks, updated_at = EXCLUDED.updated_at
      `
    }

    console.log("[v0] Successfully upserted", recordsWithClassId.length, "attendance records")
    return NextResponse.json(
      { message: "Attendance recorded successfully", records: recordsWithClassId },
      { status: 201 },
    )
  } catch (error) {
    console.error("[v0] Attendance POST error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const recordId = body.id

    if (!recordId) {
      return NextResponse.json({ error: "Record ID required" }, { status: 400 })
    }

    const result = await sql`
      UPDATE attendance_records
      SET status = ${body.status}, remarks = ${body.remarks}, updated_at = now()
      WHERE id = ${recordId}
      RETURNING *
    `

    const record = result?.[0]

    return NextResponse.json({ message: "Attendance updated successfully", record }, { status: 200 })
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
