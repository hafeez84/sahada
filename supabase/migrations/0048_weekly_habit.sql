-- Phase 10e: the weekly habit (10c research: football is weekly, so aim for one match a week).
-- 1. Monday "this week" push for players without a match yet.
-- 2. "Card moved" push the day after teammates rate you.
-- 3. Monthly city leaderboard: most matches, most MVPs, best fair play.

-- ---------------------------------------------------------------- 1. Monday digest
-- Every player with "Yakındaki yeni maçlar" on, no seat this week and at least one joinable match in
-- their city before next Monday gets one push naming the soonest match. Joinable = the list_matches
-- rules (0044): open, public, before the join deadline, a field seat left, women-only and blocks respected.
create or replace function public.run_weekly_digest(p_now timestamptz default now())
returns void language sql security definer set search_path = public as $$
  with win as (
    select p_now as a,
      (date_trunc('week', p_now at time zone 'Europe/Istanbul') + interval '7 days') at time zone 'Europe/Istanbul' as b,
      to_char(p_now at time zone 'Europe/Istanbul', 'IYYY-IW') as wk
  )
  insert into public.notifications (user_id, type, title, body, data)
  select pr.id, 'weekly_digest', format('Bu hafta şehrinde %s maç var', x.n),
    format('%s %s · %s · %s yer boş',
      (array['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'])[extract(dow from x.starts_at at time zone 'Europe/Istanbul')::int + 1],
      to_char(x.starts_at at time zone 'Europe/Istanbul', 'HH24:MI'), x.pitch, x.free),
    jsonb_build_object('match_id', x.id, 'week', win.wk)
  from public.profiles pr cross join win
  cross join lateral (
    select m.id, m.starts_at, pt.name as pitch, m.capacity - public.seats_taken(m.id) as free, count(*) over () as n
    from public.matches m join public.pitches pt on pt.id = m.pitch_id
    where pt.city = pr.city and m.status in ('open', 'booking', 'confirmed') and not m.is_private
      and m.starts_at > win.a and m.starts_at < win.b and m.join_deadline > win.a
      and public.seats_taken(m.id) < m.capacity
      and (not m.women_only or pr.gender = 'female')
      and not exists (select 1 from public.blocks bl
        where (bl.blocker_id = pr.id and bl.blocked_id = m.organizer_id) or (bl.blocker_id = m.organizer_id and bl.blocked_id = pr.id))
    order by m.starts_at, m.id
    limit 1
  ) x
  where pr.deleted_at is null and not pr.is_banned and pr.push_nearby and pr.city is not null
    and not exists (select 1 from public.participants p join public.matches m on m.id = p.match_id
      where p.user_id = pr.id and p.status in ('held', 'reserved', 'checked_in')
        and m.status in ('open', 'booking', 'confirmed') and m.starts_at > win.a and m.starts_at < win.b)
    and not exists (select 1 from public.notifications n
      where n.user_id = pr.id and n.type = 'weekly_digest' and n.data ->> 'week' = win.wk)
$$;
revoke execute on function public.run_weekly_digest(timestamptz) from public, anon, authenticated;
select cron.schedule('sahada-weekly-digest', '0 16 * * 1', $$ select public.run_weekly_digest(); $$);  -- Monday 19:00 Istanbul

-- ---------------------------------------------------------------- 2. card moved
-- The overall the player last heard about. Daily: anyone rated in the last 24 h whose overall differs
-- hears the new one; anyone without a stored value gets it stored silently.
-- ponytail: a level change with no new ratings shows up in the next rating push, and a player rated on
-- signup day before the first run gets no push for that first move.
alter table public.profiles add column card_seen_overall smallint;
update public.profiles set card_seen_overall = (public.player_card(id) ->> 'overall')::int where deleted_at is null;

create or replace function public.run_card_moves(p_now timestamptz default now())
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select p.id, p.card_seen_overall as was, (public.player_card(p.id) ->> 'overall')::int as now_
    from public.profiles p
    where p.deleted_at is null and p.card_seen_overall is not null
      and exists (select 1 from public.ratings x where x.ratee_id = p.id and x.created_at > p_now - interval '1 day')
  loop
    continue when r.now_ = r.was;
    perform public.notify(r.id, 'card_moved',
      format(case when r.now_ > r.was then 'Kartın yükseldi: %s → %s' else 'Kartın güncellendi: %s → %s' end, r.was, r.now_),
      'Takım arkadaşların puanladı. Kartına bak.');
    update public.profiles set card_seen_overall = r.now_ where id = r.id;
  end loop;
  update public.profiles set card_seen_overall = (public.player_card(id) ->> 'overall')::int
  where card_seen_overall is null and deleted_at is null;
end $$;
revoke execute on function public.run_card_moves(timestamptz) from public, anon, authenticated;
select cron.schedule('sahada-card-moves', '0 8 * * *', $$ select public.run_card_moves(); $$);  -- 11:00 Istanbul

