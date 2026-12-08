# Sugerencias de juegos por hacer — Arcade Vault

Lo mantiene el agente `game-planner`.

Estados: `Sugerida`, `Recomendada`, `Descartada`, `En spec`, `Implementada`.

## Resumen

| ID            | Título      | Categoría | Estado      | Fecha      |
| ------------- | ----------- | --------- | ----------- | ---------- |
| `sobrecarga`  | SOBRECARGA  | VERSUS    | Recomendada | 2026-12-08 |
| `sonar`       | SONAR       | SHOOTER   | Sugerida    | 2026-12-08 |
| `prisma`      | PRISMA      | PUZZLE    | Sugerida    | 2026-12-08 |
| `eco`         | ECO         | ARCADE    | Recomendada | 2026-12-08 |
| `pendulo`     | PÉNDULO     | ARCADE    | Sugerida    | 2026-12-08 |
| `volteo`      | VOLTEO      | ARCADE    | Sugerida    | 2026-12-08 |
| `linterna`    | LINTERNA    | ARCADE    | Sugerida    | 2026-12-08 |
| `voladizo`    | VOLADIZO    | ARCADE    | Sugerida    | 2026-12-08 |
| `cerradura`   | CERRADURA   | PUZZLE    | Recomendada | 2026-12-08 |
| `bascula`     | BÁSCULA     | PUZZLE    | Sugerida    | 2026-12-08 |
| `simetria`    | SIMETRÍA    | PUZZLE    | Sugerida    | 2026-12-08 |
| `tinta`       | TINTA       | PUZZLE    | Sugerida    | 2026-12-08 |
| `cifra`       | CIFRA       | PUZZLE    | Sugerida    | 2026-12-08 |
| `rebote`      | REBOTE      | SHOOTER   | Recomendada | 2026-12-08 |
| `termica`     | TÉRMICA     | SHOOTER   | Sugerida    | 2026-12-08 |
| `contragolpe` | CONTRAGOLPE | SHOOTER   | Sugerida    | 2026-12-08 |
| `gemelos`     | GEMELOS     | SHOOTER   | Sugerida    | 2026-12-08 |
| `retroceso`   | RETROCESO   | SHOOTER   | Sugerida    | 2026-12-08 |
| `parada`      | PARADA      | VERSUS    | Recomendada | 2026-12-08 |
| `territorio`  | TERRITORIO  | VERSUS    | Sugerida    | 2026-12-08 |
| `esquiva`     | ESQUIVA     | VERSUS    | Sugerida    | 2026-12-08 |
| `corona`      | CORONA      | VERSUS    | Sugerida    | 2026-12-08 |
| `balistica`   | BALÍSTICA   | VERSUS    | Sugerida    | 2026-12-08 |

## Historial

### 2026-12-08

Contexto: 11 juegos en el catálogo, 4 jugables (`asteroides` SHOOTER magenta, `snake` ARCADE verde, `cortocircuito` PUZZLE amarillo, `reactor` ARCADE verde). Huecos: ningún VERSUS jugable y ningún jugable en cian. Specs de juegos existentes: 05, 07, 08, 09 (todas ya implementadas).

#### `sobrecarga` — SOBRECARGA (VERSUS, cian) — Recomendada

- **Descripción:** Tira y afloja de energía contra la CPU en cinco carriles.
- **Mecánica central:** El jugador (izquierda) y la CPU (derecha) lanzan pulsos por 5 carriles horizontales. Los pulsos que se cruzan en el mismo carril se anulan según su carga; el sobrante sigue avanzando. Mantener Espacio carga un pulso más fuerte (1 a 3) pero deja el carril desprotegido mientras cargas. Cada carril tiene un frente que se desplaza hacia el lado que pierde.
- **Puntuación:** +10 por pulso enemigo anulado, +100 × carga por pulso que llega a la base rival, +1000 × ronda al ganar la ronda (romper 3 carriles rivales). Bonus por ronda sin recibir impactos.
- **Vidas / fin:** 3 escudos de base; cada pulso rival que entra quita uno. Sin escudos, fin de partida. Cada ronda ganada sube `level`: la CPU dispara más rápido y combina cargas.
- **Controles:** Flechas arriba/abajo cambian de carril; Espacio pulsa (mantener para cargar); P/Esc pausa.
- **Riesgos:** Equilibrar la IA para que sea justa y legible; telegrafiar bien la carga de la CPU; que no se convierta en spam de Espacio (limitar con un medidor de energía).
- **Criterios:** Encaje 4 · Hueco 5 · Diferenciación 5 · Viabilidad 4 · Originalidad 4 (total 22/25).

