-- Juego: REACTOR (reactor), SPEC 08
-- Solo datos: no toca tablas, vistas, RLS ni submit_score.

insert into public.games (id, title, short_desc, long_desc, cat, cover, color, position, playable)
select 'reactor', 'REACTOR', 'Gira en órbita y revienta el núcleo.',
       'Tu paleta recorre el borde del reactor. Rompe los anillos giratorios, alcanza el núcleo y no dejes escapar la pelota. Encadena placas sin tocarla para multiplicar.',
       'ARCADE', 'cover-reactor', 'green',
       coalesce(max(position), 0) + 1, true
from public.games;

-- 12 puntuaciones de ejemplo: la primera es 24000 y cada una baja entre 4 % y 8 %.
with recursive game(game_id, pos, best) as (
  select id, position, 24000 from public.games where id = 'reactor'
), players(names) as (
  select array['PX_KAI','NEONFOX','Z3R0COOL','M00NRYU','VAULT_07','GLITCHA','ATARI_KID','CYBER_LU',
               'MAGENTA88','SCANLINE','BIT_LORD','ARKADYA','DROID_X','RGB_QUEEN','PIXEL_DAD','RETROVIRA',
               'VECTORX','JOY_STK']
), series as (
  select game_id, pos, 1 as i, best as score from game
  union all
  select s.game_id, s.pos, s.i + 1,
         greatest(1, least(floor(s.score * (1 - (0.04 + 0.04 * (((s.i * 3 + s.pos * 5) % 9) / 8.0))))::integer, s.score - 1))
  from series s where s.i < 12
)
insert into public.scores (game_id, player_name, score, is_seed, created_at)
select s.game_id,
       p.names[((s.pos * 5 + (s.i - 1) * 7) % 18) + 1],
       s.score,
       true,
       now() - make_interval(hours => ((s.i - 1) * 60 + (s.pos * 7) % 24) % 720 + 1)
from series s cross join players p;
