import 'server-only';

export function groqRequest(signal: AbortSignal, options: Record<string, unknown>) {
  return fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    cache: 'no-store',
    redirect: 'error',
    signal,
    headers: {
      Authorization: 'Bearer ' + process.env.GROQ_API_KEY?.trim(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: process.env.ASK_MODEL === 'openai/gpt-oss-120b' ? 'openai/gpt-oss-120b' : 'openai/gpt-oss-20b',
      ...options,
    }),
  });
}
