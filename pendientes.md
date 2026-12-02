# Pendientes

## Construcción 3D: argumentación, tiempos y exposición (fase 9)

Hecha en local el 2026-11-26 (ver la fase 9 de `docs/plan-construccion-3d.md`). Encendida el
2026-12-02 (`BRICKS_VISIBLE = true` en `src/lib/bricks/visible.ts`); sale en producción con el
próximo despliegue.

Auditada de punta a punta el 2026-12-02 con base local, el interruptor encendido solo durante la
prueba y Chromium automatizado (celular de 390 px, proyector de 1920, 1280 y 1024 px): asignar con
tiempos, entrar, construir, reloj al recargar, tiempo agotado, entrega con argumentación, cambio y
retiro del reloj en plena actividad, resultados, registro, CSV, sala en equipo con 4 jugadores,
argumentación del equipo, reporte y exposición con 3 y con 24 obras. Se arreglaron:

- El borrador se perdía si la persona salía antes de 2,5 s desde la última pieza: ahora se guarda
  también al ocultar la pestaña, al salir y al volver la señal (el aviso lo prometía y no pasaba).
- El aviso de "tu administrador cambió el tiempo" quedaba tapado por el reloj en el celular: ahora
  es un aviso propio debajo.
- En equipo, recargar después del tiempo devolvía al PIN y se perdía la argumentación: el cierre
  sigue disponible 3 horas (salvo que llegue con otro PIN).
- Exposición: las tarjetas y el destacado toman la forma de las fotos (las del celular son
  verticales y quedaban con franjas); con la cuadrícula desplazada la obra destacada salía fuera
  de la pantalla; el foco no volvía a la tarjeta al terminar con Esc.
- El proyector contaba en "X de N escribieron" a los equipos sin piezas; el PIN sale con espacio.
- (2026-12-02, después) El "Promedio" de grupos y el puntaje de cada participante salen vacíos
  ("–" en pantalla y en el PDF, celda vacía en el CSV) cuando nadie tiene puntaje, en vez de 0; la
  exposición deja tarjetas de hasta 130 px con rótulo compacto (24 obras caben enteras desde
  1280 px); en el celular el constructor muestra solo el título del reto, en dos líneas si hace
  falta, sin la marca cortada.
- (2026-12-02) Migración aplicada en producción: ya están `activity_code_timing`,
  `brick_work_arguments`, `brick_team_arguments` y `brick_session_expo`.

Falta:

- Probar en celulares reales y en un proyector real (la auditoría no mide gestos táctiles reales,
  fluidez con GPU ni el sonido).
- Decidir si el admin de empresa también puede cambiar el tiempo para construir (hoy solo el
  superadmin, como el resto de las opciones del código; el tiempo de exposición sí lo ajusta
  cualquiera desde el proyector).

## Legibilidad del pixel art en el celular

Propuesto el 2026-10-05. Capas 1 y 2 hechas el 2026-10-06 (RF-918, AN-44), probadas en
Chromium con celular emulado. Falta: probarlas en celulares reales y decidir si la capa 3
hace falta; para eso, que Mike diga qué riesgos siguen costando con la lupa.

### El problema

El estilo pixel art no es el problema. Algunos riesgos dependen de detalles de 2 a 4 px
y en el celular se pierden: el participante falla porque no ve el objeto, no porque no
conozca el riesgo.

Causa técnica: la escena se dibuja a 400×250 px. En un celular de pie mide ~360 px de
ancho, o sea que se ve a 0,9x, más pequeña que su tamaño original. Por debajo de 1,5x
`SceneCanvas` suaviza la imagen (`imageRendering: auto`) y eso empasta lo fino.

Casos vistos:

- **Tienda:** el cuchillo en el lavaplatos (riesgo `cuchillo`) es una rayita negra de
  ~3 px sobre el agua. Ni en grande se lee como cuchillo.
- **Transporte:**
  - `celular`: un punto azul pegado a la cara de Ramiro.
  - `cinturon`: el riesgo es una ausencia, casi imposible de dibujar.
  - `llanta`: la llanta lisa se ve igual a las demás.
  - Se leen bien: `fatiga` (las Zzz) y `pasajero` (Toño encima de la carga).

### Propuesta, en 3 capas de menos a más invasiva

1. **(Hecho) Lupa en el celular (no cambia el arte).** Pellizcar o tocar dos veces hace zoom a
   2x o 3x, con los píxeles nítidos y la posibilidad de moverse con el dedo. El toque
   para marcar un riesgo sigue funcionando con zoom. Sirve para todas las escenas,
   incluidas las futuras.
