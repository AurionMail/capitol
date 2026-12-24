import { NextResponse } from "next/server";
import {
  addReservedUsername,
  readReservedNamesFile,
  removeReservedUsername,
} from "@/lib/server/reserved-names";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { usernames } = await readReservedNamesFile();
    return NextResponse.json({ items: usernames });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to read reserved names." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { username?: string };
    const items = await addReservedUsername(body.username ?? "");
    return NextResponse.json({ items }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to add reserved username.";
    const status = message.includes("already") || message.includes("Invalid") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let username = searchParams.get("username") ?? "";

    if (!username) {
      try {
        const body = (await request.json()) as { username?: string };
        username = body.username ?? "";
      } catch {
        // pas de body JSON
      }
    }

    const items = await removeReservedUsername(username);
    return NextResponse.json({ items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to remove reserved username.";
    const status = message.includes("not found") || message.includes("Invalid") ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}