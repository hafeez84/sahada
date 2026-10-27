#!/usr/bin/env bash
# End-to-end UI tests (Maestro) on the booted iOS simulator. The app must already be installed
# (npx expo run:ios once) and Metro running against the backend you test:
#
#   local:   supabase start, then in apps/mobile:
#            EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 EXPO_PUBLIC_SUPABASE_ANON_KEY=<local anon key> npx expo start
#            scripts/e2e.sh local          # resets the local DB; full player + organizer lifecycle
#   hosted:  npx expo start (uses .env)
#            scripts/e2e.sh hosted <10-digit phone> <otp> [busy slot, e.g. "14:00–15:00"] [city]
#            # login, explore, create→manage→cancel, profile/settings. Uses a real account; the
#            # match it creates is cancelled again and the city is restored.
#   Android: E2E_ANDROID=emulator-5554 scripts/e2e.sh local   (booted emulator, app installed with
#            npx expo run:android; the app maps 127.0.0.1 to the emulator's 10.0.2.2 itself)
set -euo pipefail
cd "$(dirname "$0")/../apps/mobile"
M=${MAESTRO:-$HOME/.maestro/bin/maestro}
F=.maestro
sql() { docker exec supabase_db_sahada psql -U postgres -q -t -c "$1"; }
DEV=${E2E_ANDROID:-}
# iOS keeps the keychain (our session) across clearState; Android's clearState wipes it already.
keyreset() { [ -n "$DEV" ] || xcrun simctl keychain booted reset; }
# iOS: the simulator keeps this position. Android: a mock position only lasts for the Maestro session
# that sets it, so flows that need one (checkin_gps) call setLocation themselves.
loc() { [ -n "$DEV" ] || xcrun simctl location booted set "$1,$2"; }
appearance() { if [ -n "$DEV" ]; then adb -s "$DEV" shell cmd uimode night "$([ "$1" = dark ] && echo yes || echo no)" >/dev/null; else xcrun simctl ui booted appearance "$1"; fi; }
login() { keyreset; run -e PHONE="$1" -e OTP="$2" $F/login.yaml; }
# Without DEV, pin the booted iOS simulator: with an emulator also running Maestro would pick it.
IOS_SIM=$(xcrun simctl list devices booted | grep -oE '[0-9A-F]{8}-([0-9A-F]{4}-){3}[0-9A-F]{12}' | head -1)
run() { "$M" --device "${DEV:-$IOS_SIM}" test --config $F/config.yaml "$@"; }
[ -z "$DEV" ] || PATH=$PATH:$HOME/Library/Android/sdk/platform-tools

loc 38.3552 38.3095   # central Malatya

