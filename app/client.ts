import type { Change, Wallet, Row } from "../lib/model";
export interface Store {
  load: (session?: string) => Promise<Wallet>;
  save: (session: string, change: Change) => Promise<Row | { removed: string }>;
  download: (session: string, month: string) => Promise<Blob>;
}
export class RequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
async function request(session?: string, body?: Change, path = "") {
  const result = await fetch("/api/wallet" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    credentials: "same-origin",
    redirect: "error",
    headers: {
      ...(session ? { "x-wallie-session": session } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  if (!result.ok) {
    const data = (await result.json().catch(() => ({}))) as {
      message?: string;
    };
    throw new RequestError(
      data.message || "Couldn’t open Wallie.",
      result.status,
    );
  }
  return result;
}
export const server: Store = {
  load: async (tag) => (await request(tag)).json(),
  save: async (tag, value) => (await request(tag, value)).json(),
  download: async (tag, month) =>
    (await request(tag, undefined, "?export=" + month)).blob(),
};