2. **(Hecho) Viñeta de acercamiento en la pregunta (no cambia el arte).** Al tocar una zona, la
   ventana de las 3 opciones muestra arriba un recorte ampliado de lo tocado, para
   confirmar qué es antes de responder. También sirve en el repaso final.
   Quedó en la pregunta y en la ventana del resultado mientras se juega; el repaso de
   `/mision/completada` no tiene escena, así que ahí no aplica.
   Del toque doble se desistió: choca con el toque que marca riesgos. En su lugar están
   los botones de lupa en la esquina de la escena.
3. **Retoque puntual solo en lo que falle.** Exagerar el tamaño de los objetos clave,
   como hace Habbo, sin cambiar la paleta ni el estilo:
   - **Cuchillo:** asoman el mango y la punta de la hoja fuera de la espuma, con brillo
     metálico.
   - **Celular:** más grande, con la pantalla iluminada y pegado a la oreja.
   - **Cinturón:** la correa colgando suelta al lado del asiento.
   - **Llanta:** aplanada abajo y sin labrado, junto a la trasera con el labrado bien
     marcado.

   Cada retoque se muestra por separado, con el antes y el después a tamaño de celular
   (`node scripts/escena-png.mts <carpeta> 1 --escena=<escena>`), antes de seguir.

**Recomendación:** empezar por la 1 y la 2, que no tocan el diseño, y aplicar la 3 solo
donde la lupa no alcance.

## Usabilidad

Auditoría del 2026-10-06 sobre el flujo del participante, el portal admin y el módulo en vivo
(este último comparado con `docs/investigacion-ux-kahoot.md`). Las rutas con línea son de esa
fecha y pueden haberse movido.

### Hecho el 2026-10-06

1. **Retomar el avance.** La portada redirige a `/mision` si hay una participación válida. Se pide
   nombre y apellido, y quien vuelve con el mismo nombre y código retoma su participación (la
   comparación ignora mayúsculas, tildes en mayúscula y espacios de más). Riesgos aceptados:
   quien sepa el nombre completo de un compañero y el código entra a su participación, y los
   registros viejos con un solo nombre no se reconocen al volver. Falta probar el reingreso
   desde otro dispositivo de punta a punta.
2. **Salidas con confirmación.** `src/components/LeaveConfirm.tsx` (`<dialog>` nativo) en
   `/mision` y `/mision/completada`, y doble toque en el "Salir" del lobby en vivo (probado en
   navegador con el punto 3). La misión común ya no se da por completada con un 8.0 inventado: explica que ya
   no está disponible. Se borraron `completeMission` y `GAME_MODE`.

3. **Ciclo de vida de la partida en vivo.** Probado en navegador contra la base local:
   - Los celulares avisan al servidor cuando vence el reloj (`POST /api/live/tick`, entre 1 y 3 s
     después del proyector, cada uno con un retraso distinto): sin proyector, la pregunta pasó a
     revelado a los 12 s.
   - Volver a la pantalla del host: "Volver a la pantalla en vivo" en el historial del juego y en
     el reporte mientras la partida siga abierta (`liveMatchOpen`), y aviso `beforeunload`.
   - Salir en el lobby borra al jugador (`leaveMatch`) y libera su apodo.
   - Expulsar durante el juego: el contador "N jugadores" del footer abre un panel con la misma
     lista de doble toque del lobby (`KickList.tsx`).
   - "El anfitrión se desconectó" en los celulares si el host lleva 8 s fuera. Solo el host
     entra en la presencia de Ably (RNF-13 actualizado con la cuenta de mensajes).

4. **Compartir los códigos de actividad.** Cada código tiene "Compartir" en la página de la empresa
   (`CodeShare.tsx`): enlace `/?codigo=...`, QR, "Copiar mensaje" y "Enviar por WhatsApp". La
   portada recibe el código puesto y enfoca el nombre. Si el dispositivo ya tiene sesión con
   otro código, el enlace muestra la entrada en vez de llevar a la misión vieja. Probado en
   navegador.
   - Ojo: las participaciones duplicadas de antes del punto 1 siguen en la base (en la local,
     varias "Camila Ríos" en Prueba Movil). Producción puede tenerlas. Fusionarlas o
     limpiarlas es aparte y toca datos reales: decidir antes de hacerlo.

5. **Carga y avisos en el portal.** `loading.tsx` (esqueleto dentro del menú) y `error.tsx`
   (error de la sección con "Intentar de nuevo") en `src/app/admin/(portal)`. Aviso flotante
   (`Toaster.tsx` + `ActionForm.tsx`) al pausar o reanudar, cambiar la fecha, quitar o restaurar
   códigos, archivar o restaurar juegos y empresas y guardar los textos legales. "Archivar juego"
   ahora pide un segundo toque. Probado en navegador; el esqueleto, con el build de producción.