case "${1:-}" in
local)
  (cd ../.. && supabase db reset)
  # New player: sign-up with GPS city, join + leave a seeded match.
  keyreset
  run -e PHONE=5320000099 -e OTP=123456 $F/signup.yaml
  [ "$(sql "select positions::text from profiles p join auth.users u on u.id = p.id where u.phone = '905320000099';" | tr -d ' ')" = "{midfielder,goalkeeper}" ] || { echo 'positions not saved'; exit 1; }
  run $F/join_leave.yaml
  # Organizer (Mert): his Yeşil Vadi match is in the booking window. He reports + blocks Burak.
  login 5320000002 123456
  run $F/organizer_booking.yaml
  # 10l: Mert books Selim's posted hour at Kayısı Arena, no call needed.
  run $F/book_hour.yaml
  [ "$(sql "select count(*) from matches m join pitch_slots s on s.match_id = m.id where m.booked_hour and m.organizer_id = '11111111-1111-4111-8111-000000000002' and m.pitch_price_kurus = 240000;" | tr -d ' ')" = 1 ] || { echo 'posted hour not booked'; exit 1; }
  run $F/settings_legal.yaml
  # Match day (0056): starts in 15 min. Mert marks Emre "Geldi" and takes Eren out; Burak opens the
  # app at the pitch and is checked in by location.
  M5=66666666-6666-4666-8666-000000000005
  sql "update matches set starts_at=now()+interval '15 min', ends_at=now()+interval '75 min', join_deadline=now()-interval '1 min' where id='$M5';"
  run $F/checkin_organizer.yaml
  [ "$(sql "select (select status || '/' || checkin_method from participants where match_id='$M5' and user_id='11111111-1111-4111-8111-000000000001') || ' ' || (select status from participants where match_id='$M5' and user_id='11111111-1111-4111-8111-000000000012');" | tr -s ' ' | sed 's/^ //')" = "checked_in/organizer removed" ] || { echo 'organizer arrival/removal not stored'; exit 1; }
  login 5320000003 123456
  # Close the app first: left open after login, it would check Burak in the moment the position moves,
  # before checkin_gps.yaml is watching for the banner.
  [ -n "$DEV" ] || xcrun simctl terminate booted app.sahada.mobile
  loc 38.3401 38.3301
  run $F/checkin_gps.yaml
  loc 38.3552 38.3095
  # After the match: rate, crew, repeat.
  # The daily card job has run before (it stores everyone's starting overall; seed players come after the migrations).
  sql "select public.run_card_moves();" >/dev/null
  sql "update matches set starts_at=now()-interval '2 hours', ends_at=now()-interval '1 hour', join_deadline=now()-interval '3 hours', status='played' where id='$M5';"
  login 5320000002 123456
  run $F/rate_crew_repeat.yaml
  [ "$(sql "select rating_count from pitches where id='22222222-2222-4222-8222-000000000003';" | tr -d ' ')" = 1 ] || { echo 'pitch rating not saved'; exit 1; }
  [ "$(sql "select phone from pitches where id='22222222-2222-4222-8222-000000000003';" | tr -d ' ')" = "+904223330000" ] || { echo 'phone correction not saved'; exit 1; }
  [ "$(sql "select passing from ratings where rater_id='11111111-1111-4111-8111-000000000002' and ratee_id='11111111-1111-4111-8111-000000000003' order by created_at desc limit 1;" | tr -d ' ')" = 5 ] || { echo 'skill rating not saved'; exit 1; }
  # The next morning's card job: Burak hears about his new overall exactly when it moved (0048).
  B=11111111-1111-4111-8111-000000000003
  moved=$(sql "select card_seen_overall <> (public.player_card(id) ->> 'overall')::int from profiles where id='$B';" | tr -d ' ')
  sql "select public.run_card_moves();" >/dev/null
  [ "$(sql "select count(*) > 0 from notifications where user_id='$B' and type='card_moved';" | tr -d ' ')" = "$moved" ] || { echo 'card_moved push wrong'; exit 1; }
  # Explore/map and links on seeded data, then the throwaway account signs out, back in, deletes
  # itself, and a signed-out link is sent to Welcome.
  login 5320000001 123456
  run $F/explore.yaml
  run $F/leaderboard.yaml
  # Oyunda (0049): Emre adds his own; Mert's are seeded so his profile has names to copy.
  sql "update profiles set games='{}', gamer_tags='{}' where id='11111111-1111-4111-8111-000000000001'; update profiles set games='{cs2}', gamer_tags='{\"steam\":\"mert_k\"}' where id='11111111-1111-4111-8111-000000000002';" >/dev/null
  run $F/oyunda.yaml
  [ "$(sql "select games::text || (gamer_tags ->> 'psn') from profiles where id='11111111-1111-4111-8111-000000000001';" | tr -d ' ')" = "{eafc}e2e_emre" ] || { echo 'oyunda not saved'; exit 1; }
  # Server unreachable: the match screen offers a retry, which works once it is back.
  docker stop supabase_kong_sahada >/dev/null
  run -e STEP=down $F/load_error.yaml || { docker start supabase_kong_sahada >/dev/null; exit 1; }
  docker start supabase_kong_sahada >/dev/null; sleep 3
  run -e STEP=up $F/load_error.yaml
  # Imported (unverified) pitches as scripts/import_pitches.py would write them; fixtures keep this offline.
  sql "select public.import_pitch_batch('[
    {\"source\":\"overture\",\"source_ref\":\"e2e-1\",\"name\":\"Ayyıldız Kapalı Halı Saha\",\"city\":\"Malatya\",\"district\":\"Battalgazi\",\"lat\":38.37,\"lng\":38.33,\"indoor\":true,\"confidence\":1},
    {\"source\":\"overture\",\"source_ref\":\"e2e-2\",\"name\":\"VIP Arena Kapali Ikiz Hali Sahalari\",\"city\":\"Malatya\",\"district\":\"Yeşilyurt\",\"lat\":38.3744,\"lng\":38.2777,\"indoor\":true,\"confidence\":0.9},
    {\"source\":\"overture\",\"source_ref\":\"e2e-3\",\"name\":\"Final Hali Saha\",\"city\":\"Malatya\",\"district\":\"Yeşilyurt\",\"lat\":38.353,\"lng\":38.2909,\"indoor\":false,\"confidence\":1}
  ]'::jsonb);" >/dev/null
  run $F/pitch_picker.yaml
  [ "$(sql "select phone || '/' || (phone_verified_at is not null)::text || '/' || status from pitches where name = 'Test Kapalı Halı Saha';" | tr -d ' ')" = "+904223334455/false/pending" ] || { echo 'added pitch not pending with its (unverified) phone'; exit 1; }
  # Owners: Onur claims Kuzey Park, Emre (admin) approves, Onur names fields and hosts on "B".
  sql "update profiles set is_admin = true where id = '11111111-1111-4111-8111-000000000001';"
  login 5320000004 123456
  run $F/owner_claim.yaml
  login 5320000001 123456
  run -e STEP=claim $F/admin_review.yaml
  [ "$(sql "select status from pitches where name = 'Test Kapalı Halı Saha';" | tr -d ' ')" = approved ] || { echo 'added pitch not approved'; exit 1; }
  login 5320000004 123456
  run $F/owner_match.yaml
  [ "$(sql "select count(*) from matches m where m.owner_hosted and m.field_label = 'B' and m.format = '6v6' and m.pitch_price_kurus = 216000 and not exists (select 1 from participants p where p.match_id = m.id);" | tr -d ' ')" = 1 ] || { echo 'owner match not stored as seatless on field B with the pre-filled 6v6 / 2160 TL'; exit 1; }
  login 5320000001 123456
  run -e STEP=report $F/admin_review.yaml
  # Pitch busy: Emre moves match 1; Selim (already in) leaves with a refund under 24 h.
  run -e STEP=organizer $F/reschedule.yaml
  login 5320000005 123456
  run -e STEP=player $F/reschedule.yaml
  [ "$(sql "select status from participants where match_id = '66666666-6666-4666-8666-000000000001' and user_id = '11111111-1111-4111-8111-000000000005';" | tr -d ' ')" = cancelled_refund ] || { echo 'free leave after reschedule not refunded'; exit 1; }
  # 10l: Selim (Sahip of Kayısı Arena) sees the booking in owner mode and opens two more hours.
  run $F/owner_hours.yaml
  [ "$(sql "select count(*) from pitch_slots where pitch_id = '22222222-2222-4222-8222-000000000001' and field_label = 'Saha 2';" | tr -d ' ')" = 2 ] || { echo 'owner hours not posted'; exit 1; }
  # Favoriler + chat: Can (in match 1) picks a club and a favorite pitch, then writes in match 1's chat.
  login 5320000006 123456
  run -e STEP=fav $F/favorites_chat.yaml
  sql "insert into matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players, pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline) select '11111111-1111-4111-8111-000000000001', id, now() + make_interval(days => d), now() + make_interval(days => d, hours => 1), '5v5', 10, 8, 200000, 20000, 0, now() + make_interval(days => d - 1) from pitches, generate_series(5, 6) d where name = 'Kuzey Park Halı Saha';" >/dev/null
  [ "$(sql "select count(*) from notifications where user_id = '11111111-1111-4111-8111-000000000006' and type = 'fav_match';" | tr -d ' ')" = 1 ] || { echo 'favorite pitch: expected exactly one notification for two new matches'; exit 1; }
  [ "$(sql "select fav_club from profiles where id = '11111111-1111-4111-8111-000000000006';" | tr -d ' ')" = Galatasaray ] || { echo 'club not saved'; exit 1; }
  run -e STEP=send $F/favorites_chat.yaml
  login 5320000001 123456
  run -e STEP=read $F/favorites_chat.yaml
  # Trust & safety: Burak asks for money in match 1's chat; Can reports it; Emre (admin) confirms,
  # Burak goes on hold (+60), then Emre lifts it.
  sql "insert into match_messages (match_id, user_id, body) values ('66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000003', 'Yer için önce bana IBAN''dan 200 TL gönder');" >/dev/null
  login 5320000006 123456
  run -e STEP=report $F/trust_admin.yaml
  [ "$(sql "select count(*) from reports where reporter_id = '11111111-1111-4111-8111-000000000006' and reason = 'asked_money_iban' and match_id = '66666666-6666-4666-8666-000000000001' and details like '%IBAN%';" | tr -d ' ')" = 1 ] || { echo 'chat report not stored with match and quote'; exit 1; }
  login 5320000001 123456
  run -e STEP=admin $F/trust_admin.yaml
  [ "$(sql "select (not p.is_on_hold)::text || '/' || (rs.cleared_at is not null)::text from profiles p join risk_scores rs on rs.user_id = p.id where p.id = '11111111-1111-4111-8111-000000000003';" | tr -d ' ')" = "true/true" ] || { echo 'hold not lifted'; exit 1; }
  # Deep links: by match id and by share code (sahada://m/CODE).
  run -e LINK=sahada://match/66666666-6666-4666-8666-000000000002 $F/deeplink.yaml
  code=$(sql "select share_code from matches where id = '66666666-6666-4666-8666-000000000002';" | tr -d ' ')
  run -e LINK="sahada://m/$code" $F/deeplink.yaml
  # Light theme: the system switches to light and the main tabs still render and work.
  appearance light
  run $F/explore.yaml
  appearance dark
  # Organizer loop (date/time/deadline pickers, overlap guard, manage, cancel) and profile/settings,
  # as Selim with a match of his own tomorrow 18:00 to collide with.
  sql "insert into matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players, pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline) select '11111111-1111-4111-8111-000000000005', '22222222-2222-4222-8222-000000000001', t, t + interval '1 hour', '5v5', 10, 8, 200000, 20000, 0, t - interval '3 hours' from (select ((now() at time zone 'Europe/Istanbul')::date + 1 + time '18:00') at time zone 'Europe/Istanbul' as t) x;" >/dev/null
  login 5320000005 123456
  run -e TAKEN_TIME="18:00–19:00" $F/create_manage.yaml
  [ "$(sql "select bench_slots from matches where organizer_id = '11111111-1111-4111-8111-000000000005' order by created_at desc limit 1;" | tr -d ' ')" = "2" ] || { echo 'bench seats not saved'; exit 1; }
  run -e CITY=Malatya $F/profile_settings.yaml
  # A public pitch added from Profil → Sahalarım: no phone, pinned on the map, claimed, pending.
  run $F/add_public_pitch.yaml
  [ "$(sql "select is_public::text || '/' || coalesce(phone, '-') || '/' || (address is not null)::text || '/' || status || '/' || (select o.status from pitch_owners o where o.pitch_id = p.id) from pitches p where name = 'Test Park Sahası';" | tr -d ' ')" = "true/-/true/pending/pending" ] || { echo 'public pitch not stored as pending, phoneless, with address and claim'; exit 1; }
  # Admin: reject that claim and pitch, dismiss Mert's report about Burak, close an account on hold.
  sql "update profiles set is_on_hold = true where id = '11111111-1111-4111-8111-000000000007';" >/dev/null
  login 5320000001 123456
  run -e STEP=reject $F/admin_review.yaml
  [ "$(sql "select (select status from pitches where name = 'Test Park Sahası') || '/' || (select o.status from pitch_owners o join pitches p on p.id = o.pitch_id where p.name = 'Test Park Sahası') || '/' || (select status from reports where reporter_id = '11111111-1111-4111-8111-000000000002' and reported_id = '11111111-1111-4111-8111-000000000003') || '/' || (select is_banned::text from profiles where id = '11111111-1111-4111-8111-000000000007');" | tr -d ' ')" = "rejected/rejected/dismissed/true" ] || { echo 'admin rejections/ban not stored'; exit 1; }
  # Sahada Kupası: Emre (admin) creates a cup, Mert registers his 5-player crew, Emre enters the result.
  sql "insert into crews (id, name, owner_id) values ('eeeeeeee-eeee-4eee-8eee-000000000001', 'Perşembe Ekibi', '11111111-1111-4111-8111-000000000002'); insert into crew_members (crew_id, user_id) select 'eeeeeeee-eeee-4eee-8eee-000000000001', ('11111111-1111-4111-8111-0000000000' || lpad(n::text, 2, '0'))::uuid from generate_series(2, 6) n;" >/dev/null
  run -e STEP=create $F/tournament.yaml
  login 5320000002 123456
  run -e STEP=register $F/tournament.yaml
  run -e STEP=avatar $F/tournament.yaml
  [ "$(sql "select avatar from profiles where id = '11111111-1111-4111-8111-000000000002';" | tr -d ' ')" = "rabona" ] || { echo 'avatar not saved'; exit 1; }
  sql "update tournaments set starts_at = now() - interval '1 hour', registration_deadline = now() - interval '1 day';" >/dev/null
  login 5320000001 123456
  run -e STEP=result $F/tournament.yaml
  [ "$(sql "select status || '/' || (select name from crews where id = champion_crew_id) from tournaments;" | tr -d ' ')" = "finished/PerşembeEkibi" ] || { echo 'cup result not stored'; exit 1; }
  login 5320000099 123456
  run -e PHONE=5320000099 -e OTP=123456 $F/account.yaml
  # Pitch owner sign-up (10i): the claim carries two field names, applied once an admin verifies it.
  keyreset
  # owner_match named Kuzey Park's fields A/B; give the claim its unnamed 2 grounds back (Saha 1, Saha 2).
  sql "update pitches set field_labels = '{}' where name = 'Kuzey Park Halı Saha';" >/dev/null
  run -e PHONE=5320000098 -e OTP=123456 $F/owner_signup.yaml
  [ "$(sql "select o.field_labels::text || '/' || o.status from pitch_owners o join auth.users u on u.id = o.user_id where u.phone = '905320000098';" | tr -d ' ')" = "{A,B}/pending" ] || { echo 'owner sign-up claim not stored'; exit 1; }
  # 10m: no player card, and the match waits as a draft (Kuzey Park has a Sahip by now, so its own field
  # names apply); approval publishes it.
  [ "$(sql "select p.is_player::text || '/' || m.status || '/' || m.field_label from profiles p join auth.users u on u.id = p.id join matches m on m.organizer_id = p.id where u.phone = '905320000098';" | tr -d ' ')" = "false/draft/Saha2" ] || { echo 'owner draft not stored'; exit 1; }
  sql "select public.approve_claim(o.pitch_id, o.user_id) from pitch_owners o join auth.users u on u.id = o.user_id where u.phone = '905320000098';" >/dev/null
  [ "$(sql "select m.status from matches m join auth.users u on u.id = m.organizer_id where u.phone = '905320000098';" | tr -d ' ')" != "draft" ] || { echo 'draft not published on approval'; exit 1; }
  ;;
hosted)
  phone=${2:?phone}; otp=${3:?otp}
  login "$phone" "$otp"
  run $F/explore.yaml
  run ${4:+-e "TAKEN_TIME=$4"} $F/create_manage.yaml
  run -e CITY="${5:-Malatya}" $F/profile_settings.yaml
  ;;
*) sed -n 2,13p "$0"; exit 1 ;;
esac
echo "e2e $1: all flows passed"
