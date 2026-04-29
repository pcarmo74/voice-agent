import { NextResponse } from "next/server";
import type { Vapi } from "@vapi-ai/server-sdk";
import { getVapiServer } from "@/lib/vapi/server";
import { getAdminDb } from "@/lib/firebase/admin";
import type { AssistantDoc } from "@/types";

export const dynamic = "force-dynamic";

interface PatchBody {
  name?: string;
  systemPrompt?: string;
  firstMessage?: string;
  voiceProvider?: string;
  voiceId?: string;
  model?: string;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const uid = request.headers.get("x-user-uid");
  if (!uid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  const ref = getAdminDb().collection("assistants").doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const assistant = snap.data() as AssistantDoc;
  if (assistant.uid !== uid) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: PatchBody;
  try {
    body = (await request.json()) as PatchBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const vapi = getVapiServer();
  const vapiUpdate: Record<string, unknown> = {};
  if (body.name !== undefined) vapiUpdate.name = body.name;
  if (body.firstMessage !== undefined) vapiUpdate.firstMessage = body.firstMessage;

  if (body.systemPrompt !== undefined || body.model !== undefined) {
    vapiUpdate.model = {
      provider: "openai",
      model: body.model ?? assistant.model,
      messages: [
        {
          role: "system",
          content: body.systemPrompt ?? assistant.systemPrompt,
        },
      ],
    };
  }

  if (body.voiceProvider !== undefined || body.voiceId !== undefined) {
    vapiUpdate.voice = {
      provider: body.voiceProvider ?? assistant.voiceProvider,
      voiceId: body.voiceId ?? assistant.voiceId,
    };
  }

  if (Object.keys(vapiUpdate).length > 0) {
    try {
      await vapi.assistants.update({
        id: assistant.vapiAssistantId,
        ...vapiUpdate,
      } as Vapi.UpdateAssistantDto);
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : "Unknown error";
      console.error(`Vapi assistants.update failed: ${errMessage}`);
      return NextResponse.json(
        { error: "Failed to update assistant on Vapi" },
        { status: 502 },
      );
    }
  }

  await ref.update({ ...body, updatedAt: new Date() });
  const updated = await ref.get();
  return NextResponse.json({ id, ...updated.data() });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const uid = request.headers.get("x-user-uid");
  if (!uid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { id } = await params;

  const ref = getAdminDb().collection("assistants").doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const assistant = snap.data() as AssistantDoc;
  if (assistant.uid !== uid) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const vapi = getVapiServer();
  try {
    await vapi.assistants.delete({ id: assistant.vapiAssistantId });
  } catch (err) {
    const errMessage = err instanceof Error ? err.message : "Unknown error";
    console.error(`Vapi assistants.delete failed: ${errMessage}`);
    return NextResponse.json(
      { error: "Failed to delete assistant on Vapi" },
      { status: 502 },
    );
  }

  await ref.delete();
  return NextResponse.json({ deleted: true });
}
