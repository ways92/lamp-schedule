import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import type { NextRequest } from "next/server";
import { halamanPublik } from "@/lib/halamanPublik";

export async function middleware(req: NextRequest) {
  // /api/foto memeriksa izinnya sendiri: foto sawo & pelem boleh dilihat tanpa login
  if (halamanPublik(req.nextUrl.pathname) || req.nextUrl.pathname.startsWith("/api/foto/")) return NextResponse.next();

  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    
    const isAuthPage = ["/login", "/register"].includes(req.nextUrl.pathname);

    if (!token && !isAuthPage) {
      return NextResponse.redirect(new URL("/login", process.env.NEXTAUTH_URL || req.url));
    }

    if (token && isAuthPage) {
      return NextResponse.redirect(new URL("/lamp-schedule", process.env.NEXTAUTH_URL || req.url));
    }

    return NextResponse.next();
  } catch ( error ) {
    return NextResponse.redirect(new URL("/login", process.env.NEXTAUTH_URL || req.url));
  }
}

export const config = {
  matcher: ["/((?!_next|api/auth|_next/static|_next/image|images|favicon.ico).*)"],
};
