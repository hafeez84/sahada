// owner-import (10l): an owner's schedule (photo, Excel/CSV or typed/dictated text) → suggested empty
// hours. Nothing is saved here: the app shows the list, the owner unticks wrong ones, and post_slots
// saves the rest with every server check. The image is sent to the model and never stored (KVKK).
//
// Secrets: OPENROUTER_API_KEY (free models, for now) or ANTHROPIC_API_KEY; OpenRouter wins when both
// are set. Deploy: supabase functions deploy owner-import
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as XLSX from 'npm:xlsx@0.18.5';

const MODEL = 'claude-sonnet-5-5';
// OpenRouter tries these in order (free vision models, 2026-10-28; the list changes).
const FREE_MODELS = ['google/gemma-4-31b-it:free', 'google/gemma-4-26b-a4b-it:free', 'nvidia/nemotron-3.5-super-vl:free'];
const MAX_BYTES = 5 * 1024 * 1024;
const DAILY_LIMIT = 20;

type Body = { pitchId?: string; kind?: 'image' | 'sheet' | 'text'; data?: string; mime?: string };
type Hour = { field: string; date: string; start: string; priceKurus?: number; empty?: boolean };

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const TOOL = {
  name: 'empty_hours',
  description: 'Programdaki her saat, boş olup olmadığıyla.',
  input_schema: {
    type: 'object',
    properties: {
      hours: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            field: { type: 'string', description: 'Saha adı, verilen listeden biri' },
            date: { type: 'string', description: 'YYYY-MM-DD (İstanbul)' },
            start: { type: 'string', description: 'HH:00, saat başı' },
            priceKurus: { type: 'integer', description: 'Saatlik ücret kuruş olarak, yazıyorsa' },
            empty: { type: 'boolean', description: 'Saat boşsa true; dolu, rezerve, isim yazılı ya da çiziliyse false' },
          },
          required: ['field', 'date', 'start', 'empty'],
        },
      },
    },
    required: ['hours'],
  },
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method' });
  const auth = req.headers.get('Authorization') ?? '';
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return json(401, { error: 'not_authenticated' });

  const body = (await req.json().catch(() => ({}))) as Body;
  if (!body.pitchId || !body.kind || !body.data) return json(400, { error: 'invalid_input' });
  if (body.data.length > MAX_BYTES * 1.4) return json(413, { error: 'too_big' });

  // Ownership and the daily limit are checked by the database as this user.
  const { data: fields, error: ownErr } = await supabase.rpc('owner_import_start', { p_pitch_id: body.pitchId, p_limit: DAILY_LIMIT });
  if (ownErr) return json(403, { error: ownErr.message });

  let content: unknown[];
  if (body.kind === 'image') {
    const mime = body.mime === 'image/png' ? 'image/png' : 'image/jpeg';
    content = [{ type: 'image', source: { type: 'base64', media_type: mime, data: body.data } }];
  } else if (body.kind === 'sheet') {
    const wb = XLSX.read(body.data, { type: 'base64' });
    const csv = wb.SheetNames.slice(0, 3).map((n) => `# ${n}\n${XLSX.utils.sheet_to_csv(wb.Sheets[n])}`).join('\n\n');
    content = [{ type: 'text', text: csv.slice(0, 60_000) }];
  } else {
    content = [{ type: 'text', text: body.data.slice(0, 4_000) }];
  }

  const today = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
  const prompt = [
    `Bugün ${today} (İstanbul). Bu bir halı saha tesisinin programı. Sahalar: ${(fields as string[]).join(', ')}.`,
    'Tablo ise HER satırı ve HER gün sütununu tek tek oku ve her hücreyi yaz: boşsa empty=true; dolu, rezerve, isim yazılı ya da çiziliyse empty=false. Hiçbir hücreyi atlama.',
    'Yazı ya da konuşma ise sadece söylenen boş saatleri empty=true ile yaz; "17-19" gibi aralıklar 17:00 ve 18:00 demek.',
    'Her saat 60 dakika ve saat başında başlar. Tarihi yazmayan "yarın", "salı" gibi ifadeleri bugüne göre çöz.',
    'Kişi adı ve telefon numarası gibi bilgileri asla yazma. Saha adı listede yoksa en yakın olanı seç.',
  ].join('\n');

  const input = Deno.env.get('OPENROUTER_API_KEY') ? await openRouter(content, prompt) : await anthropic(content, prompt);
  if (!input) return json(502, { error: 'ai_failed' });
  const hours = ((input.hours ?? []) as Hour[])
    .filter((h) => h.empty !== false && (fields as string[]).includes(h.field) && /^\d{4}-\d{2}-\d{2}$/.test(h.date) && /^\d{2}:00$/.test(h.start))
    .slice(0, 200);
  return json(200, { hours });
});

const JSON_ONLY = 'Cevabı SADECE şu biçimde JSON olarak ver, başka hiçbir şey yazma: ' +
  '{"hours":[{"field":"Saha 1","date":"2026-10-29","start":"20:00","priceKurus":240000,"empty":true}]} (priceKurus yazmıyorsa alanı koyma).';

type Parts = { type: string; text?: string; source?: { media_type: string; data: string } }[];

async function anthropic(content: unknown[], prompt: string): Promise<{ hours?: Hour[] } | null> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 8192,
      tools: [TOOL],
      tool_choice: { type: 'tool', name: 'empty_hours' },
      messages: [{ role: 'user', content: [...content, { type: 'text', text: prompt }] }],
    }),
  });
  if (!res.ok) return null;
  const out = await res.json();
  return (out.content ?? []).find((c: { type: string }) => c.type === 'tool_use')?.input ?? null;
}

// The same request for OpenRouter's free models. Many free providers can't be forced to call a tool,
// so they're asked for plain JSON instead; the reason for a failure goes to the function logs.
async function openRouter(content: unknown[], prompt: string): Promise<{ hours?: Hour[] } | null> {
  const parts = (content as Parts).map((c) => c.type === 'image'
    ? { type: 'image_url', image_url: { url: `data:${c.source!.media_type};base64,${c.source!.data}` } }
    : c);
  const t0 = Date.now();
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('OPENROUTER_API_KEY')}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      models: FREE_MODELS,
      max_tokens: 8192,
      messages: [{ role: 'user', content: [...parts, { type: 'text', text: prompt + '\n' + JSON_ONLY }] }],
    }),
  });
  const out = await res.json().catch(() => null);
  const raw = out?.choices?.[0]?.message?.content?.match(/\{[\s\S]*\}/)?.[0];
  console.log('openrouter', out?.model, `${Date.now() - t0}ms`);
  try { return JSON.parse(raw); } catch {
    console.error('openrouter', res.status, JSON.stringify(out?.error ?? out?.choices?.[0]?.message ?? out).slice(0, 500));
    return null;
  }
}
