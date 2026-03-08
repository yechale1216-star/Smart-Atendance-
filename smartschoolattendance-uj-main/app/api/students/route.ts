import { neon } from "@neondatabase/serverless"
import { type NextRequest, NextResponse } from "next/server"
import { studentSchema } from "@/lib/validators"
import { handleError, AppError } from "@/lib/error-handler"

const sql = neon(process.env.DATABASE_URL || "")

export async function GET(request: NextRequest) {
  try {
    const schoolId = request.nextUrl.searchParams.get("schoolId")

    console.log("[v0] GET /api/students called with schoolId:", schoolId)

    if (!schoolId) {
      return NextResponse.json({ error: "School ID is required" }, { status: 400 })
    }

    const result = await sql`
      SELECT id, school_id, first_name, last_name, roll_number, date_of_birth, parent_name, parent_phone, parent_email, address, class_id, grade, stream, section, gender
      FROM students 
      WHERE school_id = ${schoolId}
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

    console.log(`[v0] Successfully fetched ${mappedStudents?.length || 0} students for school ${schoolId}`)
    return NextResponse.json({ students: mappedStudents || [] }, { status: 200 })
  } catch (error) {
    console.error("[v0] Unexpected error in GET /api/students:", error)
    return NextResponse.json({ error: "Internal server error", details: String(error) }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    console.log("[v0] POST /api/students received body:", body)

    const validatedData = studentSchema.parse(body)
    console.log("[v0] Validated student data:", validatedData)

    const nameParts = (validatedData.name || "").trim().split(/\s+/)
    const firstName = nameParts[0] || ""
    const lastName = nameParts.slice(1).join(" ") || ""

    let result
    try {
      result = await sql`
        INSERT INTO students 
        (school_id, first_name, last_name, roll_number, date_of_birth, parent_name, parent_phone, parent_email, address, grade, stream, section, gender, created_at, updated_at)
        VALUES 
        (${validatedData.school_id}, ${firstName}, ${lastName}, ${validatedData.student_id || ""}, ${validatedData.date_of_birth || null}, ${validatedData.parent_name || null}, ${validatedData.parent_phone || null}, ${validatedData.parent_email || null}, ${null}, ${validatedData.grade || null}, ${validatedData.stream || null}, ${validatedData.section || null}, ${validatedData.gender || null}, now(), now())
        RETURNING *
      `
    } catch (dbError) {
      console.error("[v0] Database error in POST /api/students:", dbError)
      throw dbError
    }

    const student = result?.[0]

    console.log("[v0] Student created successfully:", student?.id)
    return new Response(JSON.stringify({ message: "Student created successfully", student }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    })
  } catch (error) {
    console.error("[v0] POST /api/students error:", error)
    return handleError(error)
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()

    if (!body.id) {
      throw new AppError("Student ID required", 400, "MISSING_ID")
    }

    const { id, ...updateData } = body
    const validatedData = studentSchema.partial().parse(updateData)

    const updates: Array<string> = []
    const values: Array<any> = []

    if (validatedData.name) {
      const nameParts = validatedData.name.trim().split(/\s+/)
      updates.push(`first_name = $${updates.length + 1}`)
      values.push(nameParts[0] || "")
      updates.push(`last_name = $${updates.length + 1}`)
      values.push(nameParts.slice(1).join(" ") || "")
    }
    if (validatedData.student_id !== undefined) {
      updates.push(`roll_number = $${updates.length + 1}`)
      values.push(validatedData.student_id || "")
    }
    if (validatedData.parent_name !== undefined) {
      updates.push(`parent_name = $${updates.length + 1}`)
      values.push(validatedData.parent_name || null)
    }
    if (validatedData.parent_phone !== undefined) {
      updates.push(`parent_phone = $${updates.length + 1}`)
      values.push(validatedData.parent_phone || null)
    }
    if (validatedData.grade !== undefined) {
      updates.push(`grade = $${updates.length + 1}`)
      values.push(validatedData.grade || null)
    }
    if (validatedData.stream !== undefined) {
      updates.push(`stream = $${updates.length + 1}`)
      values.push(validatedData.stream || null)
    }
    if (validatedData.section !== undefined) {
      updates.push(`section = $${updates.length + 1}`)
      values.push(validatedData.section || null)
    }
    if (validatedData.gender !== undefined) {
      updates.push(`gender = $${updates.length + 1}`)
      values.push(validatedData.gender || null)
    }
    if (validatedData.parent_email !== undefined) {
      updates.push(`parent_email = $${updates.length + 1}`)
      values.push(validatedData.parent_email || null)
    }
    if (validatedData.phone !== undefined) {
      updates.push(`parent_phone = $${updates.length + 1}`)
      values.push(validatedData.phone || null)
    }
    if (validatedData.date_of_birth !== undefined) {
      updates.push(`date_of_birth = $${updates.length + 1}`)
      values.push(validatedData.date_of_birth || null)
    }

    updates.push(`updated_at = now()`)
    values.push(id)

    const updateClause = updates.join(", ")
    const result = await sql.query(
      `
      UPDATE students 
      SET ${updateClause}
      WHERE id = $${updates.length}
      RETURNING *
    `,
      values,
    )

    const student = result?.[0]

    return new Response(JSON.stringify({ message: "Student updated successfully", student }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  } catch (error) {
    return handleError(error)
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const studentId = request.nextUrl.searchParams.get("studentId")

    if (!studentId) {
      return NextResponse.json({ error: "Student ID required" }, { status: 400 })
    }

    await sql`DELETE FROM students WHERE id = ${studentId}`

    return NextResponse.json({ message: "Student deleted successfully" }, { status: 200 })
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
