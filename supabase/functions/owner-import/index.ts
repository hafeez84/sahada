// owner-import (10l, AI ile maç kur 10n): an owner's schedule (photo, Excel/CSV, text or a voice
// recording) → suggested matches. Nothing is saved here: the app shows the list, the owner fixes or
// unticks, and create_match opens each with every server check. A correction sends the current list
// back with what to change. Images and audio go to the model and are never stored (KVKK).
//
// Secrets: OPENROUTER_API_KEY or ANTHROPIC_API_KEY; OpenRouter wins when both are set. Claude takes no
// audio, so voice needs OpenRouter, and OpenRouter serves audio only with credits on the account. Deploy: supabase functions deploy owner-import
import { createClient } from 'npm:@supabase/supabase-js@2';
import * as XLSX from 'npm:xlsx@0.18.5';

const MODEL = 'claude-sonnet-5-5';
// OpenRouter tries these in order. The free models took 13–50 s and missed or misheard most voice
// clips (2026-10-31), so a paid Gemini goes first: a few tenths of a cent a request, paid from the
// OpenRouter credits (which audio needs anyway). The free ones stay as fallbacks; the list changes.
const MODELS = ['google/gemini-3.5-flash-lite', 'google/gemma-4-31b-it:free', 'nvidia/nemotron-3.5-super-vl:free'];
// Flash-Lite heard every "Pazartesi" as "Pazar" in tests, so voice gets the full Flash.
const AUDIO_MODELS = ['google/gemini-3.8-flash', 'thinkingmachines/inkling:free', 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free'];
const MAX_BYTES = 5 * 1024 * 1024;
const DAILY_LIMIT = 20;
const FORMATS = ['5v5', '6v6', '7v7'];
const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

type Kind = 'image' | 'sheet' | 'text' | 'audio';
type Proposal = { field: string; date: string; start: string; format?: string; priceKurus?: number };
type Body = { pitchId?: string; kind?: Kind; data?: string; mime?: string; current?: Proposal[] };
type Answer = { heard?: string; matches?: Proposal[] };

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const TOOL = {
  name: 'matches',
  description: 'Açılacak maçların listesi.',
  input_schema: {
    type: 'object',
    properties: {
      heard: { type: 'string', description: 'Konuşma ya da yazıdan ne anlaşıldığı, kısa (isim ve telefon yok)' },
      matches: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            field: { type: 'string', description: 'Saha adı, verilen listeden biri' },
            date: { type: 'string', description: 'YYYY-MM-DD (İstanbul)' },
            start: { type: 'string', description: 'HH:00, saat başı' },
            format: { type: 'string', enum: FORMATS, description: 'Söylendiyse' },
            priceKurus: { type: 'integer', description: 'Saatlik saha ücreti kuruş olarak, söylendiyse' },
          },
          required: ['field', 'date', 'start'],
        },
      },
    },
    required: ['matches'],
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
  const openRouterKey = Deno.env.get('OPENROUTER_API_KEY');
  if (body.kind === 'audio' && !openRouterKey) return json(400, { error: 'audio_unsupported' });

  // Ownership and the daily limit are checked by the database as this user.
  const { data: fields, error: ownErr } = await supabase.rpc('owner_import_start', { p_pitch_id: body.pitchId, p_limit: DAILY_LIMIT });
  if (ownErr) return json(403, { error: ownErr.message });

  let content: Part[];
  if (body.kind === 'image') {
    const mime = body.mime === 'image/png' ? 'image/png' : 'image/jpeg';
    content = [{ type: 'image', source: { type: 'base64', media_type: mime, data: body.data } }];
  } else if (body.kind === 'audio') {
    content = [{ type: 'audio', source: { type: 'base64', media_type: body.mime ?? 'audio/wav', data: body.data } }];
  } else if (body.kind === 'sheet') {
    let csv: string;
    try {
      const wb = XLSX.read(body.data, { type: 'base64' });
      csv = wb.SheetNames.slice(0, 3).map((n) => `# ${n}\n${XLSX.utils.sheet_to_csv(wb.Sheets[n])}`).join('\n\n');
    } catch {
      return json(400, { error: 'unreadable_sheet' });
    }
    content = [{ type: 'text', text: csv.slice(0, 60_000) }];
  } else {
    content = [{ type: 'text', text: body.data.slice(0, 4_000) }];
  }

  const now = new Date(Date.now() + 3 * 3600e3);
  const today = `${now.toISOString().slice(0, 10)} ${DAYS[now.getUTCDay()]}`;
  const current = (body.current ?? []).slice(0, 100);
  const prompt = [
    `Bugün ${today} (İstanbul). Bu halı saha tesisinin işletmecisi oyuncuların katılacağı maçlar açmak istiyor. Sahalar: ${(fields as string[]).join(', ')}.`,
    'Program tablosu ya da fotoğrafıysa: HER satırı ve HER gün sütununu tek tek oku; BOŞ olan her saat için bir maç yaz. Dolu, rezerve, isim yazılı ya da çizili saatleri alma. Hiçbir hücreyi atlama.',
    'Konuşma ya da yazıysa: söylenen her saat için bir maç yaz. Halı saha 08:00–23:00 arası açıktır: "8\'de", "akşam 9" gibi 1–11 arası saatler akşamdır (20:00, 21:00). "6\'dan 10\'a kadar" 18:00, 19:00, 20:00 ve 21:00 demek.',
    'Her maç 60 dakika ve saat başında başlar. "Yarın", "cumartesi" gibi ifadeleri bugüne göre çöz; geçmiş bir günü alma.',
    '"7\'ye 7", "yedili" gibi ifadeler format: 5v5, 6v6 ya da 7v7. Söylenmediyse format koyma. Saatlik saha ücreti söylendiyse priceKurus yaz (2.400 TL = 240000), yoksa koyma.',
    'Konuşma ya da yazıysa heard alanına ne anladığını bir cümleyle yaz. Kişi adı ve telefon numarasını asla yazma. Saha adı listede yoksa en yakın olanı seç; tek saha varsa hep onu kullan.',
    current.length ? `Şu anki liste: ${JSON.stringify(current)}. İşletmeci bu listede bir düzeltme istiyor: düzeltmeyi uygula ve TAM yeni listeyi yaz.` : '',
  ].filter(Boolean).join('\n');

  const answer = openRouterKey
    ? await openRouter(content, prompt, body.kind === 'audio' ? AUDIO_MODELS : MODELS)
    : await anthropic(content, prompt);
  if (!answer) return json(502, { error: 'ai_failed' });
  const matches = (answer.matches ?? [])
    .filter((m) => (fields as string[]).includes(m.field) && /^\d{4}-\d{2}-\d{2}$/.test(m.date) && /^\d{2}:00$/.test(m.start))
    .map((m) => ({
      field: m.field, date: m.date, start: m.start,
      format: FORMATS.includes(m.format ?? '') ? m.format : undefined,
      priceKurus: Number.isInteger(m.priceKurus) && m.priceKurus! > 0 && m.priceKurus! < 10_000_000 ? m.priceKurus : undefined,
    }))
    .slice(0, 100);
  return json(200, { heard: typeof answer.heard === 'string' ? answer.heard.slice(0, 300) : null, matches });
});

