import { NextResponse } from "next/server";
import { runOrchestration } from "@/agents/orchestrator";
import { validateInput } from "@/lib/validation";
import type { EventInput } from "@/types";
export async function POST(req: Request) {
  let body: Partial<EventInput>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const err = validateInput(body);
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  return NextResponse.json(runOrchestration(body as EventInput));
}
