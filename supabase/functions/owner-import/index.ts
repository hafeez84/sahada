// owner-import (10l): an owner's schedule (photo, Excel/CSV or typed/dictated text) → suggested empty
// hours. Nothing is saved here: the app shows the list, the owner unticks wrong ones, and post_slots
// saves the rest with every server check. The image is sent to the model and never stored (KVKK).
//
// Secrets: ANTHROPIC_API_KEY (supabase secrets set). Deploy: supabase functions deploy owner-import
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as XLSX from 'npm:xlsx@0.18.5';

const MODEL = 'claude-sonnet-5-5';
const MAX_BYTES = 5 * 1024 * 1024;
const DAILY_LIMIT = 20;

type Body = { pitchId?: string; kind?: 'image' | 'sheet' | 'text'; data?: string; mime?: string };
type Hour = { field: string; date: string; start: string; priceKurus?: number };

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const TOOL = {
  name: 'empty_hours',
  description: 'Boş (kimseye verilmemiş) saha saatlerinin listesi.',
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
          },
          required: ['field', 'date', 'start'],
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
    'Sadece BOŞ saatleri çıkar: dolu, rezerve, isim yazılı ya da çizili saatleri alma.',
    'Her saat 60 dakika ve saat başında başlar. Tarihi yazmayan "yarın", "salı" gibi ifadeleri bugüne göre çöz.',
    'Kişi adı ve telefon numarası gibi bilgileri asla yazma. Saha adı listede yoksa en yakın olanı seç.',
  ].join('\n');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 2048,
      tools: [TOOL],
      tool_choice: { type: 'tool', name: 'empty_hours' },
      messages: [{ role: 'user', content: [...content, { type: 'text', text: prompt }] }],
    }),
  });
  if (!res.ok) return json(502, { error: 'ai_failed' });
  const out = await res.json();
  const use = (out.content ?? []).find((c: { type: string }) => c.type === 'tool_use');
  const hours = ((use?.input?.hours ?? []) as Hour[])
    .filter((h) => (fields as string[]).includes(h.field) && /^\d{4}-\d{2}-\d{2}$/.test(h.date) && /^\d{2}:00$/.test(h.start))
    .slice(0, 200);
  return json(200, { hours });
});
