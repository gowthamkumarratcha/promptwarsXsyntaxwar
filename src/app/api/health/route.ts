import { connection, NextResponse } from "next/server";
import { getConfiguredModelName, isGeminiConfigured } from "@/lib/gemini";

export async function GET() {
  await connection();
  const geminiConfigured = isGeminiConfigured();

  return NextResponse.json(
    {
      status: "ok",
      service: "trioplan-backend",
      geminiConfigured,
      model: getConfiguredModelName() || "gemini-3.5-flash-lite",
      timestamp: new Date().toISOString(),
    },
    { status: geminiConfigured ? 200 : 503 }
  );
}
