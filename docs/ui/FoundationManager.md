# US-### — Gestión de la fundamentación teórica (panel del administrador)

**Componente:** `src/features/admin-foundations/components/FoundationManager.tsx`
**Navegación:** `Administrador › Fundamentación teórica` (`/admin/foundations`)
**Lectura:** `src/components/common/ToolFoundation.tsx` · **Registro de herramientas:** `src/lib/foundations/tools.ts`
**Contrato y reglas compartidas:** `src/lib/foundations/contract.ts` · `validation.ts` · `draft.ts`
**Cliente de datos:** `src/services/foundations.ts` · **API:** `src/api/foundations.ts` · `src/api/foundationLinks.ts`
**Persistencia:** `src/db/domains/foundations/` · **Contenido inicial:** `src/db/seeds/tool-foundations/document.json`

---

## Historia de usuario

- **Como** administrador de la plataforma, y como estudiante que usa una herramienta y quiere saber de dónde sale una regla,
- **Quiero** que el administrador gestione la fundamentación teórica de cada herramienta desde un panel propio —temas bilingües reutilizables entre herramientas, referencias a la sección exacta del RFC, borrador, vista previa y publicación por versiones—,
- **Para** que corregir o ampliar una explicación, o arreglar un enlace a un RFC, no requiera un cambio de código ni un despliegue, y que el estudiante siga resolviendo solo la duda "¿dónde dice eso el estándar?".

**Prioridad:** Should
**Estado:** En progreso

---

## Valor

**Para el estudiante:** la fundamentación que lee debajo de cada herramienta se mantiene al día: un RFC reemplazado (RFC 793 por RFC 9293), un ancla que dejó de existir o una explicación confusa se corrigen el mismo día. La duda mecánica "¿en qué parte del estándar está esta regla?" la sigue resolviendo un enlace que funciona y lleva a la sección exacta, sin preguntar al profesor.

**Para el docente:** cuando detecta que un tema genera siempre la misma pregunta en asesoría, pide al administrador que lo aclare y el cambio llega a todo el curso sin esperar una versión nueva de la aplicación. Deja de repetir la misma aclaración a cada estudiante y reserva la asesoría para las dudas conceptuales.

**Para el administrador:** la fundamentación es contenido, no código. Un tema compartido (el diagrama de cabeceras de las tres herramientas de protocolo) se corrige una sola vez, y el historial permite deshacer una publicación equivocada.

---

## Criterios de aceptación

### Construir la fundamentación (administrador)

**CA-1 — Lista de herramientas**
GIVEN un administrador abre `Administrador › Fundamentación teórica`
WHEN la pantalla carga
THEN ve todas las herramientas de la aplicación, cada una con su número de temas publicados; las que no tienen ninguno aparecen marcadas `Sin fundamentación`; y THEN un indicador general avisa si hay `Cambios sin publicar`. *(Inventado: la lista de herramientas la fija la aplicación; el panel no crea herramientas.)*

**CA-2 — Crear un tema en la biblioteca**
GIVEN la biblioteca de temas
WHEN el administrador crea un tema con título y cuerpo en español y en inglés (el cuerpo en Markdown)
THEN el tema queda en el borrador, sin asignar, y la biblioteca muestra junto a cada tema las herramientas que lo usan.

**CA-3 — Ambos idiomas para publicar**
GIVEN un tema que alguna herramienta muestra y al que le falta el título o el cuerpo en uno de los dos idiomas
WHEN el administrador guarda
THEN el borrador se guarda igualmente; y WHEN intenta publicar, THEN la publicación se bloquea y se señala cada tema y el idioma que le falta. Un tema que ninguna herramienta muestra no se revisa: nadie lo lee todavía.

**CA-4 — Sin signo de sección**
GIVEN un título, un cuerpo o una referencia que contiene el signo de sección
WHEN el administrador guarda
THEN se rechaza con un mensaje que pide escribir `sección 3.1` (es) o `section 3.1` (en); y THEN el servidor lo rechaza también aunque el cliente no lo haya detectado.

