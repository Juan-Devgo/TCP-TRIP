# US-### — Mis Protocolos

**Componente:** `src/features/protocol-builder/components/MyProtocols.tsx`
**Lógica del listado:** `src/features/protocol-builder/lib/protocolList.ts`
**Ruta:** `/generic-protocol/mine` · protocolo abierto: `/generic-protocol/mine/<id>`
**Referencia de diseño:** `src/features/presentation-editor/components/MyPresentations.tsx` (`Mis Presentaciones`)
**Depende de:** el Constructor de Protocolos (se embebe como editor), el Codificador y el Decodificador de cabeceras (destino de los atajos).

---

## Historia de usuario

- **Como** estudiante de redes que ya guardó uno o varios protocolos —diseñados por mí o copiados de un enlace que compartió el docente o un compañero—,
- **Quiero** verlos todos en una biblioteca de tarjetas que resuma cada uno, reabrirlos en el constructor y, desde la misma tarjeta, compartirlos, duplicarlos, borrarlos o llevarlos al codificador o al decodificador,
- **Para** retomar y reutilizar mi trabajo sin rehacerlo, y saber de un vistazo cuánto mide cada cabecera, sin preguntarle al docente dónde quedó un protocolo guardado ni contar los bits a mano.

**Prioridad:** Must
**Estado:** Hecho

---

## Valor

**Para el estudiante:** un protocolo guardado deja de ser un dato invisible en el servidor. La duda mecánica que absorbe es doble: "¿dónde quedó el protocolo que guardé y cómo lo vuelvo a editar?" y "¿cuánto mide esta cabecera?" —cada tarjeta dice cuántos campos tiene y su longitud total en bits y en bytes—. Además distingue lo que diseñó de lo que copió, y lo lleva al codificador o al decodificador en un clic, cerrando el ciclo diseñar → guardar → usar.

**Para el docente:** deja de recibir "perdí mi protocolo", "¿cómo edito el que ya guardé?", "¿cuántos bytes ocupa mi cabecera?" y "¿cómo uso en el codificador el protocolo que usted compartió?". El tiempo de asesoría queda para discutir el diseño: por qué un campo tiene esa longitud, qué se gana o se pierde con una cabecera más corta. El docente puede, además, mantener su propia biblioteca de protocolos de clase y repartir sus enlaces desde ella.

---

## Criterios de aceptación

**CA-1 — Sesión requerida**
GIVEN el usuario no ha iniciado sesión
WHEN abre `Mis Protocolos` desde el sidebar
THEN se le pide iniciar sesión en lugar de mostrar un listado vacío o un error genérico, porque los protocolos se guardan por cuenta.

**CA-2 — Biblioteca vacía**
GIVEN el usuario inició sesión y no tiene ningún protocolo guardado
WHEN abre `Mis Protocolos`
THEN ve, centrado en la página, un icono, un título que dice que aún no tiene protocolos, una pista de qué puede hacer y el botón `Nuevo protocolo`; y WHEN pulsa ese botón, THEN se abre la pestaña del Constructor de Protocolos.

**CA-3 — Encabezado y carga**
GIVEN el usuario tiene al menos un protocolo guardado
WHEN abre `Mis Protocolos`
THEN ve el título de la página, una frase de introducción y el botón `Nuevo protocolo`; y mientras el listado carga, THEN se muestra un aviso de carga; y GIVEN el servidor no responde, THEN se muestra un mensaje de error en lugar de las tarjetas.

**CA-4 — Vista `Recientes`**
GIVEN el listado cargó
WHEN el usuario está en la vista `Recientes` (la vista por defecto)
THEN todos sus protocolos aparecen en una sola cuadrícula de tarjetas, del editado más recientemente al más antiguo.

**CA-5 — Vista `Por origen`**
GIVEN el listado cargó
WHEN el usuario cambia a la vista `Por origen`
THEN los protocolos aparecen en dos grupos con encabezado y conteo —`Creados por mí` y `Copiados de enlaces compartidos`—, cada uno ordenado por última edición; y GIVEN uno de los grupos no tiene protocolos, THEN ese grupo no se muestra. *(Ocultar el grupo vacío: inventado para llenar el vacío.)*

**CA-6 — Contenido de la tarjeta**
GIVEN el listado muestra un protocolo
WHEN el usuario mira su tarjeta
THEN ve el nombre del protocolo; el resumen de tamaño —número de campos y longitud total en bits y en bytes (p. ej. «8 campos · 64 bits (8 B)»)— y el ancho de la regla; una marca de origen (`Propio` o `Copiado`); un icono de enlace si el protocolo ya está compartido; y la fecha y hora de la última edición en el formato del idioma activo. *(Los bytes se muestran redondeados hacia arriba cuando la longitud total no es múltiplo de 8: inventado para llenar el vacío.)*

**CA-7 — Abrir en el constructor**
GIVEN el listado muestra un protocolo
WHEN el usuario hace clic en cualquier parte de su tarjeta (fuera del menú de acciones)
THEN el protocolo se abre en el Constructor de Protocolos **dentro de la misma pestaña**, la dirección pasa a `/generic-protocol/mine/<id>` y el breadcrumb nombra al protocolo, no su id; y WHEN el usuario usa el breadcrumb o la flecha atrás de la pestaña, THEN vuelve al listado.

**CA-8 — Guardar actualiza, no duplica**
GIVEN el usuario abrió un protocolo desde el listado y lo modificó
WHEN guarda (acción `Guardar` o tecla `S`)
THEN se actualiza ese mismo protocolo —no aparece uno nuevo en la biblioteca— y, al volver al listado, su tarjeta refleja el nombre, el resumen de tamaño y la fecha de edición nuevos.

