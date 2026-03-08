import { type NextRequest, NextResponse } from "next/server"
import { createServerSupabaseClient } from "@/lib/supabase-server"

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    const supabase = await createServerSupabaseClient()
    const { data: users, error } = await supabase
      .from("users")
      .select("id, full_name, email, role")
      .eq("email", email)
      .eq("is_active", true)
      .limit(1)

    if (error) {
      console.error("[v0] Supabase error getting user by email:", error)
      return NextResponse.json({ error: "Failed to fetch user" }, { status: 500 })
    }

    if (users.length === 0) {
      return NextResponse.json({ user: null }, { status: 200 })
    }

    return NextResponse.json({ user: users[0] }, { status: 200 })
  } catch (error) {
    console.error("[v0] Error getting user by email:", error)
    return NextResponse.json({ error: "Failed to fetch user" }, { status: 500 })
  }
}
