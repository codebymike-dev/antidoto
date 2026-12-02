# Plan: juego de construcción con ladrillos 3D

Plan por fases del módulo de ladrillos 3D. La investigación que lo sustenta está en
`docs/investigacion-construccion-3d.md` (las referencias "§" apuntan a sus secciones).

Redactado el 2026-10-06. Nombre comercial pendiente (ver "Decisiones"); en el código el módulo
se llama `bricks` y la ruta pública `construir`.

## Decisiones del usuario (2026-10-06)

| Tema | Decisión |
|---|---|
| Tipo de juego | **Construcción libre y retos** |
| Participación | **Individual y por equipos** |
| Dispositivos | **Celular y computador** (el computador también hace de pantalla del anfitrión en equipos) |
| Dónde vive | **En la biblioteca** de experiencias |
| Stud | **Liso** |
| Piezas especiales | **Todas las propuestas**: inclinadas, ventanas y puertas, cilindros y redondas, translúcidas |
| Nombre | Propuesto "Lego Serious-Play". **Pendiente de confirmar** por riesgo de marca (§8) |

Restricciones que heredan del proyecto: todo en capa gratuita (Vercel Hobby, Turso, Ably free),
sin marca LEGO en el producto, sonidos sintetizados, una actividad es una sola tarjeta en los
listados, y si hay tablas nuevas se migra producción antes de desplegar.

## Cómo encaja en la biblioteca

Hoy la biblioteca solo conoce experiencias de "encontrar riesgos" (`ExperienceDef` con
`scene` y `risks`). El juego de ladrillos entra como un **segundo tipo de actividad** de la
misma biblioteca, sin forzarlo dentro de `ExperienceDef`:

- `src/lib/bricks/catalog.ts` define las actividades de construcción (`BuildDef`): retos,
  piezas y colores permitidos, tiempo, presupuesto, textos. Igual que los riesgos, los textos de
  fábrica viven en código y el superadmin los edita desde la biblioteca.
- La biblioteca lista ambos tipos con un filtro por tipo. Cada actividad es una tarjeta.
- **Individual**: se asigna con código de actividad y se juega por el flujo `/mision`, como la
  Ruta del café. La obra se guarda y queda en la galería.
- **Equipos**: se lanza en vivo desde el admin con PIN, pantalla del anfitrión en el computador
  y celulares, reutilizando los patrones del módulo en vivo (`src/lib/live-engine.ts`,
  `src/app/api/live`, `useLiveChannel.ts`), con canales Ably por equipo (§7.8).

## Fases

Cada fase termina con algo que se puede ver y probar. Al cerrar cada una se actualizan los
documentos de ingeniería en `/admin/docs`.

### Fase 1: banco de pruebas de render

Objetivo: validar el look y el rendimiento antes de invertir en lo demás (§9.2, fase A).

- Dependencias: `three`, `postprocessing`, `n8ao`. **Sin React Three Fiber** (cambio frente a la
  investigación, 2026-10-06): las reglas del React Compiler que usa el lint del proyecto prohíben
  mutar objetos de three desde hooks, que es justo como trabaja R3F. El motor es una clase de
  three puro (`src/components/bricks/lab/engine.ts`) y React solo pinta la interfaz, que es además
  el patrón que pedía la investigación (§7.1: el modelo vive fuera de React).
- Ruta oculta para super (`/admin/escena/ladrillos`) con modelos pregenerados de 500, 1.500 y
  3.000 ladrillos.
- Geometría procedural biselada, stud liso instanciado con descarte de los tapados,
  `BatchedMesh`, `RoomEnvironment`, una sombra, N8AO en reposo, tone mapping Neutral, render por
  demanda y overlay de FPS, draw calls y triángulos.
- Material de plástico con los valores de §4.4 y la paleta de 23 colores de §4.3.
- **Criterio de paso**: 1.500 ladrillos a 50 FPS o más orbitando en un Android de gama media y
  un iPhone 11 o 12, 40 draw calls o menos, chunk 3D de 350 KB gz o menos, primera imagen en
  menos de 3 s en 4G. Medición también en un Galaxy A0x como piso.
- Sin tablas nuevas.

**Estado (2026-10-06)**: hecho en local y verificado en Chromium con GPU por software, donde
los FPS no significan nada. Cifras de un cuadro normal (sin el de las sombras):

