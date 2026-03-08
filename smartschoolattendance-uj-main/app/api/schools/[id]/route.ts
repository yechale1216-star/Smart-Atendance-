import { neon } from "@neondatabase/serverless"
import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const schoolId = params.id

    if (!schoolId) {
      return NextResponse.json({ error: "School ID required" }, { status: 400 })
    }

    const sql = neon(process.env.DATABASE_URL!)
    const result = await sql`
      SELECT id, name, email, phone, address, code, admin_id, created_at, updated_at
      FROM schools
      WHERE id = ${schoolId}
    `

    if (!result || result.length === 0) {
      return NextResponse.json({ error: "School not found" }, { status: 404 })
    }

    const school = result[0]
    return NextResponse.json({ school }, { status: 200 })
  } catch (error) {
    console.error("[v0] Server error fetching school:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
