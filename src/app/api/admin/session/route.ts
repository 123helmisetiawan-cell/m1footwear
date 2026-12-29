import { NextResponse } from "next/server";
import { AuthError, requireSession } from "@/lib/auth-guards";
import { isAdminRole } from "@/lib/permissions";

export async function GET() {
  try {
    const actor = await requireSession();
    return NextResponse.json(
      {
        authenticated: true,
        isAdmin: isAdminRole(actor.roleKey),
        roleKey: actor.roleKey,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { authenticated: false, isAdmin: false, error: error.message },
        { status: error.statusCode }
      );
    }
    return NextResponse.json(
      { authenticated: false, isAdmin: false, error: "Gagal memeriksa sesi." },
      { status: 500 }
    );
  }
}
