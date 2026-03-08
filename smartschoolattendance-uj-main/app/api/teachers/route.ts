import { neon } from "@neondatabase/serverless"
import { hash } from "bcryptjs"
import { type NextRequest, NextResponse } from "next/server"
import { teacherSchema } from "@/lib/validators"

const sql = neon(process.env.DATABASE_URL || "")

function generateEmployeeId(): string {
  const prefix = "EMP"
  const timestamp = Date.now().toString(36).toUpperCase()
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `${prefix}-${timestamp}${random}`
}

function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/)
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: "" }
  }
  const firstName = parts[0]
  const lastName = parts.slice(1).join(" ")
  return { firstName, lastName }
}

export async function GET(request: NextRequest) {
  try {
    const schoolId = request.nextUrl.searchParams.get("school_id")

    if (!schoolId) {
      return NextResponse.json({ error: "School ID required" }, { status: 400 })
    }

    const result = await sql`
      SELECT t.id, u.full_name, u.email, u.role, u.created_at, t.qualification, t.specialization as subject, 
             t.school_id, t.phone, t.experience_years, t.first_name, t.last_name, t.is_active, t.employee_id
      FROM teachers t
      JOIN users u ON t.user_id = u.id
      WHERE t.school_id = ${schoolId} AND t.is_active = true
      ORDER BY t.first_name, t.last_name ASC
    `

    const teachers = result.map((t: any) => ({
      ...t,
      full_name: `${t.first_name}${t.last_name ? " " + t.last_name : ""}`.trim(),
    }))

    return NextResponse.json({ teachers: teachers || [] })
  } catch (error) {
    console.error("[v0] Error in teachers GET:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    console.log("[v0] POST /api/teachers received:", body)

    const validatedData = teacherSchema.parse(body)

    const existingResult = await sql`SELECT id FROM users WHERE email = ${validatedData.email}`

    if (existingResult.length > 0) {
      return NextResponse.json({ error: "A teacher with this email already exists" }, { status: 409 })
    }

    const passwordHash = await hash(validatedData.password || "tempPassword123", 10)

    const { firstName, lastName } = splitFullName(validatedData.full_name)

    const userResult = await sql`
      INSERT INTO users 
      (full_name, email, password_hash, role, is_active, created_at, updated_at)
      VALUES 
      (${validatedData.full_name}, ${validatedData.email}, ${passwordHash}, 'teacher', true, now(), now())
      RETURNING id
    `

    const userId = userResult?.[0]?.id

    if (!userId) {
      return NextResponse.json({ error: "Failed to create user" }, { status: 500 })
    }

    const employeeId = generateEmployeeId()

    const result = await sql`
      INSERT INTO teachers
      (user_id, school_id, qualification, specialization, phone, experience_years, employee_id, first_name, last_name, is_active, created_at, updated_at)
      VALUES
      (${userId}, ${validatedData.school_id}, ${validatedData.qualification || null}, ${validatedData.subject || null}, ${validatedData.phone || null}, ${validatedData.experience_years || null}, ${employeeId}, ${firstName}, ${lastName}, true, now(), now())
      RETURNING id
    `

    const teacher = result?.[0]

    console.log("[v0] Teacher created successfully:", teacher?.id)
    return NextResponse.json({ message: "Teacher created successfully", teacher }, { status: 201 })
  } catch (error) {
    console.error("[v0] Error in teachers POST:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { id, ...updateData } = body

    console.log("[v0] PUT /api/teachers received:", body)

    if (!id) {
      return NextResponse.json({ error: "Teacher ID required" }, { status: 400 })
    }

    if (updateData.full_name) {
      const { firstName, lastName } = splitFullName(updateData.full_name)

      await sql`
        UPDATE users
        SET full_name = ${updateData.full_name}, updated_at = now()
        WHERE id = (SELECT user_id FROM teachers WHERE id = ${id})
      `

      await sql`
        UPDATE teachers
        SET first_name = ${firstName}, last_name = ${lastName}, updated_at = now()
        WHERE id = ${id}
      `
    }

    if (updateData.email && updateData.email.trim() !== "") {
      await sql`
        UPDATE users
        SET email = ${updateData.email}, updated_at = now()
        WHERE id = (SELECT user_id FROM teachers WHERE id = ${id})
      `
    }

    if (updateData.password && updateData.password.trim() !== "") {
      const passwordHash = await hash(updateData.password, 10)
      await sql`
        UPDATE users
        SET password_hash = ${passwordHash}, updated_at = now()
        WHERE id = (SELECT user_id FROM teachers WHERE id = ${id})
      `
    }

    if (updateData.qualification && updateData.qualification.trim() !== "") {
      await sql`
        UPDATE teachers
        SET qualification = ${updateData.qualification}, updated_at = now()
        WHERE id = ${id}
      `
    }

    if (updateData.subject && updateData.subject.trim() !== "") {
      await sql`
        UPDATE teachers
        SET specialization = ${updateData.subject}, updated_at = now()
        WHERE id = ${id}
      `
    }

    if (updateData.phone && updateData.phone.trim() !== "") {
      await sql`
        UPDATE teachers
        SET phone = ${updateData.phone}, updated_at = now()
        WHERE id = ${id}
      `
    }

    if (updateData.experience_years !== undefined && updateData.experience_years !== null) {
      await sql`
        UPDATE teachers
        SET experience_years = ${updateData.experience_years}, updated_at = now()
        WHERE id = ${id}
      `
    }

    console.log("[v0] Teacher updated successfully:", id)
    return NextResponse.json({ message: "Teacher updated successfully" })
  } catch (error) {
    console.error("[v0] Error in teachers PUT:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const teacherId = request.nextUrl.searchParams.get("teacherId")

    if (!teacherId) {
      return NextResponse.json({ error: "Teacher ID required" }, { status: 400 })
    }

    await sql`DELETE FROM teachers WHERE id = ${teacherId}`

    return NextResponse.json({ message: "Teacher deleted successfully" })
  } catch (error) {
    console.error("[v0] Error in teachers DELETE:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