| Nivel | Ladrillos | Draw calls | Triángulos | Presupuesto (§7.6) |
|---|---|---|---|---|
| Bajo | 1.500 | 8 | 310.238 | 150k con 500 ladrillos |
| Medio | 500 | 20 | 117.878 | 400k con 1.500 |
| Medio | 1.500 | 22 | 356.270 | 400k con 1.500 |
| Medio | 3.000 | 20 | 795.338 | (3.000 es el objetivo de alto) |
| Alto | 1.500 | 21 | 968.821 | 1M con 3.000: hay que bajarlo |
| Ultra | 1.500 | 23 | 2.109.529 | 3M con 10.000; la refracción del cristal dibuja la escena dos veces |

Chunk 3D: 296 KB gzip (meta 350 KB), solo lo baja esa ruta. Los studs de la base son la mayoría
de los triángulos; en el juego real la base es de 16x16 a 32x32 y pesarán menos. El mapa de
sombras se calcula una vez por modelo (luz y modelo quietos durante la órbita), así que las
sombras no cuestan nada al girar. **Falta para cerrar la fase**: medir FPS y primera imagen en un
Android de gama media, un iPhone 11 o 12 y un Galaxy A0x reales.

### Fase 2: motor de construcción

Lógica pura en `src/lib/bricks/`, sin React ni three, con tests `*.test.mts`.

- Tipos, catálogo de piezas y paleta.
- **Piezas con máscara por celda**: cada pieza declara qué celdas de su huella tienen stud arriba
  y qué celdas reciben encaje abajo. Así las inclinadas (stud solo en la fila alta), las tejas
  (sin studs) y las redondas encajan con la misma regla de grilla, sin un sistema general de
  conectores (§7.3).
- Ocupación por voxel, rayo DDA, `proposePlacement`, apoyo, grafo de conectividad con detección
  de grupos flotantes, operaciones con deshacer y rehacer, codec binario.

**Estado (2026-10-06)**: hecho, con 13 tests en `src/lib/bricks/engine.test.mts`.

- `parts.ts`: 38 piezas (ladrillos, placas, tejas, 4 inclinadas, redondas, cilindro, ventanas y
  puerta) con máscara de studs arriba y abajo por celda. El `id` es lo que se serializa.
- `world.ts`: `BrickWorld` con ocupación por celda, choques, apoyo (base, encima o colgando
  debajo), encajes y piezas sueltas tras quitar algo. Rotación en cuartos de vuelta que gira la
  pieza dentro de su caja con la esquina mínima fija.
- `ray.ts`: rayo DDA por la grilla con la base como plano.
- `place.ts`: propuesta para el fantasma (arriba, de lado, por debajo, con ancla bajo el dedo y
  subida de hasta dos ladrillos si choca), siempre con motivo si no cabe.
- `ops.ts`: operaciones con deshacer y rehacer; un lote (mover) es todo o nada; en equipo, un
  deshacer que ya no aplica se descarta.
- `codec.ts`: formato binario versión 1, 6 bytes de cabecera más 9 por pieza.

La geometría de cada pieza especial llega en la fase 4; el motor ya las entiende. Al hacer la
vista (fase 3) hay que fijar con un test que la rotación del dibujo coincide con `localCell`.

### Fase 3: constructor individual jugable

El corazón del producto. Se prueba con 5 personas sin explicación antes de seguir.

- Controles de celular y escritorio de §3.4 y §3.5, cámara con límites y "Centrar", fantasma
  con sombra e histéresis, offset sobre el dedo y lupa condicional.
- Bandeja inferior en celular (bottom sheet) y lateral en escritorio; fila esencial de colores.
- Encaje con clic sintetizado, microrrebote y vibración en Android (§5).
- Primer minuto guiado, pistas por inactividad, deshacer sin confirmaciones (§3.7).
- Accesibilidad: teclado, `aria-live`, reduced motion, válido e inválido por forma (§3.8).
- Botón de silencio y modo foto básico.

**Estado (2026-10-06)**: hecho en local en `/admin/escena/construir` (vista previa para
admins, nada se guarda). Verificado en Chromium sin tarjeta gráfica, en celular emulado
(390x844) y escritorio (1280x800). Falta la prueba con 5 personas y en celulares reales.

- `src/components/bricks/stage.ts`: escenario común (render, luz, cámara, postproceso, dibujo
  por demanda, foto). El banco de pruebas también lo usa ahora.
- `builder/engine.ts`: controlador fuera de React, leído con `useSyncExternalStore`. Se crea
  antes del lienzo y se monta y desmonta (modo estricto, cambio de nivel).
- `builder/view.ts`: cuerpos en BatchedMesh incremental, studs recalculados por cambio,
  fantasma (color real y contorno sólido si cabe; gris, discontinuo y motivo si no), sombra bajo
  el fantasma, contorno doble de selección, caída con rebote de 140 ms (sin ella con reduced
  motion), piezas sueltas aclaradas.
