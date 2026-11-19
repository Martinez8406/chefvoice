import { handleGeminiRequest } from '../server/gemini';

export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  try {
    return await handleGeminiRequest(request);
  } catch {
    console.error('gemini endpoint failed');
    return Response.json({ error: 'upstream_failed' }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
