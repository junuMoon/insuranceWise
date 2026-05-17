import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { message?: string };
  const message = body.message?.trim();

  if (!message) {
    return NextResponse.json({ error: "message is required" }, { status: 400 });
  }

  const agentUrl = process.env.AGENT_SERVER_URL ?? "http://localhost:8787";
  const response = await fetch(`${agentUrl}/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message })
  });

  if (!response.ok) {
    return NextResponse.json({ error: "agent server error" }, { status: 502 });
  }

  return NextResponse.json(await response.json());
}