**CA-5 — Referencias estructuradas**
GIVEN un tema
WHEN el administrador añade una referencia
THEN elige entre **RFC** (número, título, sección **o** apéndice —nunca ambos— y página opcional) u **otro documento** (título y URL `https`); y THEN ve en vivo la etiqueta (`RFC 791, sección 3.1`) y el enlace que se construirá; y THEN un tema sin ninguna referencia no se puede publicar.

**CA-6 — Asignar y ordenar temas por herramienta**
GIVEN una herramienta seleccionada
WHEN el administrador le asigna temas de la biblioteca y los sube o baja con flechas
THEN la herramienta muestra esos temas en ese orden; y THEN un mismo tema puede estar en varias herramientas, cada una con su propio orden, pero no dos veces en la misma.

**CA-7 — Borrar un tema asignado**
GIVEN un tema asignado a una o más herramientas
WHEN el administrador lo borra
THEN se pide confirmación nombrando el tema y las herramientas que lo pierden; y WHEN confirma, THEN desaparece de la biblioteca y de esas herramientas en el borrador, mientras lo publicado no cambia hasta la siguiente publicación.

**CA-8 — El borrador no lo ve el estudiante**
GIVEN el administrador editó temas, referencias o asignaciones sin publicar
WHEN un estudiante abre cualquier herramienta
THEN ve la última versión publicada; y GIVEN el administrador recarga la página o vuelve otro día, THEN su borrador sigue ahí, porque se guarda en el servidor.

**CA-9 — Vista previa**
GIVEN una herramienta con cambios en el borrador
WHEN el administrador abre la vista previa
THEN ve la sección `Fundamentación teórica` de esa herramienta exactamente como la verá el estudiante, y puede alternar entre español e inglés.

**CA-10 — Descartar el borrador**
GIVEN hay cambios sin publicar
WHEN el administrador pulsa `Descartar borrador`
THEN se pide confirmación indicando cuántos cambios se pierden; y WHEN confirma, THEN el borrador vuelve a ser igual a la última versión publicada.

**CA-11 — Publicar una versión**
GIVEN un borrador que cumple CA-3, CA-4 y CA-5
WHEN el administrador pulsa `Publicar`
THEN todos los cambios pendientes se congelan como una versión numerada, con fecha y el administrador que la publicó; y THEN los estudiantes la ven en la siguiente carga de la herramienta.

**CA-12 — Comprobación de enlaces al publicar**
GIVEN el borrador va a publicarse
WHEN el servidor comprueba las referencias
THEN un RFC inexistente o una sección, apéndice o página sin ancla en rfc-editor.org **bloquea** la publicación y señala la referencia exacta; y GIVEN rfc-editor.org no responde, THEN se muestra un aviso y el administrador puede publicar igualmente. *(Inventado: para otros documentos solo se comprueba que la URL responda, con el mismo trato de aviso.)*

**CA-13 — Historial**
GIVEN se han publicado varias versiones
WHEN el administrador abre el historial
THEN ve cada versión con su número, fecha y quién la publicó, y puede abrir la vista previa de cualquiera.

**CA-14 — Revertir a una versión anterior**
GIVEN una versión anterior en el historial
WHEN el administrador la revierte y confirma
THEN se publica una versión **nueva** con el contenido de aquella, sin borrar el historial; y GIVEN había cambios sin publicar, THEN la confirmación avisa que el borrador se reemplaza. *(Inventado: revertir crea una versión en lugar de reescribir el historial.)*

### Leer la fundamentación (cualquiera)

**CA-15 — La herramienta muestra lo publicado**
GIVEN una herramienta con temas publicados
WHEN un estudiante la abre
THEN debajo aparece la sección `Fundamentación teórica` con una tarjeta por tema y sus enlaces a la sección exacta, en el idioma de la aplicación; y THEN el botón `Fundamentación` de la barra de acciones (arriba a la derecha) lleva a ella, como hoy.