### Quedó abierto del punto 3

- Quien cierra el navegador sin tocar "Salir" sigue contando como activo: "respondieron todos"
  no se cumple y la pregunta cierra por tiempo. Detectarlo exigiría que los jugadores entren en
  la presencia de Ably, y eso multiplica los mensajes.
- Sin host, la partida avanza hasta el revelado y ahí se detiene: pasar al ranking y a la
  siguiente pregunta sigue siendo decisión del host.
- El primer toque en la pantalla del host activa el sonido y el footer se reacomoda (cambia
  "Activar sonido" por los controles de volumen). Si ese primer toque cae en un botón del
  footer, el botón se mueve entre el `mousedown` y el `mouseup` y el clic se pierde. Lo destapó
  la prueba automática. Arreglo: reservar el ancho de los controles o no reacomodar el footer.
- Probar todo en celulares reales, sobre todo el aviso del host con el bloqueo de pantalla.

### Hecho después de los cinco puntos (2026-10-06)

- **Portal en el celular.** Por debajo de 860 px el menú es un cajón con botón "Menú" (foco
  adentro al abrir, Escape lo cierra, tocar un enlace lo cierra). Sin desborde horizontal a
  390 px. El contenido del portal ahora va en `<main>`.
- **Ventanas del jugador de escenas.** `ModalWindow.tsx`: `aria-modal`, Tab atrapado y foco
  devuelto al cerrar (o a "Zonas"). El cursor de la escena es la mano, no la lupa. La ventana
  de la pregunta sigue sin oscurecer el fondo a propósito: se responde mirando la escena.

### Siguiente

Lo que queda está abajo, por área.

### Portal admin

- `ConfirmDeleteButton` vuelve solo al estado normal a los 3 s, sin "Cancelar" ni `aria-live`.
- Login sin "¿Olvidaste tu contraseña?" ni aviso de a quién pedirla. La contraseña generada no
  obliga a cambiarse en el primer ingreso.
- Onboarding del admin de empresa: el paso 1 dice "Antídoto le asigna" sin contacto ni botón
  para pedirlo. No hay "primeros pasos" (cambiar la contraseña, subir el logo).
- Sin búsqueda en empresas; participantes sin búsqueda ni paginación; la auditoría se corta en
  50 entradas sin "ver más".
- Sin breadcrumbs en los niveles profundos (empresa > actividad > reporte). Al menú le falta
  `aria-current="page"`, y al portal un `<main>` y el enlace "saltar al contenido".
- El "PDF" del reporte es `window.print()`: depende de elegir "Guardar como PDF".

### Participante

- La carga de la escena no muestra texto ni spinner ni `aria-busy`, y `/mision` no tiene
  `loading.tsx` ni `error.tsx` propios.
- Las animaciones del canvas (intro, `playIntro`, `playGoodPractice`) ignoran
  `prefers-reduced-motion`; el CSS sí lo respeta.
- El checkbox de la política es nativo y diminuto en la landing, y un código mal escrito solo da
  "Código no encontrado".
- `ChallengeGame.tsx` (`/jugar`) no muestra "Reconectando…".
- `src/app/error.tsx` enlaza a `/`; si el error viene de `/mision` y hay cookie, la portada
  redirige otra vez a `/mision`.

### Módulo en vivo (pulido)

- El celular muestra la medalla antes de que el proyector termine el suspenso del podio.
- El error del jugador no se borra al pasar de pantalla (`setError(null)` solo corre al
  responder).
- Sin Wake Lock: el celular puede bloquear la pantalla en el lobby o en el ranking.
- El aviso de conexión no cubre el estado `failed` ni "Hay demoras…".
- Apodos sin generador ni filtro de groserías; un duplicado se rechaza sin sugerir otro.
- Accesibilidad: el resultado personal no tiene `aria-live`, el celular no dice cuál era la
  correcta y falta el modo alto contraste.
- De la guía también quedan: modo sin tiempo y rotación de música del lobby.

## Seguridad: vulnerabilidad crítica en Next

Detectado el 2026-10-06 con `npm audit`. Resuelto en local el 2026-12-01 con autorización de Mike.
Falta desplegarlo.

