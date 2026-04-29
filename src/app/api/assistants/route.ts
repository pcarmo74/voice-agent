import { NextResponse } from "next/server";
import type { Vapi } from "@vapi-ai/server-sdk";
import { getVapiServer } from "@/lib/vapi/server";
import { getAdminDb } from "@/lib/firebase/admin";
import type { AssistantDoc } from "@/types";

export const dynamic = "force-dynamic";

interface CreateAssistantBody {
  name: string;
  systemPrompt: string;
  firstMessage: string;
  voiceProvider: string;
  voiceId: string;
  model: string;
}

export async function GET(request: Request) {
  const uid = request.headers.get("x-user-uid");
  if (!uid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const snapshot = await getAdminDb()
    .collection("assistants")
    .where("uid", "==", uid)
    .orderBy("createdAt", "desc")
    .get();

  const assistants = snapshot.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as AssistantDoc,
  );

  return NextResponse.json({ assistants });
}

export async function POST(request: Request) {
  const uid = request.headers.get("x-user-uid");
  if (!uid) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: CreateAssistantBody;
  try {
    body = (await request.json()) as CreateAssistantBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const required: (keyof CreateAssistantBody)[] = [
    "name",
    "systemPrompt",
    "firstMessage",
    "voiceProvider",
    "voiceId",
    "model",
  ];
  for (const key of required) {
    if (!body[key]) {
      return NextResponse.json(
        { error: `${key} is required` },
        { status: 400 },
      );
    }
  }

  const vapi = getVapiServer();
  let vapiAssistant: Vapi.Assistant;
  try {
    vapiAssistant = await vapi.assistants.create({
      name: body.name,
      firstMessage: body.firstMessage,
      model: {
        provider: "openai",
        model: body.model,
        messages: [{ role: "system", content: body.systemPrompt }],
      },
      voice: {
        provider: body.voiceProvider,
        voiceId: body.voiceId,
      },
    } as Vapi.CreateAssistantDto);
  } catch (err) {
    const errMessage = err instanceof Error ? err.message : "Unknown error";
    console.error(`Vapi assistants.create failed: ${errMessage}`);
    return NextResponse.json(
      { error: "Failed to create assistant on Vapi" },
      { status: 502 },
    );
  }

  if (!vapiAssistant.id) {
    return NextResponse.json(
      { error: "Vapi did not return an assistant id" },
      { status: 502 },
    );
  }

  const now = new Date();
  const docRef = await getAdminDb().collection("assistants").add({
    uid,
    vapiAssistantId: vapiAssistant.id,
    name: body.name,
    systemPrompt: body.systemPrompt,
    firstMessage: body.firstMessage,
    voiceProvider: body.voiceProvider,
    voiceId: body.voiceId,
    model: body.model,
    createdAt: now,
    updatedAt: now,
  });

  const created = await docRef.get();
  return NextResponse.json({ id: docRef.id, ...created.data() });
}
