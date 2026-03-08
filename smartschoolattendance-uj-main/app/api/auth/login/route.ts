import { neon } from "@neondatabase/serverless"
import { compare } from "bcryptjs"
import type { NextRequest } from "next/server"
import { loginSchema } from "@/lib/validators"
import { handleError, AppError } from "@/lib/error-handler"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, password } = loginSchema.parse(body)

    const sql = neon(process.env.DATABASE_URL!)

    console.log("[v0] Login attempt for email:", email)

    const users = await sql`
      SELECT id, email, full_name, role, password_hash, is_active
      FROM users
      WHERE email = ${email} AND is_active = true
      LIMIT 1
    `

    if (!users || users.length === 0) {
      console.error("[v0] User not found or inactive:", email)
      throw new AppError("Invalid credentials", 401, "INVALID_CREDENTIALS")
    }

    const user = users[0]

    // Verify password
    const passwordValid = await compare(password, user.password_hash)

    if (!passwordValid) {
      console.error("[v0] Invalid password for user:", email)
      throw new AppError("Invalid credentials", 401, "INVALID_CREDENTIALS")
    }

    let schoolName = ""
    let schoolId = ""
    let teacherId = ""

    if (user.role === "teacher") {
      console.log("[v0] Looking up teacher for user_id:", user.id)
      const teachers = await sql`
        SELECT id, school_id FROM teachers 
        WHERE user_id = ${user.id} 
        LIMIT 1
      `
      console.log("[v0] Teacher query result:", teachers)

      if (teachers && teachers.length > 0) {
        teacherId = teachers[0].id
        schoolId = teachers[0].school_id
        console.log("[v0] Found teacher - teacherId:", teacherId, "schoolId:", schoolId)

        if (!teacherId) {
          console.error("[v0] Teacher ID is empty or null!")
          throw new AppError("Teacher record incomplete", 500, "TEACHER_INCOMPLETE")
        }

        const schools = await sql`
          SELECT name FROM schools WHERE id = ${schoolId} LIMIT 1
        `
        if (schools && schools.length > 0) {
          schoolName = schools[0].name || ""
        }
      } else {
        console.error("[v0] No teacher record found for user_id:", user.id)
        throw new AppError("Teacher profile not found", 401, "NO_TEACHER_PROFILE")
      }
    } else {
      const schools = await sql`
        SELECT id, name FROM schools WHERE admin_id = ${user.id} LIMIT 1
      `
      if (schools && schools.length > 0) {
        schoolName = schools[0].name || ""
        schoolId = schools[0].id || ""
      }
    }

    const sessionToken = Buffer.from(`${user.id}:${Date.now()}`).toString("base64")

    console.log("[v0] Login successful - returning teacherId:", teacherId, "schoolId:", schoolId)

    return new Response(
      JSON.stringify({
        success: true,
        message: "Login successful",
        user: {
          id: user.id,
          teacherId: teacherId,
          email: user.email,
          username: user.email.split("@")[0],
          name: user.full_name,
          role: user.role,
          schoolId: schoolId,
          schoolName: schoolName,
        },
        token: sessionToken,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": `session=${sessionToken}; Path=/; HttpOnly; Secure; SameSite=Strict`,
        },
      },
    )
  } catch (error) {
    return handleError(error)
  }
}