-- push_notifications (0047) + the digest follows "Yakındaki yeni maçlar" like the other nearby pushes.
create or replace function public.push_notifications()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_headers jsonb := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json');
  v_token text := public.service_secret('EXPO_ACCESS_TOKEN');
  v_batch jsonb;
begin
  if v_token is not null then v_headers := v_headers || jsonb_build_object('Authorization', 'Bearer ' || v_token); end if;
  for v_batch in
    select jsonb_agg(m.msg) from (
      select jsonb_build_object('to', d.push_token, 'title', n.title, 'body', n.body, 'sound', 'default',
               'data', jsonb_build_object('type', n.type, 'matchId', coalesce(n.data ->> 'match_id', n.data ->> 'tournament_id'), 'id', n.id)) as msg,
             (row_number() over () - 1) / 100 as chunk
      from new_rows n
      join public.profiles pr on pr.id = n.user_id and pr.deleted_at is null
      join public.devices d on d.user_id = n.user_id and d.push_token is not null
      where (n.type not in ('match_soon', 'checkin_open') or pr.push_reminders)
        and (n.type not in ('fav_match', 'seat_left', 'weekly_digest') or pr.push_nearby)) m
    group by m.chunk
  loop
    perform net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := v_batch, headers := v_headers);
  end loop;
  update public.notifications set sent_at = now() where id in (select id from new_rows);
  return null;
end $$;

-- ---------------------------------------------------------------- 3. city leaderboard
-- My city's month (Istanbul time; 0 = this month, -1 = last): top 10 by check-ins, by MVP awards (most
-- votes in a match, ties count, as mvp_count in 0040) and by average fair play received (3+ ratings),
-- plus my own place in each. Deleted profiles and anyone in a block with me are left out.
create or replace function public.city_leaderboard(p_month_offset int default 0)
returns jsonb language sql stable security definer set search_path = public as $$
  with me as (select id, city from public.profiles where id = auth.uid()),
  mon as (
    select (date_trunc('month', now() at time zone 'Europe/Istanbul') + make_interval(months => p_month_offset)) as m0
  ),
  span as (
    select m0, (m0 at time zone 'Europe/Istanbul') as a, ((m0 + interval '1 month') at time zone 'Europe/Istanbul') as b from mon
  ),
  ms as (
    select m.id from public.matches m join public.pitches pt on pt.id = m.pitch_id, me, span
    where pt.city = me.city and m.starts_at >= span.a and m.starts_at < span.b and m.status <> 'cancelled'
  ),
  scores as (
    select 'matches' as cat, p.user_id as uid, count(*)::numeric as v
    from public.participants p where p.match_id in (select id from ms) and p.status = 'checked_in'
    group by p.user_id
    union all
    select 'mvp', t.player_id, count(*)::numeric from (
      select match_id, player_id, count(*) as n, max(count(*)) over (partition by match_id) as top
      from public.match_mvp_votes where match_id in (select id from ms) group by match_id, player_id) t
    where t.n = t.top group by t.player_id
    union all
    select 'fairPlay', r.ratee_id, round(avg(r.fair_play), 1)
    from public.ratings r where r.match_id in (select id from ms) and r.fair_play is not null
    group by r.ratee_id having count(*) >= 3
  ),
  ranked as (
    select s.cat, s.uid, s.v, rank() over (partition by s.cat order by s.v desc) as rk,
      row_number() over (partition by s.cat order by s.v desc, pr.first_name, pr.id) as rn,
      jsonb_build_object('id', pr.id, 'firstName', pr.first_name, 'lastName', left(pr.last_name, 1),
        'avatar', pr.avatar, 'photoPath', pr.photo_path, 'value', s.v, 'rank', rank() over (partition by s.cat order by s.v desc),
        'me', pr.id = (select id from me)) as row
    from scores s join public.profiles pr on pr.id = s.uid and pr.deleted_at is null
    where not exists (select 1 from public.blocks bl
      where (bl.blocker_id = auth.uid() and bl.blocked_id = s.uid) or (bl.blocker_id = s.uid and bl.blocked_id = auth.uid()))
  )
  select jsonb_build_object(
    'month', to_char((select m0 from span), 'YYYY-MM-DD'),
    'city', (select city from me),
    'matches', coalesce((select jsonb_agg(row order by rn) from ranked where cat = 'matches' and rn <= 10), '[]'),
    'mvp', coalesce((select jsonb_agg(row order by rn) from ranked where cat = 'mvp' and rn <= 10), '[]'),
    'fairPlay', coalesce((select jsonb_agg(row order by rn) from ranked where cat = 'fairPlay' and rn <= 10), '[]'),
    'mine', jsonb_build_object(
      'matches', (select row from ranked where cat = 'matches' and uid = (select id from me)),
      'mvp', (select row from ranked where cat = 'mvp' and uid = (select id from me)),
      'fairPlay', (select row from ranked where cat = 'fairPlay' and uid = (select id from me))))
$$;
revoke execute on function public.city_leaderboard(int) from public, anon, authenticated;
grant execute on function public.city_leaderboard(int) to authenticated;