#### `sonar` — SONAR (SHOOTER, amarillo) — Sugerida

- **Descripción:** Torreta a ciegas: solo ves lo que barre el radar.
- **Mecánica central:** Torreta fija en el centro. Un haz de radar gira continuamente y revela a los enemigos que se acercan; tras el barrido se desvanecen. Puedes lanzar un "ping" que revela todo un instante, con recarga larga.
- **Puntuación:** +50 por enemigo; ×2 si lo destruyes mientras está invisible (disparo de memoria); +200 por oleada limpia sin usar ping.
- **Vidas / fin:** 3 vidas; pierdes una cuando un enemigo toca la torreta. `level` = oleada.
- **Controles:** Izquierda/derecha giran el cañón, Espacio dispara, Arriba lanza el ping, P/Esc pausa.
- **Riesgos:** Que la invisibilidad frustre en vez de retar (ajustar fade y velocidad del barrido); legibilidad en móvil a 390 px.
- **Criterios:** Encaje 4 · Hueco 3 · Diferenciación 4 · Viabilidad 5 · Originalidad 5 (total 21/25).

#### `prisma` — PRISMA (PUZZLE, magenta) — Sugerida

- **Descripción:** Gira espejos para guiar el láser antes de que se dispare.
- **Mecánica central:** Rejilla 8×6 con espejos y un emisor que dispara cada pocos segundos (cuenta atrás visible). Mueves un cursor y giras espejos para que el rayo atraviese el mayor número de dianas; las dianas alcanzadas desaparecen y aparecen otras.
- **Puntuación:** +100 por diana, multiplicador por dianas en el mismo disparo (1, 2, 4…), +bonus si el rayo termina en el receptor final.
- **Vidas / fin:** 3 fusibles; un disparo que no toca ninguna diana funde uno. `level` sube cada 10 dianas y acorta la cuenta atrás.
- **Controles:** Flechas mueven el cursor, Espacio gira el espejo, P/Esc pausa.
- **Riesgos:** Parecido conceptual con CORTOCIRCUITO (enrutar un recorrido); calcular trayectorias del rayo sin bugs.
- **Criterios:** Encaje 4 · Hueco 3 · Diferenciación 3 · Viabilidad 4 · Originalidad 4 (total 18/25).

### 2026-12-08 — Tanda de 20 (4 agentes en paralelo, 5 por categoría)

Las notas (sobre 25) las puso cada agente por separado: comparan bien dentro de una categoría y solo de forma orientativa entre categorías. Orden: de mejor a peor.

#### ARCADE

| ID         | Color    | Nota | Mecánica                                                                               | Puntuación                                                | Fin                | Controles                           | Riesgo                                      |
| ---------- | -------- | ---- | -------------------------------------------------------------------------------------- | --------------------------------------------------------- | ------------------ | ----------------------------------- | ------------------------------------------- |
| `eco`      | magenta  | 23   | Cada 8 s aparece un eco que repite en bucle tu recorrido; recoges chispas sin tocarlos | +10 por chispa × ecos activos; +100 por ciclo sin disipar | 3 vidas            | Flechas, Espacio disipa             | Recorridos superpuestos poco legibles       |
| `pendulo`  | cian     | 22   | Te enganchas a anclas, te balanceas y sales volando                                    | +1 por metro; ×2 al saltarte un ancla; +50 por anillo     | 3 vidas            | Mantener Espacio, izquierda/derecha | Ajustar la física del balanceo              |
| `volteo`   | cian     | 21   | Corredor que invierte la gravedad; las gemas puntúan según la superficie               | +1 por metro; +25 por gema, con multiplicador             | 3 vidas            | Espacio o arriba                    | Género conocido; tramos siempre superables  |
| `linterna` | amarillo | 20   | Las sombras solo avanzan fuera de tu cono de luz                                       | +10 por segundo; +100 por pila; +150 por sombra           | 3 vidas y batería  | Flechas, Espacio fogonazo           | Se acerca a `sonar`; oscuridad poco legible |
| `voladizo` | magenta  | 19   | Apilar bloques con viento y vuelco por centro de masas                                 | +10 por piso × racha perfecta                             | Anchura 0 o vuelco | Espacio                             | Muy parecido a juegos de apilar de móvil    |

#### PUZZLE