**CA-16 — Herramienta sin temas**
GIVEN una herramienta sin ningún tema publicado
WHEN un estudiante la abre
THEN la sección `Fundamentación teórica` aparece con el aviso de que la fundamentación de esa herramienta está en preparación, y el botón `Fundamentación` lleva a ese aviso.

**CA-17 — Cambiar de idioma**
GIVEN un estudiante leyendo la fundamentación
WHEN cambia el idioma de la aplicación
THEN títulos y cuerpos cambian al otro idioma sin recargar la página.

**CA-18 — Lectura pública**
GIVEN un visitante sin sesión
WHEN abre una herramienta
THEN ve su fundamentación publicada. *(Inventado: igual que el menú de Teoría, el contenido educativo no exige iniciar sesión.)*

**CA-19 — Fallo del servidor no rompe la herramienta**
GIVEN el servidor no responde la fundamentación
WHEN el estudiante abre una herramienta
THEN la herramienta funciona con normalidad y la sección muestra un mensaje de error con opción de reintentar. *(Inventado.)*

### Transversales

**CA-20 — Solo un administrador edita**
GIVEN un usuario que no es administrador
WHEN llama a cualquier ruta de edición de la fundamentación
THEN recibe 401 sin sesión y 403 con sesión sin el rol; y THEN escribir a mano la ruta del panel muestra el aviso de que hace falta ser administrador.

**CA-21 — Migración del contenido actual**
GIVEN una base de datos sin ninguna versión publicada (una instalación nueva o la primera tras esta migración)
WHEN el servidor responde la primera petición de fundamentación
THEN todo el contenido que antes estaba en el código (temas, textos en ambos idiomas, referencias, asignaciones y orden, con los temas compartidos como un solo tema) queda publicado como la versión 1, firmada como contenido inicial de TCP-TRIP, sin ejecutar ningún script; y THEN volver a arrancar no duplica nada; y THEN desde ese momento la base de datos es la única fuente.

**CA-22 — Dos administradores a la vez**
GIVEN dos administradores editan el borrador al mismo tiempo
WHEN el segundo guarda sobre una versión del borrador que ya cambió
THEN el guardado se rechaza con un aviso de conflicto y el panel recarga el borrador actual, en lugar de sobrescribir el trabajo del otro. *(Inventado.)*

---

## Fuera de alcance

- **Propuestas de profesores:** solo el administrador edita; un profesor que detecta un error se lo comunica fuera de la aplicación.
- **Crear herramientas desde el panel:** una herramienta sigue naciendo en el código; el panel solo gestiona su fundamentación.
- **Más idiomas** que español e inglés, y traducción automática.
- **Arrastrar y soltar** para ordenar: flechas, como en el menú de Teoría.
- **Mensajes de error que citan el RFC** de cada herramienta: siguen en el código, porque dependen de la lógica de validación.
- **Fundamentación para algo que no sea una herramienta** (presentaciones, ejercicios).

---

## Estado de la implementación

Implementado: CA-1 a CA-22.

- Cubierto por pruebas: reglas de guardado y publicación (`src/lib/foundations/validation.test.ts`), ediciones del borrador (`draft.test.ts`), borrador con revisión, publicación, historial y revertir (`src/db/domains/foundations/foundations.repository.test.ts`), comprobación de enlaces con un `fetch` simulado (`src/api/foundationLinks.test.ts`), formulario de referencias (`src/features/admin-foundations/lib/referenceForm.test.ts`) y contenido inicial publicable (`src/db/seeds/tool-foundations/seed.test.ts`).
- Comprobado contra rfc-editor.org: todas las referencias RFC del contenido inicial existen. La página de FIPS 180-4 en csrc.nist.gov respondió 503, así que el primer `Publicar` mostrará el aviso de CA-12 hasta que vuelva a responder.
- Pendiente: recorrido manual del panel con una cuenta de administrador.

---

## Notas de estado

- **Hecho** indica que la funcionalidad está implementada en la rama `main` según exploración del código.
- **Parcialmente implementado** indica que existe infraestructura o lógica parcial pero la funcionalidad completa no está operativa.