- **Qué era:** ejecución remota de código en `next/og` ImageResponse
  ([GHSA-vcvr-r3jv-pc5j](https://github.com/advisories/GHSA-vcvr-r3jv-pc5j)). Para diciembre
  16.3.8 ya no bastaba: salieron otras críticas (RCE en la optimización de imágenes con SVG y en
  `use cache`, entre otras) que afectan hasta 16.4.4.
- **Arreglo:** `next` y `eslint-config-next` en 16.4.6 (versiones exactas) y `npm audit fix` para
  el resto (`cross-spawn`, `ws`, `zod`, `source-map-js`, `sharp`...), sin cambios mayores.
  `npm audit` da 0 vulnerabilidades. Tipos, 271 pruebas y build en verde; las imágenes OG y los
  íconos salen bien con `next start`.

## Bricks Serious Play (juego de ladrillos 3D)

Investigación en `docs/investigacion-construccion-3d.md`, plan en `docs/plan-construccion-3d.md`.
Fase 1 (banco de pruebas de render en `/admin/escena/ladrillos`) hecha en local el 2026-10-06.
Fase 2 (motor de construcción en `src/lib/bricks/`) hecha el mismo día. Fase 3 (constructor
jugable en `/admin/escena/construir`) hecha en local el mismo día; falta probarla con gente.
Fase 4 (inclinadas, redondas, ventanas, puerta y vidrio) hecha el mismo día. Sigue la fase 5,
que trae tablas nuevas: avisar antes de migrar producción.

### Para cerrar la fase 1

1. **Medir en celulares reales.** Solo se verificó en Chromium sin tarjeta gráfica, donde los FPS
   no valen. En cada teléfono: abrir la página, tocar "Orbitar (medir FPS)" unos 10 s y luego
   "Copiar reporte", con 1.500 ladrillos en nivel medio.
   - Equipos: un Android de gama media (Redmi Note o Galaxy A5x), un iPhone 11 o 12 y, si se
     consigue, un Galaxy A0x como piso.
   - Criterio de paso: 50 FPS o más orbitando, 40 draw calls o menos, primera imagen en menos
     de 3 s en 4G.
   - Falta decidir cómo abrirla desde el celular: red local con `next dev`
     (`http://<IP-del-PC>:3000/admin/escena/ladrillos`, cifras algo peores que en producción)
     o un preview en Vercel (cifras reales, pero es un despliegue: necesita autorización).
2. **Nivel alto con muchas piezas.** Ya se bajó a 771.000 triángulos con 1.500 ladrillos, pero
   con 3.000 da 1,67 millones (presupuesto: 1 millón). El exceso viene de la base gigante de la
   ciudad de prueba (82x82 studs); el diorama real es de 16x16 a 32x32. Medirlo de nuevo en la
   fase 3 y, si hace falta, simplificar los studs según la distancia.
3. **Actualizar `/admin/docs`** (RF/RNF/kanban) al cerrar la fase.

### Para cerrar la fase 3

1. **Probar los gestos táctiles en celulares reales.** En Chromium emulado solo se probaron
   toques, no arrastres con el dedo: arrastrar desde la bandeja, arrastrar el fantasma,
   mantener para levantar una pieza, pellizcar. También el clic y la vibración en Android, y el
   sonido en iOS con el interruptor de silencio.
2. **Prueba con 5 personas sin explicación** (plan, fase 3): anotar dónde se traban.
3. **Lupa para piezas diminutas:** decidir si hace falta después de esas pruebas.
4. **Actualizar `/admin/docs`** al cerrar las fases 1 a 3.

### Decisiones abiertas

- **Bisagras por pasos.** Propuesta: subensamblajes con su propia grilla unidos por una bisagra
  que gira por pasos fijos (15° o 22,5°), nunca libre. Falta que Mike diga si entra como fase
  propia del plan. Si entra, el modelo de datos de la fase 2 debe prepararse desde el inicio.
- **Nombre.** BRICKS SERIOUS PLAY elegido; "Serious Play" es parte de la marca registrada
  LEGO SERIOUS PLAY. Revisión con abogado antes del lanzamiento público (fase 8).
- **Retos de fábrica** del catálogo inicial y si alguno es para un cliente concreto.
- **Votación:** si el anfitrión puede saltarla en eventos cortos.

### Notas para retomar

- Sin React Three Fiber: el lint del React Compiler prohíbe mutar objetos de three desde hooks.
  El motor es three puro en `src/components/bricks/lab/engine.ts`.
- Capturas: `.claude-tmp/lab/shot.mjs` (guarda la sesión en `auth.json`). El login del admin
  permite 5 intentos por usuario cada 15 min y cada intento bloqueado reinicia la ventana.
- Build local sin tocar la base de producción: `set -a; . ./.env.local; set +a; npx next build`.

## `npm test` no corría todos los tests

Arreglado el 2026-10-06. El script pasaba `src/**/*.test.mts` sin comillas y la shell lo expandía
con un solo nivel: solo corrían los tests de `src/lib/`. Quedaban fuera
`src/components/experience/touch.test.mts` y los de `src/lib/bricks/`. Con comillas, Node expande
el patrón completo: de 176 pasó a 197 tests, todos en verde.