**CA-9 — Enlace a un protocolo inexistente o ajeno**
GIVEN el usuario pega o recarga una dirección `/generic-protocol/mine/<id>`
WHEN ese id no existe o pertenece a otra cuenta
THEN ve un mensaje de que el protocolo no se encontró y un botón para volver al listado; y THEN el mensaje es el mismo en ambos casos, de modo que no revela si el protocolo de otra persona existe.

**CA-10 — Cambios sin guardar se conservan**
GIVEN el usuario modificó un protocolo abierto y no lo guardó
WHEN sale del editor (breadcrumb, flecha atrás u otra tarjeta) sin cerrar la pestaña
THEN no se le interrumpe con ningún diálogo; su tarjeta muestra una marca de «cambios sin guardar»; y WHEN vuelve a abrir ese protocolo, THEN encuentra el borrador tal como lo dejó; y GIVEN cierra la pestaña o recarga la página, THEN los cambios no guardados se pierden, como en el resto de las pestañas.

**CA-11 — Menú de acciones**
GIVEN el listado muestra un protocolo
WHEN el usuario activa el botón `⋯` de su tarjeta (con el ratón o con el teclado)
THEN se despliega un menú con `Usar en el codificador`, `Usar en el decodificador`, `Copiar enlace para compartir`, `Duplicar` y `Eliminar`, y abrirlo no abre el protocolo en el constructor.

**CA-12 — Usar en el codificador o el decodificador**
GIVEN el menú de acciones de un protocolo está abierto
WHEN el usuario elige `Usar en el codificador` (o `Usar en el decodificador`)
THEN se abre —o se enfoca, si ya estaba abierta— la pestaña de esa herramienta con ese protocolo ya seleccionado, listo para codificar o decodificar.

**CA-13 — Compartir**
GIVEN el menú de acciones de un protocolo está abierto
WHEN el usuario elige `Copiar enlace para compartir`
THEN se copia al portapapeles el enlace público de solo lectura del protocolo y un aviso lo confirma; y GIVEN el protocolo aún no estaba compartido, THEN el enlace se crea en ese momento y la tarjeta pasa a mostrar el icono de compartido; y GIVEN ya estaba compartido, THEN se copia el mismo enlace de siempre.

**CA-14 — Duplicar**
GIVEN el menú de acciones de un protocolo está abierto
WHEN el usuario elige `Duplicar`
THEN aparece en la biblioteca un protocolo nuevo e independiente con los mismos campos, llamado «<nombre> (copia)», marcado `Propio` y sin enlace compartido; y THEN editarlo después no cambia el original. *(Nombre «(copia)» y origen `Propio`: inventados para llenar el vacío.)*

**CA-15 — Eliminar con confirmación**
GIVEN el menú de acciones de un protocolo está abierto
WHEN el usuario elige `Eliminar`
THEN se pide confirmación nombrando el protocolo y advirtiendo que no se puede recuperar; y GIVEN el protocolo está compartido, THEN la confirmación advierte además que su enlace público dejará de funcionar, aunque las copias que otros ya añadieron a su biblioteca se conservan; y WHEN confirma, THEN la tarjeta desaparece y un aviso lo confirma; y WHEN cancela, THEN nada cambia.

**CA-16 — Un protocolo copiado es plenamente propio**
GIVEN un protocolo tiene la marca `Copiado`
WHEN el usuario lo abre, lo edita, lo comparte o lo elimina
THEN puede hacerlo igual que con uno propio, y ninguno de esos cambios afecta al protocolo original de quien lo compartió; la marca solo recuerda de dónde vino.

**CA-17 — Bilingüe y accesible**
GIVEN el usuario cambia el idioma de la aplicación entre español e inglés
WHEN recorre `Mis Protocolos`
THEN títulos, vistas, marcas, acciones, confirmaciones, avisos y fechas están en el idioma elegido; y THEN cada tarjeta y su menú `⋯` son alcanzables y operables por teclado, con un indicador de foco visible.

---

## Fuera de alcance

- Vista previa en miniatura del diagrama en la tarjeta.
- Búsqueda o filtro por nombre.
- Importar un JSON exportado como protocolo nuevo.
- Carpetas, etiquetas o borrado múltiple.
- Historial de versiones de un protocolo.
- Generación de ejercicios y modo presentación desde el listado.

---

## Estado de la implementación

Implementado: CA-1 a CA-17.

- **Constructor reutilizado:** `ProtocolBuilder` acepta un protocolo guardado (`initial`) y guarda sobre ese mismo registro; mientras edita uno guardado no ofrece `Ejemplo`, porque un ejemplo es un borrador nuevo.
- **Borradores conservados (CA-10):** cada editor abierto queda montado y oculto mientras viva la pestaña, con su historial de deshacer; solo el que está en pantalla publica sus acciones y escucha el teclado.
- **Atajos al codificador y al decodificador (CA-12):** abren la herramienta con `?protocol=<id>`, que la herramienta lee una vez y borra de la dirección.
- **Pruebas:** orden, agrupación por origen, tamaño en bytes y nombre del duplicado en `src/features/protocol-builder/lib/protocolList.test.ts`.

---

## Notas de estado

- **Hecho** indica que la funcionalidad está implementada en la rama `main` según exploración del código.
- **Parcialmente implementado** indica que existe infraestructura o lógica parcial pero la funcionalidad completa no está operativa.
