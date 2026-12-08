-- Juego: SNAKE (snake)
-- SPEC 09: sustituye la entrada simulada `serpentina` y se queda con sus puntuaciones.
-- No toca tablas, vistas, RLS ni submit_score. Va entero en una transacción.

-- 1. `position` es única: se libera la 4 sin borrar todavía la fila antigua
update public.games
set position = (select max(position) + 1 from public.games)
where id = 'serpentina';

-- 2. Fila nueva en la posición 4
insert into public.games (id, title, short_desc, long_desc, cat, cover, color, position, playable)
values (
  'snake',
  'SNAKE',
  'Crece, muda y no te muerdas.',
  'Una serpiente de luz devora núcleos magenta. Muda para soltar media cola y cobrarla: cuanto más larga, más paga. Lo que sueltas queda como obstáculo durante un momento.',
  'ARCADE',
  'cover-snake',
  'green',
  4,
  true
);

-- 3. Las puntuaciones pasan a `snake` sin cambiar sus valores
update public.scores
set game_id = 'snake'
where game_id = 'serpentina';

-- 4. Ya sin puntuaciones que la referencien, se borra la fila antigua
delete from public.games
where id = 'serpentina';
