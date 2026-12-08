export async function requestGeminiAnswer({ apiKey, model, payload, fetchImpl = globalThis.fetch, timeoutMs = 15000 }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (response.status === 429) return { provider: 'campus-knowledge', fallbackReason: 'quota' };
      if (!response.ok) {
        if (response.status >= 500 && attempt === 0) continue;
        return { provider: 'campus-knowledge', fallbackReason: 'service-unavailable' };
      }
      const result = await response.json();
      const answer = result.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('').trim();
      return answer
        ? { provider: 'gemini', answer }
        : { provider: 'campus-knowledge', fallbackReason: 'empty-response' };
    } catch (error) {
      if (attempt === 0) continue;
      return { provider: 'campus-knowledge', fallbackReason: error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'timeout' : 'connection-error' };
    }
  }
  return { provider: 'campus-knowledge', fallbackReason: 'service-unavailable' };
}
