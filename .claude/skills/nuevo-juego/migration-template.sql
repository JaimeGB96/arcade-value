-- Juego: <TITULO> (<id>)
-- Usa UNA de las dos variantes y borra la otra. Sustituye todo lo que va entre <>.
-- No hace falta tocar tablas, vistas, RLS ni submit_score.

-- ───────────── Variante A: juego nuevo ─────────────
insert into public.games (id, title, short_desc, long_desc, cat, cover, color, position, playable)
select '<id>', '<TITULO>', '<descripción corta>', '<descripción larga>',
       '<ARCADE|PUZZLE|SHOOTER|VERSUS>', 'cover-<slug>', '<cyan|magenta|yellow|green>',
       coalesce(max(position), 0) + 1, true
from public.games;

-- 12 puntuaciones de ejemplo: la primera es <best> y cada una baja entre 4 % y 8 %.
-- <best> debe ser una marca creíble para las reglas de puntuación del juego.
with recursive game(game_id, pos, best) as (
  select id, position, <best> from public.games where id = '<id>'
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

-- ───────────── Variante B: activar un juego simulado ─────────────
-- Sus 12 puntuaciones de ejemplo ya existen. Si su escala no encaja con las reglas
-- nuevas, pide confirmación y añade antes de la semilla de la variante A:
--   delete from public.scores where game_id = '<id>' and is_seed;
update public.games
set title      = '<TITULO>',
    short_desc = '<descripción corta>',
    long_desc  = '<descripción larga>',
    cover      = 'cover-<slug>',
    playable   = true
where id = '<id>';

-- ───────────── Comprobaciones (execute_sql, no van en el archivo) ─────────────
-- select * from public.games where id = '<id>';
-- select count(*), max(score) from public.scores where game_id = '<id>' and is_seed;
-- select * from public.leaderboard where game_id = '<id>' order by rank limit 12;