- Gestos: dedo sobre el fantasma mueve la pieza; en el vacío gira la cámara; toque lejos del
  fantasma lo mueve ahí; toque sobre el fantasma o "Colocar" coloca; mantener 450 ms levanta
  una pieza; arrastrar desde la bandeja con el fantasma 56 px sobre el dedo. Ratón: el fantasma
  sigue al cursor y el clic coloca. Teclado completo (R, flechas, Enter, Ctrl+Z, Supr, Ctrl+D,
  Esc, F, ?).
- `sound.ts`: clic de plástico sintetizado (ruido con pasabanda más golpe grave, ±7 % de tono,
  más agudo arriba), sonidos de coger, girar, no cabe, quitar y deshacer; vibración de 10 ms en
  Android; silencio recordado.
- Interfaz: bandeja con miniaturas 3D en el color activo (ladrillos, placas, tejas), 12 colores
  esenciales y panel por familias, barra de acciones que cambia con la selección (girar,
  pintar, mover, duplicar, eliminar), aviso con "Deshacer", guía de 3 pasos, pista a los 20 s de
  inactividad, ayuda de controles, foto PNG, `aria-live` en cada acción.
- Peso: unos 318 KB gzip con el motor 3D.

No se hizo todavía: la lupa para piezas diminutas (decidir tras probar en celular real) y la
prueba con 5 personas.

### Fase 4: catálogo completo de piezas

- Básicas: ladrillos 1x1 a 2x8, placas 1x1 a 8x8, tejas lisas.
- Inclinadas: 45° de 2x1, 2x2 y 2x4, invertidas y esquinas.
- Redondas: ladrillo y placa redonda 1x1 y 2x2, cilindro 2x2 alto.
- Ventanas y puertas: marcos con vidrio translúcido.
- Translúcidas: Cristal y Cristal Celeste en las formas que lo admitan; en celular, opacidad con
  mapa de entorno en lugar de refracción real.
- Miniaturas 3D en la bandeja generadas con el mismo motor.
- Se vuelve a medir el banco de pruebas con el catálogo completo.

**Estado (2026-10-06)**: hecho en local y verificado en Chromium (escritorio y celular emulado).

- `src/components/bricks/part-geometry.ts`: inclinadas como perfil extruido con canto biselado
  (fila alta plana con studs, rampa hasta un labio de una placa), redondas y cilindro torneados
  con bordes redondeados, ventanas y puerta como marco con vidrio aparte (la puerta con hoja,
  travesaño y manija). Todo indexado, como exige el BatchedMesh.
- `src/lib/bricks/rotation.ts`: el giro del dibujo, con un test que lo compara contra
  `localCell` en las 38 piezas y las 4 rotaciones.
- El vidrio va siempre en Cristal Celeste en la capa translúcida, sea cual sea el color del
  marco. En celular es opacidad más reflejo; en ultra, refracción real.
- La bandeja suma Inclinadas, Redondas y Ventanas, con miniaturas de la geometría real.
- Mejora del motor encontrada al probar: al tocar el costado de una pieza donde no hay apoyo,
  la pieza nueva cae hasta el primer lugar donde encaja, en vez de quedar "sin apoyo".

Queda para después: el rayo choca con la caja completa de cada celda, así que tocar el aire
sobre la rampa de una inclinada cuenta como tocar la inclinada.

### Fase 5: biblioteca y modo individual

- `BuildDef` y catálogo de actividades de construcción. Tipos de reto: libre, tema con tiempo,
  presupuesto de piezas, replicar un modelo y metáfora (pregunta, título y frase, §6.2).
- Biblioteca con los dos tipos de actividad y edición de textos por el superadmin.
- Asignación por código de actividad y juego por `/mision`, con la ficha del participante que
  ya existe.
- Guardar la obra en Turso, imagen final y galería personal (§7.7).
- **Tablas nuevas**: obras y textos editables de los retos. Requiere migrar producción antes de
  desplegar.

**Estado (2026-10-09)**: hecho en local y verificado en Chromium (celular emulado y escritorio),
con el flujo completo contra la base local: asignar, entrar con el código, ficha, construir,
recargar, entregar, cierre y galería en los resultados.

- Retos de fábrica en `src/lib/bricks/challenges.ts` (un `BuildDef` por reto): Construcción libre,
  La Torre (15 piezas, 90 s), Un lugar seguro (tema, 6 min, título y frase), Replica la casa (modelo
  de 9 piezas) y Un buen día en el equipo (metáfora, 30 piezas, título y frase). Cada reto es una
  misión `bld-<clave>`, igual que las escenas son `exp-<clave>`.
