import { chatRequest, parseReading, type ReadRequest } from "@/lib/ai/reading";
import type { AiSettings } from "@/lib/ai/settings";

type Server = NonNullable<AiSettings["server"]>;

/** Called straight from the browser. Going through our API would let anyone reach its network. */
const call = async <T>(server: Pick<Server, "key" | "url">, path: string, body?: unknown) => {
  const response = await fetch(`${server.url.replace(/\/+$/, "")}/${path}`, {
    body: body ? JSON.stringify(body) : undefined,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(server.key ? { Authorization: `Bearer ${server.key}` } : {}),
    },
    method: body ? "POST" : "GET",
    // A model on a home computer can take a while to load.
    signal: AbortSignal.timeout(body ? 120_000 : 10_000),
  });
  if (!response.ok) throw new Error(`The AI server answered ${response.status}`);
  return response.json<T>();
};

export const listModels = async (server: Pick<Server, "key" | "url">) => {
  const { data } = await call<{ data: { id: string }[] }>(server, "models");
  return data.map(({ id }) => id);
};

const toDataUrl = (photo: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(photo);
  });

export const askOwnServer = async (server: Server, request: ReadRequest, photo?: Blob) => {
  const answer = await call<{ choices: { message: { content: string } }[] }>(
    server,
    "chat/completions",
    { model: server.model, ...chatRequest(request, photo && (await toDataUrl(photo))) },
  );
  return parseReading(answer.choices[0]?.message.content);
};
