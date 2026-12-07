-- SPEC 06: catálogo de juegos y puntuaciones

-- ───────────── Tablas ─────────────
create table public.games (
  id         text primary key,
  title      text not null,
  short_desc text not null,
  long_desc  text not null,
  cat        text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover      text not null,
  color      text not null check (color in ('cyan','magenta','yellow','green')),
  position   integer not null unique,
  playable   boolean not null default false
);

create table public.scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references public.games(id),
  player_name text not null check (char_length(btrim(player_name)) between 1 and 10),
  score       integer not null check (score between 0 and 10000000),
  is_seed     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index scores_game_score_idx on public.scores (game_id, score desc, created_at, id);

-- ───────────── Vistas ─────────────
create view public.game_stats with (security_invoker = true) as
select game_id, max(score)::integer as best, count(*)::integer as plays
from public.scores
group by game_id;

create view public.leaderboard with (security_invoker = true) as
select game_id,
       (row_number() over (partition by game_id order by score desc, created_at asc, id asc))::integer as rank,
       player_name, score, created_at
from public.scores;

-- ───────────── Función de escritura ─────────────
create function public.submit_score(p_game_id text, p_player_name text, p_score integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_playable boolean;
  v_name text := btrim(p_player_name);
begin
  select playable into v_playable from public.games where id = p_game_id;
  if v_playable is null then
    raise exception 'Juego inexistente: %', p_game_id;
  end if;
  if not v_playable then
    raise exception 'El juego % no acepta puntuaciones', p_game_id;
  end if;

  insert into public.scores (game_id, player_name, score, is_seed)
  values (p_game_id, v_name, p_score, false);
end;
$$;

revoke execute on function public.submit_score(text, text, integer) from public;
grant execute on function public.submit_score(text, text, integer) to anon, authenticated;

-- ───────────── Seguridad (RLS) ─────────────
alter table public.games  enable row level security;
alter table public.scores enable row level security;

create policy "games_select_public"  on public.games  for select to anon, authenticated using (true);
create policy "scores_select_public" on public.scores for select to anon, authenticated using (true);

revoke all on public.games, public.scores, public.game_stats, public.leaderboard from anon, authenticated;
grant select on public.games, public.scores, public.game_stats, public.leaderboard to anon, authenticated;

-- ───────────── Semilla ─────────────
insert into public.games (id, title, short_desc, long_desc, cat, cover, color, position, playable) values
('asteroides', 'ASTEROIDES', 'Destruye la lluvia de rocas con tu nave.', 'Gira, propulsa y dispara en un espacio sin bordes. Los asteroides grandes se parten en medianos y los medianos en pequeños. Atrapa el núcleo 3x para disparar en abanico.', 'SHOOTER', 'cover-asteroides', 'magenta', 1, true),
('bloque-buster', 'BLOQUE BUSTER', 'Rebota la pelota y destruye muros de neón.', 'Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?', 'ARCADE', 'cover-bricks', 'cyan', 2, false),
('caida', 'CAÍDA', 'Encaja las piezas antes de que el techo te aplaste.', 'Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.', 'PUZZLE', 'cover-tetro', 'magenta', 3, false),
('serpentina', 'SERPENTINA', 'Crece sin morder tu propia cola.', 'Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.', 'ARCADE', 'cover-snake', 'green', 4, false),
('gloton', 'GLOTÓN', 'Devora puntos y escapa de los fantasmas.', 'Un círculo glotón patrulla un laberinto coleccionando puntos luminosos. Cuatro espectros lo persiguen, pero cada cierto tiempo aparece una píldora que invierte los papeles.', 'ARCADE', 'cover-glot', 'yellow', 5, false),
('invasores', 'INVASORES', 'Defiende el planeta de filas alienígenas.', 'Olas de pixeles hostiles descienden formación tras formación. Mueve tu cañón en horizontal y abre fuego con precisión, antes de que toquen la superficie.', 'SHOOTER', 'cover-invaders', 'green', 6, false),
('rocas', 'ROCAS', 'Pulveriza asteroides en gravedad cero.', 'Tu nave triangular flota en vacío absoluto. Dispara y rota para dividir rocas en fragmentos cada vez más pequeños. Cuidado con los OVNIs en el horizonte.', 'SHOOTER', 'cover-rocas', 'yellow', 7, false),
('ranaria', 'RANARIA', 'Cruza la autopista de pixeles.', 'Salta entre carriles de coches a toda velocidad y troncos a la deriva en el río. Llega a los nenúfares antes de que se acabe el tiempo.', 'ARCADE', 'cover-rana', 'green', 8, false),
('duelo-pixel', 'DUELO PIXEL', 'Dos paletas. Una pelota. Reflejos máximos.', 'El duelo más puro: dos paletas verticales se enfrentan por rebotar una pelota luminosa. Modo solitario contra la CPU o partida local a dos jugadores.', 'VERSUS', 'cover-duelo', 'cyan', 9, false);

-- 12 puntuaciones por juego: la primera iguala el best anterior y cada una baja entre 4 % y 8 %
-- (mínimo 1 punto). Alias: paso 7 sobre 18 nombres, así no se repiten dentro de un juego.
with recursive best(game_id, pos, best) as (
  values ('asteroides',1,32500), ('bloque-buster',2,28450), ('caida',3,184220),
         ('serpentina',4,7820), ('gloton',5,96400), ('invasores',6,54190),
         ('rocas',7,41200), ('ranaria',8,18900), ('duelo-pixel',9,24)
), players(names) as (
  select array['PX_KAI','NEONFOX','Z3R0COOL','M00NRYU','VAULT_07','GLITCHA','ATARI_KID','CYBER_LU',
               'MAGENTA88','SCANLINE','BIT_LORD','ARKADYA','DROID_X','RGB_QUEEN','PIXEL_DAD','RETROVIRA',
               'VECTORX','JOY_STK']
), series as (
  select game_id, pos, 1 as i, best as score from best
  union all
  select s.game_id, s.pos, s.i + 1,
         greatest(0, least(floor(s.score * (1 - (0.04 + 0.04 * (((s.i * 3 + s.pos * 5) % 9) / 8.0))))::integer, s.score - 1))
  from series s where s.i < 12
)
insert into public.scores (game_id, player_name, score, is_seed, created_at)
select s.game_id,
       p.names[((s.pos * 5 + (s.i - 1) * 7) % 18) + 1],
       s.score,
       true,
       now() - make_interval(hours => ((s.i - 1) * 60 + (s.pos * 7) % 24) % 720 + 1)
from series s cross join players p;