const JSON_ONLY = 'Cevabı SADECE şu biçimde JSON olarak ver, başka hiçbir şey yazma: ' +
  '{"heard":"…","matches":[{"field":"Saha 1","date":"2026-10-29","start":"20:00","format":"7v7","priceKurus":240000}]}';

type Part = { type: string; text?: string; source?: { type?: string; media_type: string; data: string } };

async function anthropic(content: Part[], prompt: string): Promise<Answer | null> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 8192,
      tools: [TOOL],
      tool_choice: { type: 'tool', name: 'matches' },
      messages: [{ role: 'user', content: [...content, { type: 'text', text: prompt }] }],
    }),
  });
  if (!res.ok) return null;
  const out = await res.json();
  return (out.content ?? []).find((c: { type: string }) => c.type === 'tool_use')?.input ?? null;
}

// The same request through OpenRouter. Many free providers can't be forced to call a tool,
// so they're asked for plain JSON instead; which model answered, how fast, and why it failed go to the logs.
async function openRouter(content: Part[], prompt: string, models: string[]): Promise<Answer | null> {
  const parts = content.map((c) => c.type === 'image'
    ? { type: 'image_url', image_url: { url: `data:${c.source!.media_type};base64,${c.source!.data}` } }
    : c.type === 'audio'
    ? { type: 'input_audio', input_audio: { data: c.source!.data, format: /wav/.test(c.source!.media_type) ? 'wav' : 'm4a' } }
    : c);
  const t0 = Date.now();
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${Deno.env.get('OPENROUTER_API_KEY')}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      models,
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
