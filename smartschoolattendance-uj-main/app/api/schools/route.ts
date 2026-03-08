import { neon } from "@neondatabase/serverless"
import { type NextRequest, NextResponse } from "next/server"

const sql = neon(process.env.DATABASE_URL!)

export async function GET(request: NextRequest) {
  try {
    const schoolId = request.nextUrl.searchParams.get("schoolId")

    if (!schoolId) {
      return NextResponse.json({ error: "School ID required" }, { status: 400 })
    }

    const result = await sql`
      SELECT * FROM schools WHERE id = ${schoolId}
    `

    if (!result || result.length === 0) {
      return NextResponse.json({ error: "School not found" }, { status: 404 })
    }

    return NextResponse.json({ school: result[0] }, { status: 200 })
  } catch (error) {
    console.error("[v0] Error fetching school:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const { name, code, email, phone, address, admin_id } = body

    if (!name || !code || !admin_id) {
      return NextResponse.json({ error: "Name, code, and admin_id are required" }, { status: 400 })
    }

    const result = await sql`
      INSERT INTO schools (name, code, email, phone, address, admin_id, created_at, updated_at)
      VALUES (${name}, ${code}, ${email || ""}, ${phone || ""}, ${address || ""}, ${admin_id}, NOW(), NOW())
      RETURNING *
    `

    return NextResponse.json({ message: "School created successfully", school: result[0] }, { status: 201 })
  } catch (error) {
    console.error("[v0] Error creating school:", error)
    return NextResponse.json({ error: "Failed to create school", details: (error as Error).message }, { status: 400 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const schoolId = body.id

    if (!schoolId) {
      return NextResponse.json({ error: "School ID required" }, { status: 400 })
    }

    const existingSchool = await sql`
      SELECT code FROM schools WHERE id = ${schoolId}
    `

    if (!existingSchool || existingSchool.length === 0) {
      return NextResponse.json({ error: "School not found" }, { status: 404 })
    }

    const code = body.code || existingSchool[0].code

    const result = await sql`
      UPDATE schools 
      SET 
        name = ${body.name || null},
        code = ${code},
        email = ${body.email || null},
        phone = ${body.phone || null},
        address = ${body.address || null},
        updated_at = NOW()
      WHERE id = ${schoolId}
      RETURNING *
    `

    return NextResponse.json({ message: "School updated successfully", school: result[0] }, { status: 200 })
  } catch (error) {
    console.error("[v0] Error updating school:", error)
    return NextResponse.json({ error: "Failed to update school" }, { status: 400 })
  }
}
