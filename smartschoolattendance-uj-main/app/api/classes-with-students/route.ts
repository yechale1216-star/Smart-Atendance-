import { createServerSupabaseClient } from "@/lib/supabase-server"
import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const schoolId = request.nextUrl.searchParams.get("school_id") || request.nextUrl.searchParams.get("schoolId")

    if (!schoolId) {
      return NextResponse.json({ error: "School ID required" }, { status: 400 })
    }

    const { data: classes, error } = await supabase
      .from("students")
      .select("class_id, grade:classes(grade, section, name, id)")
      .eq("school_id", schoolId)
      .not("class_id", "is", null)

    if (error) {
      console.error("[v0] Error fetching classes with students:", error)
      return NextResponse.json({ error: "Failed to fetch classes" }, { status: 500 })
    }

    const uniqueClasses = Array.from(
      new Map(
        classes
          .filter((s) => s.grade)
          .map((s) => [
            s.class_id,
            { id: s.grade.id, name: s.grade.name, grade: s.grade.grade, section: s.grade.section },
          ]),
      ).values(),
    )

    console.log("[v0] Fetched classes with students:", uniqueClasses.length)

    return NextResponse.json({ classes: uniqueClasses }, { status: 200 })
  } catch (error) {
    console.error("[v0] Internal server error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
