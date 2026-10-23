import { NextResponse } from "next/server";
import { expireHolds } from "@/lib/bookings/inventory";
import { env } from "@/lib/env";

export async function POST(request: Request) {
  const secret = request.headers.get("x-cron-secret");
  if (env.cronSecret && secret !== env.cronSecret) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const expired = await expireHolds();
  return NextResponse.json({ expired });
}

export async function GET(request: Request) {
  return POST(request);
}
