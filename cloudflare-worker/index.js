// Cloudflare retira modelos de vez en cuando: si falla el principal, se prueba el de reserva.
const MODELS = [
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/meta/llama-3.1-8b-instruct-fp8-fast'
];

async function runChat(env, messages) {
  let lastError;
  for (const model of MODELS) {
    try {
      const r = await env.AI.run(model, { messages, max_tokens: 500 });
      const text = String((r && r.response) || '').trim();
      if (text) return text;
      lastError = new Error('empty_response');
    } catch (e) {
      console.error('chat', model, e && e.message);
      lastError = e;
    }
  }
  throw lastError;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = ['https://redescubriendo.com', 'https://redescubriendo.pages.dev'];
    const corsOrigin = allowed.some(o => origin.startsWith(o)) ? origin : allowed[0];

    const corsHeaders = {
      'Access-Control-Allow-Origin': corsOrigin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

    try {
      const { messages } = await request.json();

      const text = await runChat(env, messages);

      return new Response(JSON.stringify({ text }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });

    } catch (e) {
      return new Response(JSON.stringify({ error: e.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
  }
};
