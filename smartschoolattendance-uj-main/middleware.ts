import { type NextRequest, NextResponse } from "next/server"
import { readFileSync } from "fs"
import { join } from "path"

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  if (pathname === "/sw.js") {
    try {
      const swPath = join(process.cwd(), "public", "sw.js")
      const swContent = readFileSync(swPath, "utf-8")

      const response = new NextResponse(swContent, {
        status: 200,
        headers: {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "public, max-age=0, must-revalidate",
          "Service-Worker-Allowed": "/",
          "X-Content-Type-Options": "nosniff",
        },
      })
      return response
    } catch (error) {
      console.error("[v0] Failed to serve service worker:", error)
      return new NextResponse("Service Worker not found", { status: 404 })
    }
  }

  // API authentication will be handled by individual route handlers
  if (pathname.startsWith("/api/")) {
    const response = NextResponse.next()
    // Add security headers
    response.headers.set("X-Content-Type-Options", "nosniff")
    response.headers.set("X-Frame-Options", "DENY")
    response.headers.set("X-XSS-Protection", "1; mode=block")
    response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")
    return response
  }

  const publicPaths = ["/", "/login", "/register", "/forgot-password", "/reset-password"]
  const isPublicPath = publicPaths.includes(pathname)

  const sessionToken = request.cookies.get("session")?.value

  if (!isPublicPath && !sessionToken) {
    // Redirect to login if not authenticated
    const loginUrl = new URL("/login", request.url)
    loginUrl.searchParams.set("redirect", pathname)
    return NextResponse.redirect(loginUrl)
  }

  const response = NextResponse.next()
  response.headers.set("X-Content-Type-Options", "nosniff")
  response.headers.set("X-Frame-Options", "DENY")
  response.headers.set("X-XSS-Protection", "1; mode=block")
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin")

  return response
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
