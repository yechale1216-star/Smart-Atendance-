import { neon } from "@neondatabase/serverless"
import { hash } from "bcryptjs"
import { type NextRequest, NextResponse } from "next/server"

const sql = neon(process.env.DATABASE_URL || "")

function generateSchoolCode(schoolName: string): string {
  const timestamp = Date.now().toString().slice(-6)
  const namePrefix = schoolName.toUpperCase().replace(/\s+/g, "").slice(0, 3)
  return `${namePrefix}${timestamp}`
}

export async function POST(request: NextRequest) {
  try {
    const { email, password, name, school_id, role } = await request.json()

    console.log("[v0] Register request:", { email, name, school_id, role })

    if (!email || !password || !name) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 })
    }

    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 })
    }

    const existingUserResult = await sql`SELECT id FROM users WHERE email = ${email}`

    if (existingUserResult.length > 0) {
      return NextResponse.json({ error: "Email already registered" }, { status: 400 })
    }

    // Hash password
    const hashedPassword = await hash(password, 12)

    let finalSchoolId = null

    if (role === "admin" && !school_id) {
      const schoolCode = generateSchoolCode("My School")

      const schoolResult = await sql`
        INSERT INTO schools (name, code, email, phone, address) 
        VALUES (${"My School"}, ${schoolCode}, ${"admin@school.local"}, ${""}, ${""}) 
        RETURNING id
      `

      if (schoolResult.length > 0) {
        finalSchoolId = schoolResult[0].id
      }
    } else if (school_id && school_id.trim()) {
      const schoolResult = await sql`SELECT id FROM schools WHERE id = ${school_id.trim()}`

      if (schoolResult.length === 0) {
        return NextResponse.json({ error: "School not found" }, { status: 400 })
      }

      finalSchoolId = schoolResult[0].id
    }

    const userResult = await sql`
      INSERT INTO users (email, password_hash, full_name, role, is_active, school_id) 
      VALUES (${email}, ${hashedPassword}, ${name}, ${role || "teacher"}, ${true}, ${finalSchoolId}) 
      RETURNING id, email, full_name, role, is_active
    `

    if (userResult.length === 0) {
      return NextResponse.json({ error: "Failed to create account" }, { status: 400 })
    }

    const newUser = userResult[0]
    const user = {
      id: newUser.id,
      email: newUser.email,
      name: newUser.full_name,
      role: newUser.role,
    }

    return NextResponse.json({ success: true, user }, { status: 201 })
  } catch (error) {
    console.error("[v0] Registration error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
