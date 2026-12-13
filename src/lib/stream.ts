/** POST JSON and read a plain-text streaming response chunk by chunk. */
export async function streamRequest(
  url: string,
  body: unknown,
  opts: { onResponse?: (res: Response) => void; onText: (fullText: string) => void; signal?: AbortSignal },
) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: opts.signal,
  });
  if (!res.ok || !res.body) {
    const json = await res.json().catch(() => null);
    throw new Error(json?.error ?? `Request failed (${res.status})`);
  }
  opts.onResponse?.(res);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    opts.onText(text);
  }
  text += decoder.decode();
  opts.onText(text);
  return text;
}