| ID          | Color    | Nota | Mecánica                                                                  | Puntuación                         | Fin                          | Controles                        | Riesgo                                   |
| ----------- | -------- | ---- | ------------------------------------------------------------------------- | ---------------------------------- | ---------------------------- | -------------------------------- | ---------------------------------------- |
| `cerradura` | cian     | 22   | Girar 4 anillos concéntricos para alinear radios de un color, con cadenas | +100 por radio, ×2, ×4 por cadena  | 3 cerrojos; barra de presión | Flechas                          | Legibilidad a 390 px                     |
| `bascula`   | magenta  | 22   | Repartir pesas en dos platillos hasta la suma objetivo sin volcar         | +10 × objetivo; ×3 si vacías ambos | 3 vidas                      | Izquierda/derecha, abajo reserva | La cola debe dejar siempre jugada válida |
| `simetria`  | verde    | 20   | Pintar el reflejo de un patrón; el eje cambia con el nivel                | +20 por celda y bonus de tiempo    | 3 vidas                      | Flechas, Espacio                 | Monotonía                                |
| `tinta`     | cian     | 19   | Expandir tu mancha cambiando de color mientras avanza una plaga           | +5 por celda; +100 por plaga       | 3 vidas                      | 1-5 o flechas y Espacio          | Referente conocido en el género          |
| `cifra`     | amarillo | 18   | Encadenar dígitos adyacentes que sumen el objetivo                        | +10 × celdas²                      | Reloj de 90 s                | Flechas, Espacio, Retroceso      | Lento con teclado                        |

#### SHOOTER

| ID            | Color    | Nota | Mecánica                                                    | Puntuación                          | Fin               | Controles                  | Riesgo                              |
| ------------- | -------- | ---- | ----------------------------------------------------------- | ----------------------------------- | ----------------- | -------------------------- | ----------------------------------- |
| `rebote`      | cian     | 23   | Las balas solo hieren tras rebotar en una pared             | 50 × 2^rebotes                      | 3 vidas           | Flechas, Espacio           | Apuntar con teclado puede ser lento |
| `termica`     | amarillo | 22   | Cuanto más caliente el cañón, más paga; al 100 % se bloquea | 20 × calor (×1 a ×5)                | 3 vidas           | Izquierda/derecha, Espacio | Equilibrar el calor                 |
| `contragolpe` | verde    | 21   | Sin arma: absorbes balas con el escudo y las devuelves      | 40 por enemigo × balas que impactan | 3 vidas y energía | Flechas, mantener Espacio  | Quedarse sin munición               |
| `gemelos`     | cian     | 20   | Dos naves en espejo con un solo mando                       | +60; ×2 por sincronía               | 3 vidas           | Izquierda/derecha, Espacio | Demasiada carga de atención         |
| `retroceso`   | magenta  | 19   | Solo te mueves con el retroceso de tu disparo               | +50; +150 a alta velocidad          | 3 vidas           | Izquierda/derecha, Espacio | Se acerca a ASTEROIDES              |

#### VERSUS (contra la CPU)

| ID           | Color    | Nota | Mecánica                                                         | Puntuación                                    | Fin     | Controles               | Riesgo                                            |
| ------------ | -------- | ---- | ---------------------------------------------------------------- | --------------------------------------------- | ------- | ----------------------- | ------------------------------------------------- |
| `parada`     | magenta  | 23   | Esgrima con tres alturas, parada en ventana corta y contraataque | +100 por toque; +250 tras parada; racha       | 3 vidas | Flechas, Espacio, Shift | IA justa y legible                                |
| `territorio` | cian     | 22   | Cerrar áreas con tu rastro y robar casillas en rondas de 60 s    | +1 por casilla; +5 por robada; +300 por corte | 3 vidas | Flechas                 | Género con referentes conocidos; relleno de áreas |
| `esquiva`    | verde    | 21   | Lanzar y atrapar orbes en una pista partida                      | +150 impacto; +300 atrapada                   | 3 vidas | Flechas, Espacio, Shift | Legibilidad con varios orbes                      |
| `corona`     | amarillo | 21   | Sumo de discos en un anillo que se encoge                        | +200 por rival; +10 por segundo con corona    | 3 vidas | Flechas, Espacio        | Física de choques                                 |
| `balistica`  | magenta  | 19   | Artillería por turnos con viento y terreno destructible          | +300 directo; +100 cercano                    | 3 vidas | Flechas, Espacio        | Ritmo lento; género muy visto                     |