- Tablas `mission_builds`, `build_texts` y `brick_works`. El reloj lo lleva el servidor
  (`started_ms`) y la obra se guarda sola 2,5 s después de cada cambio.
- Constructor: `ChallengeLayer.tsx` suma consigna con ficha, reloj, presupuesto, modelo, guardado y
  entrega; el motor suma `setLimit`, `exportBuild`, `deliveryPhoto` y `modelPhoto`.
- Coincidencia de Replicar (`matchScore`): celdas y colores sobre la unión, probando los cuatro
  giros y sin importar dónde se construyó. Es el único reto con puntaje.
- La foto se sirve en `/obra/[id]` solo a su autor o a un admin con alcance sobre la empresa.

Quedó fuera: la columna "Promedio" de los listados muestra 0 en los retos sin puntaje (igual que
en cualquier código sin puntajes); pide mostrarla vacía en vez de 0.

### Fase 6: modo equipos en vivo

- Sesión en vivo desde el admin: PIN, pantalla del anfitrión en el computador, celulares.
- Equipos de 3 a 5 con canal Ably propio, operaciones con autoridad del servidor, lotes cada
  150 a 250 ms, sin cursores remotos (§7.8).
- Modos: La Torre, Obra en Equipo (parcelas), Relevo, Teléfono Roto (§6.2).
- Pantalla del anfitrión: consigna, temporizador, bases creciendo en vivo, recorrido de cámara.
- Medición real de mensajes Ably por sesión, sumada al consumo del módulo en vivo.
- Tablas nuevas para sesiones, equipos y operaciones: migrar producción antes de desplegar.

**Estado (2026-10-12)**: hecha en local y verificada en Chromium con un proyector y hasta 4
celulares contra la base local. Los cuatro modos son opciones que el anfitrión elige al abrir la
sala (cada uno es una tarjeta de la biblioteca); jugar solo con código, de la fase 5, sigue igual.

- Relevo: turnos de 45 s por puesto (`relayTurn`), sorpresa a mitad del tiempo pactado
  (`twistDue`); quien no tiene el turno queda en "solo mirar" (`setReadOnly` del motor).
- Teléfono Roto: parejas, dos rondas con cambio de rol a mitad del tiempo (`phoneRound`), cada
  ronda en su mitad de la base (`phoneArea`), seis modelos secretos (`phoneModel`) y comparación
  por ronda (`phoneScores`). Quien describe ve el modelo por los cuatro lados.

- Reglas puras en `src/lib/bricks/team.ts` (modos, reparto, parcelas, validación de lo que llega
  por la red, altura de la torre) y orden de lotes en `src/lib/bricks/sync.ts`, con pruebas.
- Servidor en `src/lib/brick-session.ts` y `/api/bricks/*`: la obra de cada equipo es una foto
  JSON con `seq` y concurrencia optimista. No hay tabla de operaciones: al reconectar se pide la
  foto completa, que pesa poco. Lo que puso cada persona se cuenta en `brick_players.placed`.
- Canales de Ably: uno de la sala (estado y reloj), uno por equipo (piezas y gente) y uno del
  proyector (avisos de gente nueva). El proyector escucha todo con un permiso con comodín.
- Celular: `TeamSync` (lotes cada 200 ms, eco propio por marca pública del jugador, foto
  completa ante cualquier desfase) y `TeamLayer` (lobby, reloj, franja, altura, cierre).
- Proyector: `HostScreen` y `CityView` (todas las obras en una escena, calidad media porque gira
  todo el tiempo), ranking de alturas, +1 min, terminar y recorrido de cámara con créditos.
- Medición: `brick_sessions.ably_messages`. Una sala de prueba de 3 personas gastó 32 mensajes.

### Fase 7: galería, votación y reportes

- Galería de Cierre: mural, votación por categorías con obra anónima hasta votar, podio por
  categoría sin últimos, opción de no mostrar la propia (§6.3).
- Imagen de cada obra para el participante y mural descargable como entregable para la empresa.
- Reporte en el admin.

