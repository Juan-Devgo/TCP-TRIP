# US-### — Codificador y Decodificador Base64

**Componente:** `src/features/base64-converter/components/Base64Converter.tsx`
**Lógica de dominio:** `src/features/base64-converter/lib/base64.ts`

---

## Historia de usuario

- **Como** estudiante de redes que encuentra cadenas Base64 en cabeceras HTTP (`Authorization: Basic`), en cuerpos de correo MIME y en URIs `data:`,
- **Quiero** codificar texto o bytes en Base64 y decodificar una cadena Base64 de vuelta, viendo grupo por grupo cómo 3 bytes se convierten en 4 caracteres,
- **Para** resolver solo las dudas mecánicas de "¿por qué termina en `==`?", "¿cuánto crece el mensaje?" y "¿qué dice esta cabecera?", y llegar a la asesoría solo con lo conceptual.

**Prioridad:** Should
**Estado:** Hecho

---

## Valor

**Para el estudiante:** elimina la conversión a mano de bytes a bits, el corte en sextetos y la búsqueda en la tabla del alfabeto. Hace visibles cuatro cosas que en una captura se ven pero no se explican: que cada 3 bytes (24 bits) se leen como 4 grupos de 6 bits; que el `=` aparece solo cuando el último grupo queda incompleto y por qué uno o dos; que la salida crece en torno a un 33 %; y que Base64 es una codificación reversible por cualquiera, no un cifrado: la contraseña de un `Authorization: Basic` se lee pegándola en la herramienta.

**Para el docente:** deja de recibir las preguntas repetidas de "¿qué es ese `=` al final?", "¿por qué mi cadena no decodifica?", "¿cuántos caracteres salen de N bytes?" y "¿qué contiene esta cabecera?". El tiempo de asesoría queda para lo que la herramienta no responde: por qué protocolos pensados para texto de 7 bits necesitan una codificación de transferencia, y por qué transportar credenciales en Base64 exige TLS.

---

## Criterios de aceptación

**CA-1 — Conversión bidireccional en vivo**
GIVEN la herramienta está visible con el panel de Datos y el panel Base64 vacíos
WHEN el estudiante escribe en el panel de Datos
THEN el panel Base64 se actualiza en cada pulsación; y WHEN escribe o pega en el panel Base64, THEN es el panel de Datos el que se actualiza.

**CA-2 — Datos como texto o como bytes HEX**
GIVEN el panel de Datos ofrece los modos `Texto (UTF-8)` y `Bytes (HEX)`
WHEN el estudiante escribe `Hola` en modo Texto
THEN se codifican los bytes UTF-8 del texto (`SG9sYQ==`); y WHEN cambia a modo HEX y escribe `48 6F 6C 61`, `486F6C61` o `48:6f:6c:61`, THEN obtiene la misma cadena Base64, porque los separadores se eliminan y los dígitos se aceptan en minúscula o mayúscula.

**CA-3 — Salida decodificada en texto y en HEX**
GIVEN el último panel editado fue el Base64 y la cadena decodifica sin errores
WHEN el estudiante mira el resultado
THEN ve a la vez el texto UTF-8 y el flujo de bytes en HEX; y GIVEN los bytes no forman UTF-8 válido (por ejemplo, los primeros bytes de una imagen), THEN el texto muestra `�` en cada secuencia inválida, aparece un aviso de que los datos no son texto UTF-8, y el HEX sigue mostrando cada byte exacto.

**CA-4 — Desglose por grupo de 3 bytes**
GIVEN hay contenido convertido
WHEN el estudiante mira la tabla de desglose debajo de los paneles
THEN cada fila corresponde a un grupo de 3 bytes y muestra los bytes en HEX y sus 24 bits, seguidos de una columna por cada grupo de 6 bits con, de arriba abajo, sus bits, su índice en el alfabeto (0–63) y el carácter Base64 resultante; y THEN la tabla muestra los primeros 8 grupos e indica cuántos grupos quedan sin mostrar.

**CA-5 — Grupo final con relleno**
GIVEN los datos tienen una longitud que no es múltiplo de 3 (por ejemplo `Hola`, 4 bytes)
WHEN el estudiante mira la última fila del desglose
THEN la fila está resaltada, los bits de cero añadidos para completar el último sexteto se distinguen de los bits reales, y los sextetos que no existen se muestran como `=`, de modo que se vea por qué, si sobra 1 byte, salen `==` y, si sobran 2, sale `=`.

**CA-6 — Tamaño resultante**
GIVEN hay contenido convertido
WHEN el estudiante mira el pie de la herramienta
THEN ve cuántos bytes tienen los datos, cuántos caracteres tiene la cadena Base64, el crecimiento en porcentaje y cuántos caracteres de relleno lleva, en singular o plural según corresponda.

**CA-7 — Caracteres fuera del alfabeto**
GIVEN el estudiante escribe en el panel Base64
WHEN la cadena contiene un carácter que no pertenece al alfabeto estándar (`A–Z`, `a–z`, `0–9`, `+`, `/`), como `-`, `_` o `ñ`
THEN se muestra un error, anunciado como alerta, que nombra el carácter y su posición y cita `RFC 4648, sección 3.3`; y THEN los datos se decodifican hasta el último grupo completo de 4 caracteres anterior al error, marcados como resultado parcial. Los espacios y saltos de línea no cuentan como error: se ignoran.

