-- Juego: FROGGER (frogger)
-- Fila nueva al final del catálogo. No toca tablas, vistas, RLS ni submit_score.

insert into public.games (id, title, short_desc, long_desc, cat, cover, color, position, playable)
select 'frogger', 'FROGGER',
       'Cruza la carretera y el río sin convertirte en papilla.',
       'Guía a tu rana a través de una carretera repleta de coches y un río de troncos y tortugas flotantes. Llena las cinco bocas del otro lado para completar la ronda; cada nivel acelera el tráfico y acorta el tiempo. Tres vidas y mucho asfalto por delante.',
       'ARCADE', 'cover-frogger', 'green', coalesce(max(position), 0) + 1, true
from public.games;