**Estado (2026-10-12)**: hecha en local. Al terminar, el proyector toma la foto de cada obra
(`CityView.photo`) y la guarda (`brick_team_photos`). El anfitrión puede abrir una votación
opcional (`brick_galleries`, `brick_votes`) en cuatro categorías (`src/lib/bricks/gallery.ts`):
obras numeradas y sin nombre, en un orden barajado por sesión, sin votar por la propia; al
revelar solo se muestran los ganadores. Cualquier persona del equipo puede retirar la obra antes
de abrir la galería (`brick_team_hidden`); en los retos individuales hay una casilla al entregar
(`brick_work_hidden`). Mural PNG dibujado en el navegador (`mural.ts`) desde el proyector, el
reporte y los resultados de la actividad; reporte imprimible en `/admin/reporte/equipos/[id]`.
Con esto se resuelve la decisión abierta 3: la votación ya es opcional.
**Tablas nuevas**: migrar producción antes de desplegar.

### Fase 8: pulido

- Niveles de calidad automáticos, modo foto Ultra, recorrido de la guía de §5 completo.
- Revisión legal de nombre y arte antes del lanzamiento público.

### Fase 9: argumentación, tiempos por reto y exposición

Pedido del usuario el 2026-11-26: al terminar su figura, cada participante la argumenta en un par
de párrafos; el admin pone el tiempo de cada reto; al final queda el registro de las obras por
empresa y por actividad; y cada persona expone su obra con la suya destacada en el proyector el
tiempo que el admin define. Aplica a los retos individuales y a la construcción en equipo.

**Estado (2026-11-26)**: hecha en local, detrás de `BRICKS_VISIBLE` como todo el constructor.

- **Argumentación**: los retos creativos (`argument: true` en `challenges.ts`: libre, lugar seguro
  y metáfora) piden al entregar título y argumentación de 200 a 2.000 caracteres, con sus
  párrafos (`validateArgument` en `src/lib/bricks/expo.ts`). Reemplaza a la frase; La Torre y
  Replica no la piden (son de destreza). Tabla `brick_work_arguments`. En equipo, cualquiera del
  equipo la escribe desde el celular al terminar y los demás la corrigen (`brick_team_arguments`,
  acción `argue` de `/api/bricks/gallery`); el proyector cuenta cuántos equipos escribieron.
- **Tiempos por código**: al asignar un reto el admin pone el tiempo para construir (minutos o
  "Sin reloj") y el de exposición por obra; los cambia después en "Opciones del código"
  (`setCodeTiming`). Tabla `activity_code_timing`; sin fila valen el reloj del reto y 60 s. El
  constructor pregunta cada 15 s (`buildClock`) y recalcula el plazo desde que la persona empezó,
  con aviso en pantalla. En equipo sigue el tiempo de la sala al lanzarla, con el "+1 min".
- **Exposición** (`ExpoStage.tsx`): `/admin/exponer/[misión]/[empresa]` y
  `/admin/equipos/[id]/exponer`, a pantalla completa. Cuadrícula que se ajusta para que todas las
  obras quepan en el viewport (`fitGrid`; si no caben a 180 px, se desplaza). Al tocar una, la
  obra vuela desde su tarjeta al centro (FLIP con transform), las demás se atenúan y al lado van
  autor, título y argumentación con el reloj. Pausar, +15 s, Terminar, Siguiente; Esc, espacio y
  flecha. Al acabarse el tiempo dice "¡Tiempo!" y vuelve sola a la cuadrícula, con la obra marcada
  como "Expuso". El tiempo por obra se ajusta arriba y se guarda (`activity_code_timing` o
  `brick_session_expo`). Las obras privadas no salen.
- **Registro**: `/admin/obras` (menú "Obras"), por empresa y actividad, con foto, argumentación,
  autor y fecha, filtros y CSV (`src/lib/works-registry.ts`). Las sesiones en equipo entran si
  tienen empresa: el superadmin ahora la elige al abrir la sala. La argumentación sale también en
  los resultados de la actividad, el cierre del participante y el reporte de equipos.

**Tablas nuevas**: `activity_code_timing`, `brick_work_arguments`, `brick_team_arguments` y
`brick_session_expo`. Migrar producción antes de desplegar.

## Decisiones tomadas después del plan

- **Bisagras por pasos** (2026-10-09): quedan para después, fuera de las fases actuales. Existen
  en el juego real (bisagras de clic), pero rompen la regla de que todo cae en la cuadrícula y no
  frenan nada de lo demás.

## Decisiones que quedan abiertas

1. **Nombre comercial** (bloquea solo la fase 8, no el desarrollo).
2. **Retos de fábrica**: la fase 5 dejó una propuesta de cinco (uno por tipo, ver arriba). Falta
   el visto bueno del usuario y decidir si alguno es para un cliente concreto como la Ruta del
   café.
3. ~~**Votación**: si el anfitrión puede saltarla en eventos cortos.~~ Resuelta en la fase 7: es
   opcional, el anfitrión decide al final si la abre.
