# Juegos implementados — Arcade Vault

Fuente: tabla `games` de Supabase, consultada el 2026-12-08.

**Total en la base de datos:** 11 juegos (4 jugables, 7 simulados).

## Jugables (`playable = true`)

Tienen motor propio en canvas y guardan puntuaciones.

| Pos. | ID              | Título        | Categoría | Color   | Descripción                                  |
| ---: | --------------- | ------------- | --------- | ------- | -------------------------------------------- |
|    1 | `asteroides`    | ASTEROIDES    | SHOOTER   | magenta | Destruye la lluvia de rocas con tu nave.     |
|    4 | `snake`         | SNAKE         | ARCADE    | green   | Crece, muda y no te muerdas.                 |
|   10 | `cortocircuito` | CORTOCIRCUITO | PUZZLE    | yellow  | Une los dos bornes y haz saltar la descarga. |
|   11 | `reactor`       | REACTOR       | ARCADE    | green   | Gira en órbita y revienta el núcleo.         |

## Simulados (`playable = false`)

Están en el catálogo, pero la partida es simulada y no se guarda nada.

| Pos. | ID              | Título        | Categoría | Color   | Descripción                                         |
| ---: | --------------- | ------------- | --------- | ------- | --------------------------------------------------- |
|    2 | `bloque-buster` | BLOQUE BUSTER | ARCADE    | cyan    | Rebota la pelota y destruye muros de neón.          |
|    3 | `caida`         | CAÍDA         | PUZZLE    | magenta | Encaja las piezas antes de que el techo te aplaste. |
|    5 | `gloton`        | GLOTÓN        | ARCADE    | yellow  | Devora puntos y escapa de los fantasmas.            |
|    6 | `invasores`     | INVASORES     | SHOOTER   | green   | Defiende el planeta de filas alienígenas.           |
|    7 | `rocas`         | ROCAS         | SHOOTER   | yellow  | Pulveriza asteroides en gravedad cero.              |
|    8 | `ranaria`       | RANARIA       | ARCADE    | green   | Cruza la autopista de pixeles.                      |
|    9 | `duelo-pixel`   | DUELO PIXEL   | VERSUS    | cyan    | Dos paletas. Una pelota. Reflejos máximos.          |

## Detalle de los juegos jugables

### ASTEROIDES

Gira, propulsa y dispara en un espacio sin bordes. Los asteroides grandes se parten en medianos y los medianos en pequeños. Atrapa el núcleo 3x para disparar en abanico.

### SNAKE

Una serpiente de luz devora núcleos magenta. Muda para soltar media cola y cobrarla: cuanto más larga, más paga. Lo que sueltas queda como obstáculo durante un momento.

### CORTOCIRCUITO

Caen fichas de cable: muévelas y gíralas hasta unir el borne izquierdo con el derecho. El circuito se funde, lo de encima cae y puede provocar otra descarga en cadena.

### REACTOR

Tu paleta recorre el borde del reactor. Rompe los anillos giratorios, alcanza el núcleo y no dejes escapar la pelota. Encadena placas sin tocarla para multiplicar.
