// Whop → Supabase: keeps public.memberships in sync with Whop payments.
// Point a Whop webhook at this function's URL. Auth: Whop's signed headers
// (Standard Webhooks) checked with the WHOP_WEBHOOK_SECRET secret, or ?token=<same secret>.
//
// Safety rules (29 Dec 2026, after a security review):
//  - A manually-granted row (founder, co-founder, free guest) is never touched by Whop.
//  - A plan id that is present but not in whop_plans is a DIFFERENT product: it never grants access.
//  - A cancellation only lowers access if it is the membership that currently grants it, so cancelling
//    an old membership can't switch off a newer active one (e.g. after an upgrade).
import { createClient } from 'npm:@supabase/supabase-js@2';

const SECRET = Deno.env.get('WHOP_WEBHOOK_SECRET') ?? '';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const enc = new TextEncoder();
async function hmac(keyBytes: Uint8Array, msg: string) {
  const key = await crypto.subtle.importKey('raw', keyBytes as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
  return btoa(String.fromCharCode(...sig));
}
function b64(s: string) { try { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); } catch { return null; } }
function same(a: string, b: string) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

async function verified(req: Request, body: string) {
  if (!SECRET) return false;
  const token = new URL(req.url).searchParams.get('token');
  if (token && same(token, SECRET)) return true;
  const id = req.headers.get('webhook-id'), ts = req.headers.get('webhook-timestamp'), sigs = req.headers.get('webhook-signature');
  if (!id || !ts || !sigs) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 600) return false;
  const raw = SECRET.replace(/^(whsec_|ws_)/, '');
  const keys = [b64(raw), enc.encode(SECRET)].filter(Boolean) as Uint8Array[];
  for (const k of keys) {
    const want = await hmac(k, `${id}.${ts}.${body}`);
    if (sigs.split(' ').some(s => same(s.split(',')[1] ?? '', want))) return true;
  }
  return false;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('ok');
  const body = await req.text();
  if (!(await verified(req, body))) return new Response('unauthorised', { status: 401 });
  let ev: any; try { ev = JSON.parse(body); } catch { return new Response('bad json', { status: 400 }); }

  const type = String(ev.type ?? ev.action ?? ev.event ?? '');
  const d = ev.data ?? ev;
  const email = String(d.user?.email ?? d.email ?? d.member?.email ?? d.customer?.email ?? '').trim().toLowerCase();
  const planId = String(d.plan?.id ?? d.plan_id ?? d.plan ?? '');
  const memId = d.id ? String(d.id) : null;
  const isMembershipEvent = /membership/i.test(type);
  if (!email) return new Response('no email, ignored');

  let active: boolean | null = null;
  if (/invalid|deactivat|cancel|expir|refund|ended|paused/i.test(type)) active = false;
  else if (/valid|activat|created|renew|succeeded|went_valid|trial/i.test(type)) active = true;
  if (typeof d.valid === 'boolean') active = d.valid;
  if (typeof d.status === 'string') { if (/^(active|trialing|completed)$/i.test(d.status)) active = true; if (/^(expired|canceled|cancelled|past_due|unresolved|drafted)$/i.test(d.status)) active = false; }
  if (active === null) return new Response('event ignored');

  const { data: cur } = await db.from('memberships').select('plan,status,note,whop_membership_id').eq('email', email).maybeSingle();

  // Manual grants (founder, co-founder, free guests) are off-limits to the webhook.
  // Webhook-written rows carry no note, or a 'needs plan: …' note, so those stay editable.
  if (cur?.note && !cur.note.startsWith('needs plan')) return new Response('manual row, unchanged');

  const { data: map } = await db.from('whop_plans').select('plan').eq('whop_plan_id', planId).maybeSingle();
  if (planId && !map?.plan) console.warn('whop-webhook: unmapped plan', planId);

  // A plan id that is present but unmapped is a different product, so it never resolves a plan.
  // With no plan id (e.g. a plain renewal) we keep the plan already on file.
  const plan = planId ? (map?.plan ?? null) : (cur?.plan ?? null);
  const now = new Date().toISOString();
  const differentMembership = isMembershipEvent && memId && cur?.whop_membership_id && cur.whop_membership_id !== memId;

  if (active === false) {
    // Only let a cancellation lower access if it is the membership that currently grants it.
    if (differentMembership) return new Response('other membership, unchanged');
    const row: Record<string, unknown> = { email, plan: cur?.plan ?? plan ?? 'command', status: 'inactive', whop_membership_id: memId ?? cur?.whop_membership_id ?? null, whop_plan_id: planId || cur?.whop_plan_id || null, updated_at: now };
    const { error } = await db.from('memberships').upsert(row);
    if (error) return new Response(error.message, { status: 500 });
    return new Response('ok');
  }

  // active === true
  if (!plan) {
    // Unknown plan. If access already comes from a different membership, leave it alone.
    if (differentMembership) return new Response('unknown plan, existing membership untouched');
    const row: Record<string, unknown> = { email, plan: cur?.plan ?? 'command', status: 'inactive', whop_membership_id: memId, whop_plan_id: planId || null, note: `needs plan: Whop plan ${planId || '(none)'} is not in whop_plans`, updated_at: now };
    const { error } = await db.from('memberships').upsert(row);
    if (error) return new Response(error.message, { status: 500 });
    return new Response('event saved, needs plan mapping');
  }

  const row: Record<string, unknown> = { email, plan, status: 'active', whop_membership_id: memId, whop_plan_id: planId || null, note: null, updated_at: now };
  const { error } = await db.from('memberships').upsert(row);
  if (error) return new Response(error.message, { status: 500 });
  return new Response('ok');
});
