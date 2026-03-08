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
      .from("classes")
      .select("*")
      .eq("school_id", schoolId)
      .order("grade, section", { ascending: true })

    if (error) {
      return NextResponse.json({ error: "Failed to fetch classes" }, { status: 500 })
    }

    return NextResponse.json({ classes }, { status: 200 })
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const body = await request.json()

    const { data: newClass, error } = await supabase
      .from("classes")
      .insert({
        ...body,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: "Failed to create class" }, { status: 400 })
    }

    return NextResponse.json({ message: "Class created successfully", class: newClass }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient()
    const body = await request.json()
    const classId = body.id

    if (!classId) {
      return NextResponse.json({ error: "Class ID required" }, { status: 400 })
    }

    const { data: updatedClass, error } = await supabase
      .from("classes")
      .update({
        ...body,
        updated_at: new Date().toISOString(),
      })
      .eq("id", classId)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: "Failed to update class" }, { status: 400 })
    }

    return NextResponse.json({ message: "Class updated successfully", class: updatedClass }, { status: 200 })
  } catch (error) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
