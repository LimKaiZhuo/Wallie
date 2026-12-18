// Only the Sites dispatch boundary supplies these headers. No email-based fallback.
export function getChatGPTUser(request: Request) {
  const id = request.headers.get("oai-authenticated-user-id")?.trim();
  const email = request.headers.get("oai-authenticated-user-email")?.trim();
  return id && email && !/[,\s]/.test(id + email) ? id : null;
}