**CA-8 — Relleno y longitud inválidos**
GIVEN el estudiante escribe en el panel Base64
WHEN un `=` aparece antes del final, hay más de dos `=`, o la longitud sin espacios no es múltiplo de 4
THEN se muestra un error que explica la regla incumplida y cita `RFC 4648, sección 3.2` (relleno) o `RFC 4648, sección 4` (grupos de 4 caracteres); y THEN el resultado parcial cubre los grupos completos válidos anteriores al problema.

**CA-9 — HEX inválido o a medio escribir**
GIVEN el panel de Datos está en modo HEX
WHEN el estudiante escribe un dígito que no es hexadecimal
THEN se muestra un error que señala el carácter; y GIVEN lleva escrito `48 6F 6`, THEN el dígito suelto final no produce error ni borra el resultado: se ignora hasta completar el byte.

**CA-10 — Copiar, descargar y cargar**
GIVEN un panel tiene contenido
WHEN el estudiante presiona copiar
THEN el contenido pasa al portapapeles y el ícono cambia a un check durante ~1,2 s; y WHEN presiona descargar, THEN se guarda como `datos.txt` o `base64.txt`; y WHEN presiona cargar y elige un `.txt`, THEN su contenido entra en ese panel y dispara la conversión.

**CA-11 — Limpiar**
GIVEN ambos paneles están vacíos
WHEN el estudiante mira el botón Limpiar
THEN está deshabilitado; y GIVEN hay contenido, WHEN presiona el botón, la acción `Limpiar` de la barra de herramientas o la tecla `ESC`, THEN los dos paneles, el desglose y el mensaje de error se vacían.

**CA-12 — Ejemplos de cabeceras reales**
GIVEN el estudiante no sabe qué escribir
WHEN activa la acción `Ejemplo`
THEN se carga en el panel Base64 una cadena tomada de un caso real —las credenciales de un `Authorization: Basic` (`usuario:clave`), el comienzo de una URI `data:` o un fragmento de cuerpo MIME— y se decodifica de inmediato, con una línea que nombra el caso; y WHEN la vuelve a activar, THEN se carga el siguiente ejemplo, de forma cíclica.

**CA-13 — Base64 no es cifrado**
GIVEN el estudiante decodifica el ejemplo de `Authorization: Basic`
WHEN ve el usuario y la contraseña en claro
THEN un aviso junto al resultado explica que Base64 solo cambia la representación de los datos, que cualquiera puede revertirlo sin clave, y que por eso esas credenciales solo están protegidas si viajan sobre TLS.

**CA-14 — Ayuda en contexto**
GIVEN el estudiante no conoce el mecanismo
WHEN pasa el cursor o el foco sobre el botón de información de la tarjeta o sobre un modo del panel de Datos
THEN aparece la explicación correspondiente: la agrupación 3 bytes → 4 caracteres y el relleno en el botón de información, y la diferencia entre escribir texto (que se codifica primero en UTF-8) y escribir bytes en cada modo.

**CA-15 — Bilingüe y accesible**
GIVEN el usuario cambia el idioma de la aplicación entre español e inglés
WHEN recorre la herramienta
THEN títulos, modos, etiquetas, placeholders, encabezados del desglose, conteos, avisos, tooltips y mensajes de error están traducidos en ambos idiomas; y THEN cada área de texto tiene su etiqueta asociada, cada botón de ícono su nombre accesible, la tabla de desglose tiene encabezados de columna y los errores se anuncian con `role="alert"`.

**CA-16 — Fundamentación teórica**
GIVEN el estudiante tiene una duda de teoría sobre por qué existe Base64 o por qué su cadena termina en `=`
WHEN baja hasta el final de la herramienta, o presiona el botón `Fundamentación` de la barra de acciones (arriba a la derecha)
THEN la vista se desplaza hasta la sección «Fundamentación teórica», debajo de la herramienta, y el foco pasa a su título; y THEN ve una tarjeta por tema con una explicación breve, escrita para que un estudiante la entienda sin el docente: el alfabeto de 64 caracteres y la agrupación de 24 bits (RFC 4648, sección 4), el relleno con `=` (RFC 4648, secciones 3.2 y 4), los caracteres fuera del alfabeto (RFC 4648, sección 3.3), Base64 como codificación de transferencia en el correo (RFC 2045, sección 6.8), su uso en la autenticación HTTP Basic (RFC 7617, sección 2), por qué no es cifrado (RFC 4648, sección 12; RFC 7617, sección 4) y el texto como bytes UTF-8 (RFC 3629, sección 3); y THEN cada referencia es un enlace que se abre en una pestaña nueva y lleva al RFC en la sección exacta que la respalda; y THEN el texto existe en español y en inglés y escribe «sección», nunca el signo de sección.

---

## Fuera de alcance

- Variante URL-safe (`-` y `_`, RFC 4648, sección 5), usada en JWT y URLs: una cadena con esos caracteres se rechaza según CA-7.
- Interruptor para omitir el relleno y decodificar cadenas sin `=`.
- Corte de la salida en líneas de 76 caracteres al estilo MIME (RFC 2045, sección 6.8); al decodificar, los saltos de línea sí se aceptan.
- Codificar archivos arbitrarios (imágenes, binarios); los datos binarios entran como HEX.
- Otras bases de RFC 4648 (Base32, Base16).
- Generación de ejercicios en PDF: queda pendiente para una iteración futura, que añadirá el generador sobre la infraestructura compartida y lo registrará en `src/config/exerciseTools.ts`.

---

## Notas de estado

- **Hecho** indica que la funcionalidad está implementada en la rama `main` según exploración del código.
- **Parcialmente implementado** indica que existe infraestructura o lógica parcial pero la funcionalidad completa no está operativa.
