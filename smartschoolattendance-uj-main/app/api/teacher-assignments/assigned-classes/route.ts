import { neon } from "@neondatabase/serverless"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const teacherId = searchParams.get("teacher_id")
  const schoolId = searchParams.get("school_id")

  console.log("[v0] Assigned classes API called with teacher_id:", teacherId, "school_id:", schoolId)

  if (!teacherId || !schoolId) {
    console.error("[v0] Missing required parameters")
    return Response.json({ error: "Missing parameters" }, { status: 400 })
  }

  try {
    const sql = neon(process.env.DATABASE_URL!)

    const assignments = await sql`
      SELECT id, grade, section, stream, subject
      FROM teacher_assignments
      WHERE teacher_id = ${teacherId}
      AND school_id = ${schoolId}
      ORDER BY grade, section
    `

    console.log("[v0] Found", assignments?.length || 0, "assignments for teacher", teacherId)

    if (assignments && assignments.length > 0) {
      console.log("[v0] Assignment details:", JSON.stringify(assignments))
    }

    return Response.json({ assignments: assignments || [] })
  } catch (error) {
    console.error("[v0] Error in assigned classes API:", error)
    return Response.json({ assignments: [] }, { status: 200 })
  }
}
