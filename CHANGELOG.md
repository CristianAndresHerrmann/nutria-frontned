# Changelog — nutria-frontend

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/) y [Semantic Versioning](https://semver.org/lang/es/). Nunca se documentan credenciales (usuarios, contraseñas, tokens, secrets) aquí, ni siquiera de datos de prueba locales.

## [Unreleased]

### Added

- **Aviso antes de perder cambios sin guardar** (T106; RNF-04), en los formularios de paciente, consulta, condición, plan, alimento, receta y recomendación, y en los de alimentos, grupos y patologías del administrador.
  - Pide confirmación al salir por botones, menú, pestañas o "atrás", y al recargar o cerrar la página. Es un diálogo de la aplicación (`ConfirmDialog`), salvo al recargar o cerrar, que solo admite el aviso del navegador. No pregunta sin cambios ni después de guardar.
  - "Cancelar" también pregunta en consulta, condición, grupos y patologías.
  - Cerrar sesión, o que venza, lleva al login sin preguntar: los cambios se pierden.
  - Un solo mecanismo, `useUnsavedChanges`, que reemplaza al que tenía el editor del plan. Usa `useBlocker`, por lo que `App.jsx` pasa de `BrowserRouter` a `createBrowserRouter`, con las mismas rutas.
- **La ficha recuerda la pestaña y los listados, la búsqueda** (T104; RNF-04).
  - La pestaña activa de la ficha va en la URL (`?tab=`). No se pierde al recargar, con "atrás" del navegador ni al volver a iniciar sesión.
  - Pacientes y Recetas conservan la búsqueda y los filtros al volver de una ficha o de una receta. Se borran al entrar desde el menú, al recargar y al cerrar sesión. No van a la URL, porque lo buscado puede ser el nombre de un paciente.
- Inicio con error ofrece "Reintentar", y una ficha con error, "Volver a pacientes" (T104).
- La pestaña Mediciones indica que se cargan desde una consulta, con un botón a Consultas (T104).
- **Origen de cada alimento en Alimentos** (T105; RNF-04). Cada alimento muestra "Propio" o "Común", como en Recetas y Recomendaciones. **Requiere** el backend con `own` en los alimentos.
- **Archivos y dependencias sin uso en la CI** (T103; DA-74, RNF-13). `npm run knip` falla si encuentra un archivo que nadie importa, o una dependencia sin uso o sin declarar.
- **Plantilla de PR** (T103), en `.github/pull_request_template.md`.

### Changed

- **Pantalla Cuentas del administrador más clara y adaptada a cada ancho** (T90; RNF-04).
  - Nombre, estado y correo van juntos, y las dos acciones de cada cuenta, en una sola línea desde 768 px. Antes las columnas medían todas lo mismo y cortaban el correo.
  - Búsqueda por nombre o correo, sin distinguir tildes.
  - La contraseña inicial y la nueva se pueden ver mientras se escriben, como en el login.
  - El resultado de cada acción queda a la vista aunque la cuenta esté más abajo en la lista, y se puede cerrar.
  - Al abrir un formulario, el foco va a su primer campo. En el alta, el error de un campo se borra al corregirlo.
  - `PasswordInput` es el campo de contraseña del login y de las cuentas. `DataTable` acepta `headClassName` para el ancho de una columna; las demás tablas no cambian.
- **Pantalla del plan más corta** (T100; RNF-04, RNF-10; RF-40, RF-43). Un plan de 12 opciones pasa de 6,6 a 3,3 pantallas en PC (1366×768) en lectura, y de 9,2 a 5,4 en edición.
  - El resumen de hallazgos dice en qué comida y opción está cada uno, con un enlace que lleva ahí. El mensaje sigue completo junto a su ítem, opción o comida.
  - "Ir a" lleva directo a cada comida. Los textos siguen antes que las comidas.
  - En PC, las opciones de una comida se ven lado a lado: tres en lectura y dos en edición.
  - Un solo nivel de recuadro, el de la comida: los ítems son una lista simple.
  - Diagnóstico, introducción y objetivos van en una sola tarjeta, "Presentación".
- **Header y menú más simples** (T104; RNF-04), también para el administrador.
  - El nombre, el rol, el email completo y "Cerrar sesión" están en un solo lugar: el header desde 1024 px y el panel del menú en pantallas más chicas.
  - El header queda fijo y deja de repetir el título de la página. En el celular muestra el logo.
  - Se quitan la sección "Próximamente" y el "Lic." antepuesto al nombre, que no es un dato cargado.
- **Inicio y Pacientes** (T104). "Ver los N pacientes" en Pacientes recientes reemplaza a la tarjeta "Total de pacientes". Se quita el botón de tres puntos, que abría la ficha igual que el nombre.
- **Pestaña Planes** (T104): con un plan vigente, ese plan va primero y "Generar propuesta" pasa a botón secundario.
- Los formularios y el detalle de receta, que tienen un ancho máximo, quedan centrados y no pegados al menú (T104).
- Recetas dice "Dada de baja" en lugar de "No disponible", como el resto de los catálogos (T104).
- Un solo formato para las fechas con hora, "09/12/2026, 14:05", y un solo tamaño para los títulos de las pantallas (T104).
- **El lint falla ante un error de código** (T103; DA-74). Las reglas de `correctness` de oxlint eran avisos y la CI pasaba igual.

### Fixed

- "Volver" y "Cancelar" de Editar paciente vuelven a la ficha y no al listado (T104).
- El contador de Pacientes muestra los resultados de la búsqueda, no el total (T104).
- Al guardar la edición de un plan, la vista sube hasta el aviso y "Aprobar"; antes quedaba al pie (T104).
- "Para resolver un bloqueo…" se muestra solo si el plan tiene bloqueos (T104).
- **La búsqueda de Pacientes no distingue tildes y acepta nombre y apellido en cualquier orden** (T105; RNF-04). "sofia" y "perez sofia" encuentran a Sofía Pérez.
- Con el backend de T105, buscar un alimento tampoco distingue tildes ("mani" encuentra "Maní") en el catálogo, las condiciones, los ingredientes, el editor del plan y el panel del administrador.

## [0.0.4] - 2026-12-24

Incremento 4 (ver `docs/cierre-incremento-4.md` en el repo raíz).

### Added

- **Avisos de variedad del plan** (T84; DA-72; RF-44). El editor muestra el aviso de receta repetida junto al ítem, el de opción idéntica al pie de la opción y el de pocas opciones al principio de la comida, en lectura y en edición. **Requiere** el backend con `mealId` en los hallazgos.
- **Proponer una receta con IA** (T69; DA-70; RF-39). En la edición del borrador, cada comida suma "Proponer receta con IA" al lado de "Agregar opción", deshabilitado si la comida ya tiene el máximo de opciones.
  - Abre un diálogo (`RecipeProposalDialog`) con la propuesta en un formulario editable, el aviso de que la generó la IA y sus hallazgos. "Incorporar al plan" la guarda y la suma como una opción nueva de la comida; el plan cambia al guardar el borrador. "Descartar" no guarda nada.
  - "Guardar también en mi catálogo", sin marcar por defecto.
  - Si un ingrediente está bloqueado para el paciente, el motivo se ve en el diálogo, que sigue abierto. Si la IA falla se puede reintentar, y con el límite alcanzado avisa cuándo volver.
  - Los campos de la receta pasan a `RecipeFields`, que comparten el diálogo y el formulario de Recetas.
- **Pruebas E2E en los PR** (T75; DA-69). `.github/workflows/e2e.yml` corre en cada PR las pruebas de extremo a extremo del repo raíz, con este repo en el commit del PR: login, ficha del paciente con su primera consulta, receta propia, bloqueo por una alergia nueva, y generar una propuesta, corregir su bloqueo, aprobar, crear un plan nuevo y exportar a PDF. Sin secrets y con el proveedor de IA simulado. No forma parte de `ci.yml`, así que el despliegue a staging no lo espera.
- **Exportar el plan aprobado a PDF** (T64; DA-68, DA-54; RF-32, RF-50, RF-52).
  - Botón "Exportar PDF", solo en un plan aprobado. Abre un diálogo (`ExportPlanDialog`) para incluir o no las recetas y el nombre de la nutricionista, y para elegir la estación u omitir la sección. Si una receta se modificó después de aprobar el plan, el diálogo la nombra.
  - "Crear plan nuevo a partir de este" pasa a botón secundario.
  - El cliente HTTP admite respuestas de archivo (`file: true`), con el nombre que manda el backend.

- **HTTPS en el stack local** (T87). `VITE_API_URL` pasa a `https://api.local.nutria.com` en `.env.example`. Hay que actualizar el `.env` propio y recrear el contenedor.

- **Categorías del objetivo con selección múltiple y estado fisiológico en la ficha del paciente** (T79, DA-64).
  - Casillas en lugar del selector: Bajar de peso, Mantener el peso, Subir de peso, Aumentar masa muscular, Rendimiento deportivo, Mejorar hábitos u ordenar las comidas y Otro. El error de las de peso excluyentes se muestra en el campo.
  - Sección "Estado fisiológico": Ninguno, Embarazo o Lactancia, con "Desde" y, en embarazo, la fecha probable de parto (obligatoria); en lactancia, "Hasta (opcional)". Las fechas se mandan solo con un estado elegido.
  - El detalle del paciente muestra las categorías y el estado con su período.

- **Aprobación del plan y planes nuevos a partir de un aprobado** (T63; DA-61; RF-42, RF-45, RF-48, RF-53).
  - El editor suma "Aprobar". Con bloqueos queda deshabilitado y muestra el motivo junto al botón. Aprobar abre un diálogo (`ApprovePlanDialog`) que avisa que el plan aprobado no se puede modificar. Si al paciente le faltan datos clínicos, pide además la confirmación de RF-45 con una casilla obligatoria. Si el backend encuentra bloqueos al revalidar, el plan se vuelve a leer y se muestra el motivo.
  - Un plan aprobado se muestra en lectura, con su fecha de aprobación y sin "Editar propuesta"; sus hallazgos son los del momento de la aprobación.
  - "Crear plan nuevo a partir de este", solo en un aprobado (un borrador se edita), crea un borrador vinculado y lo abre. Cada plan muestra su versión y, si salió de otro, "Creado a partir de la versión N", con enlace. El aviso "Borrador generado con IA" queda solo en los borradores generados, no en los creados a partir de un aprobado.
  - La pestaña Planes muestra la versión, el estado, el origen y la fecha de aprobación de cada plan, y marca como "Vigente" el último aprobado. Antes de la tabla, un recuadro destaca el plan vigente (versión, fecha de aprobación y "Ver plan vigente"); si ninguno está aprobado, avisa que no hay plan vigente. Deja de mostrar la fecha de última modificación.

- **Aviso de propuesta sin bibliografía** (T50, DA-55, punto 5). El plan avisa "Generado sin bibliografía" cuando la búsqueda en la bibliografía falló, y que no hubo fragmentos que aplicaran cuando no encontró ninguno (`RetrievalNotice`).
  - Las citas del plan (obra, página y oraciones) no se muestran: quedan como traza en el backend. El `PUT` manda siempre `citationIds` con todas las vigentes, así editar el plan no quita ninguna.
- **Aviso del límite de generaciones** (T73, DA-53). Si el nutricionista superó su límite de generaciones de planes, la pestaña Planes avisa en cuántos minutos puede volver a generar y no ofrece "Reintentar".
- **Categoría del objetivo en la ficha del paciente** (T61, DA-49): "Bajar de peso", "Otro" o "Sin dato", junto al objetivo en texto libre. Se ve también en el detalle del paciente.
- **Equipamiento y minutos por día en la ficha del paciente** (T62, DA-48): "¿Tiene horno?", "¿Tiene anafe o cocina?" y "¿Tiene microondas?" (Sin dato, Sí o No) y "Minutos por día para cocinar", en Contexto de cocina, además del texto. Un "No" saca de la generación y del buscador de recetas las que usan ese equipo. Errores por campo.

### Changed

- Los textos del plan admiten hasta 10000 caracteres en el editor (antes 4000), igual que `PUT /plans/:id` (DA-43). Las recomendaciones generales y las clínicas de un plan generado ahora llevan textos que arma el backend.
- El aviso del buscador de recetas del editor del plan aclara que también se excluyen las recetas prohibidas por las patologías del paciente, como ya hace `GET /recipes?patientId=` (DA-39). Solo cambia el texto.
- Textos más breves en generación y revisión de propuestas, formularios y catálogos. Se retira la promesa de duración de la generación y se conservan el origen de IA, la revisión profesional, los avisos clínicos y las instrucciones de recuperación. Sin cambios de flujos, validaciones ni contratos.
- `PasswordResetForm` usa únicamente el estado compartido del padre, como todos sus consumidores actuales, para conservar borradores y errores entre móvil y escritorio.

### Fixed

- **Fechas del estado fisiológico en la ficha del paciente** (T85). "Desde", "Hasta" y la fecha probable de parto se controlan antes de guardar, como la fecha de nacimiento: una fecha incompleta, inexistente o, en "Desde", futura muestra su error en el campo, en formato DD/MM/AAAA, sin llamar al backend. Antes, una fecha a medio escribir volvía del backend con un mensaje que pedía AAAA-MM-DD.

### Removed

- Aviso de entorno de prueba (`EnvironmentBanner`) y la variable `VITE_ENV_LABEL`. El aviso fijo tapaba contenido y su reserva de altura dejaba un salto al final de cada pantalla. La regla de usar solo datos ficticios en staging (RNF-08) se recuerda al dar cada cuenta (README de `nutria-backend`, sección "Staging"). `docs/responsive.md` deja de revisar el banner.

### Security

- `parse5` 8.1.1 (lo trae `jsdom`, solo en desarrollo), por GHSA-wp8c-jm64-5g84 (T64).
- `vite` pasa de 8.3.5 a 8.4.4 (T85), por un advisory crítico de ejecución remota de código en el servidor de desarrollo expuesto a la red (GHSA-p4f5-76q4-ffq7), que cortaba `npm audit --audit-level=high` en la CI. Dentro de su rango: solo cambia el lockfile.

## [0.0.3] - 2026-11-01

Incremento 3 (ver `docs/cierre-incremento-3.md` en el repo raíz).

### Added

- Crear un alimento desde el formulario de receta (T26; RF-24, RF-25, RF-27, RNF-04), en el alta, la edición y la copia de una receta. Si la búsqueda de ingredientes no encuentra nada, ofrece **+ Crear «texto buscado»**. La opción abre un modal con el alta de alimento: nombre precargado, grupo, categorías y el mismo aviso de que queda privado y no se edita después.
  - Al guardar, el alimento se agrega como último ingrediente y el modal se cierra. Lo cargado en la receta no cambia, y el submit del modal no envía la receta.
  - Los errores se muestran por campo dentro del modal, con `useFormErrors` y `FormError` (T29). Con un nombre repetido (`409`), el error aparece en Nombre y el modal sigue abierto. Cancelar o Escape lo cierra sin crear nada.
  - El modal es `CreateFoodDialog`: un `dialog` nativo en un portal (el de la receta ya es un `form`) que reutiliza `FoodFields` y `POST /foods`, sin cambios en la API. `FoodPicker` muestra la opción solo si recibe `onCreate`, así que el buscador de alimentos de los planes no cambia. El aviso de alimento privado pasa a `PRIVATE_FOOD_NOTICE`, compartido con la pantalla de alta.
  - Pruebas del modal (nombre precargado, payload, `409` en el campo, no envía la receta) y del flujo completo desde el buscador de ingredientes.

- Catálogo en el panel del administrador (T25; RF-04, RF-24, RF-25, RNF-05). Nuevo ítem **Catálogo** en el menú del administrador, con cuatro pestañas en `/admin/catalogo`. No había Figma: se usaron los tokens y componentes existentes.
  - **Alimentos:**
    - El listado trae los comunes y los privados de cada nutricionista, incluidos los dados de baja. Se filtra por origen (comunes o los privados de una nutricionista), por nombre y por grupo.
    - Desde cada fila se puede **Editar**, **Dar de baja** o **Reactivar**, con confirmación, y **Pasar al común** un privado.
    - Pasar al común abre un formulario en la fila, con un nombre opcional. Si el nombre choca con otro alimento, el `409` se muestra en el campo y se puede reintentar con otro.
    - `+ Nuevo alimento común` y la edición (`/admin/catalogo/alimentos/nuevo` y `/:id/editar`) usan los mismos campos que el alta del nutricionista, ahora en `FoodFields`.
  - **Grupos:** el árbol de grupos, con alta y edición del nombre, la descripción y el grupo padre. El selector de padre no ofrece el grupo ni sus subgrupos (`parentOptions` en `utils/foodGroupTree.js`). Igual, un `400` del backend se muestra en el campo.
  - **Patologías:** tabla con alta y edición del nombre y la descripción.
  - **Actividad:** qué alimento cargó cada nutricionista y cuándo, y si sigue privado, pasó al común o está dado de baja. Se filtra por nutricionista.
  - Cliente HTTP en `src/api/adminCatalog.js`. Pruebas de `parentOptions`, de `foodToForm`, de las URLs del cliente y del formulario de pasar al común entre las dos variantes de `DataTable`.

- Edición y revalidación del borrador del plan (T40; RF-28, RF-29, RF-40, RF-46, RNF-10). La propuesta (`/pacientes/:id/planes/:planId`) se sigue abriendo en lectura, como en T39, y se edita en la misma pantalla con **Editar propuesta**, sin ruta aparte. La leyenda avisa en los dos modos que es un borrador que requiere revisión. No había Figma.
  - **Cancelar** descarta lo editado y vuelve a la lectura; si hay cambios, pide confirmación. **Guardar cambios** también vuelve a la lectura, con los hallazgos recalculados.
  - **Textos** (RF-40): diagnóstico situacional, introducción, objetivos y recomendaciones generales, contextuales y temáticas, en campos editables. Las clínicas aparecen solo si el plan ya las tiene, porque elegirlas del catálogo no es parte de esta tarea. Por comida se editan la indicación y la descripción de cada opción.
  - **Ítems y opciones**: cada ítem se puede **reemplazar** o **quitar**. Cada opción puede **agregar ítems** (hasta 15) y quitarse; si tiene ítems, pide confirmación. Cada comida puede **agregar opciones** (hasta 10).
  - **Elegir un ítem** del catálogo, nunca texto libre:
    - Alimento: con el buscador de alimentos, que ahora acepta su texto e `aria-label` por props.
    - Grupo: con el selector jerárquico.
    - Receta (RF-29): solo las del tipo de comida y sin ingredientes restringidos por las alergias, intolerancias o rechazos del paciente (`GET /recipes?patientId=`, RF-28), con búsqueda por nombre o ingrediente.
    - Así se resuelve un ítem no reconocido.
  - **Guardar cambios** manda el borrador completo (`PUT /patients/:id/plans/:planId`). El backend lo revalida y la pantalla muestra los hallazgos nuevos junto a cada ítem u opción (RF-46).
    - Mientras haya cambios sin guardar, un aviso indica que los hallazgos son de la última versión guardada. Un bloqueo solo desaparece al guardar la corrección de lo que lo produce.
    - Volver a la ficha o cerrar la pestaña con cambios pide confirmación.
    - Reabrir el borrador muestra los hallazgos con las condiciones actuales del paciente.
  - **Errores** con el criterio de T29 (`useFormErrors`, `FormError`): el de un texto va junto a su campo. El de un ítem llega en `meals` con la opción y el ítem en el mensaje, y se muestra arriba de las comidas.
  - Nuevos `updatePlan` y el filtro `patientId` en `recipesPath`. Mapeo puro en `src/pages/planForm.js` y componentes `PlanMealFields`, `PlanItemPicker` y `FindingList`. Ya no se usa `optionDescription`: la descripción de la opción se edita tal cual.
  - Pruebas del mapeo, del cliente y de la pantalla: guardar, reemplazar un no reconocido, asignar una receta con bloqueo, quitar y agregar, errores por campo y confirmación al salir.
  - El registro detallado de modificaciones para la trazabilidad (RF-41) queda para el Incremento 4.

- Generación y vista de la propuesta de plan alimentario (T39; RF-34, RF-45, RNF-02, RNF-10). No había Figma para estas pantallas, así que se armaron con los componentes y tokens existentes.
  - **Pestaña Planes** de la ficha (reemplaza el "Pronto"):
    - Listado de planes del paciente (creado, última modificación, estado "Borrador") con acceso a cada uno.
    - **Generar propuesta** pide a la IA las cuatro comidas. Mientras genera, el botón queda deshabilitado con un aviso de proceso en curso, y la ficha se puede seguir usando: al cambiar de pestaña, "Planes" muestra "Generando" y al volver el estado sigue ahí.
    - Si la IA falla (503 `IA_UNAVAILABLE`), se muestra el motivo, se aclara que no se creó ningún plan y se ofrece **Reintentar**. Si el cliente deja de esperar, se avisa que la propuesta pudo haberse generado y se recarga el listado.
    - Al terminar se ofrece **Ver propuesta**; no se navega solo, para no interrumpir lo que se esté haciendo.
  - **Vista de la propuesta** (`/pacientes/:id/planes/:planId`), de solo lectura:
    - Leyenda fija: es un borrador editable generado con IA que el profesional debe revisar y validar.
    - Aviso de datos clínicos faltantes (RF-45), el mismo de la ficha.
    - Resumen de hallazgos bloqueantes y advertencias; diagnóstico situacional, introducción, objetivos y recomendaciones cargadas; y cada comida con sus opciones e ítems (alimento, grupo o receta).
    - Cada hallazgo se muestra junto a su ítem, o al pie de la opción si es de composición, con badge **Bloqueante** o **Advertencia**. Los ítems no reconocidos quedan destacados en rojo.
    - "Volver a la ficha" abre la pestaña Planes.
  - La edición del plan no está en esta tarea.
  - Nuevo tono `danger` de `Badge` y token `danger-bg`.
- Recetas básicas comunes (T30; DA-34). El listado de Recetas muestra las comunes junto con las propias, marcadas como **Común** o **Propia**. Una común no se edita ni se da de baja: no tiene la acción Editar, y si se llega a su edición por URL se muestra "Las recetas comunes son de solo lectura." sin formulario.
- Detalle de una receta (`/catalogos/recetas/:id`, T30), de solo lectura: datos, ingredientes con sus cantidades, preparación y nota final. Se llega tocando el nombre en el listado, y desde ahí se edita (solo las propias) o se duplica. Guardar una edición o una copia lleva al detalle de la receta guardada, y Volver o Cancelar, a la receta de la que se partió.
- El encabezado muestra el título de las pantallas de recetas (Recetas, Nueva receta, Editar receta, Receta), que antes decía "Página no encontrada".
- Buscador en la tabla de Recetas: filtra en el cliente por nombre de receta o de ingrediente ("pollo" encuentra el arroz con pollo), sin distinguir mayúsculas ni tildes, y se combina con el tipo de comida y "Mostrar no disponibles". Cambiar la búsqueda vuelve a la primera página.
- Acciones de la tabla de Recetas como íconos, con tooltip: ver (ojo), editar (lápiz sobre hoja, solo las propias), duplicar (copiar) y dar de baja (tacho) o reactivar (flecha circular), solo las propias. La baja es lógica y pide confirmación; con "Mostrar no disponibles", la receta dada de baja aparece con el ícono para reactivarla. Nueva variante `ghost` del botón para los íconos de una fila.
- **Duplicar** una receta, común o propia (T30, fuera del alcance original de la card): abre el alta de receta (`/catalogos/recetas/nueva?base=<id>`) con todos sus datos copiados y el nombre marcado como "(copia)". El nutricionista la adapta (ingredientes, pasos, tipos de comida) y al guardar queda como receta propia nueva; la original no cambia.
- Paginación de las tablas (T28; DA-33): Alimentos, Pacientes, Recetas y Cuentas muestran 10 o 25 filas por página, a elección (10 por defecto), con el rango ("11–20 de 232") y botones de página anterior y siguiente. Cambiar la búsqueda o un filtro vuelve a la primera página. El pie no aparece si las filas entran en una página. La paginación es en el cliente: la API no cambia.
- Categoría **Complementario** en el alta de alimentos y en los listados (T28; DA-32), para los alimentos sin aporte a la composición (azúcar, sal, condimentos, manteca, agua).
- Rol administrador y pantalla de **Cuentas** (T31). No había Figma, así que se armó con `Badge`, `Button`, `FormField` y los tokens existentes.
  - **Mismo login para los dos roles:**
    - El administrador entra a `/admin` y el nutricionista, a su inicio.
    - Después de un login, se vuelve a la pantalla que se quería abrir solo si es del rol que entró.
  - **Rutas protegidas por rol:** una cuenta que abre una ruta del otro rol vuelve a su propio inicio. "Página no encontrada" lleva al inicio del rol.
  - **Cuentas** (`/admin/cuentas`):
    - Listado de las cuentas de nutricionista con nombre, email, estado ("Activa" o "Desactivada") y fecha de alta.
    - **Nueva cuenta:** nombre, email y contraseña inicial, en un formulario en la misma pantalla.
    - **Desactivar** y **Reactivar**, con confirmación.
    - **Restablecer contraseña**, en un formulario en la fila de la cuenta.
    - Los errores del backend se muestran junto a su campo, con el borde en rojo; por ejemplo, un email repetido.
  - **Menú y encabezado según el rol:** el administrador ve solo "Cuentas" y se identifica como "Administrador", sin el "Lic.".
  - **Sesión:**
    - Una cuenta que se desactiva con la sesión abierta pasa a "Tu sesión expiró" en la siguiente request.
    - Un token guardado de antes de este cambio, que no trae rol, se descarta y hay que volver a iniciar sesión.
  - **Archivos y tests:**
    - `src/api/adminNutritionists.js`, `src/pages/AdminAccounts.jsx`, `src/components/NutritionistAccountForm.jsx` y `src/components/PasswordResetForm.jsx`.
    - `src/utils/roleRoutes.js`, con tests: inicio por rol, rutas permitidas y destino después del login.
    - `getTokenRole` en `src/api/client.js`, con tests de lectura del rol y la expiración del token.

### Changed

- Los formularios de paciente, receta, alimento, condición, consulta y recomendación muestran los errores de la misma forma (T29; RNF-04). El error de cada campo sigue junto al campo, y arriba del botón de guardar aparece "Revisá los campos marcados antes de guardar." (también en la validación local de fechas y mediciones), en lugar de repetir el primer error de campo. Un error sin campos (conflicto, servidor caído, sin conexión) se sigue mostrando arriba del botón con su mensaje. Lo resuelven el hook `useFormErrors` y el componente `FormError`, con pruebas unitarias.
- Las cuatro tablas usan los componentes nuevos `DataTable` y `TablePagination`, y el hook `usePagination` (T28), en lugar de repetir el marcado y las constantes `TH`/`TD` en cada pantalla. En Cuentas, la fila para restablecer la contraseña pasa a `renderExpanded` de `DataTable`. `Button` suma la variante `icon`.
- `ProtectedRoute` recibe el rol de las rutas que protege (T31). `useAuth()` suma `role` e `isAdmin`, y `MainLayout` arma el menú, los títulos y la etiqueta del encabezado según el rol.

### Fixed

- La barra lateral de escritorio (desde `lg`) queda fija al alto de la ventana y ya no se desplaza con el contenido en pantallas largas, como la vista de un plan.

- AUD-010: todas las etapas derivadas de `deps` instalan con `npm ci`, para construir las imágenes de desarrollo y producción con las versiones del lockfile.

- AUD-017: las cargas de condiciones, consultas, mediciones y ficha usan `usePatientData`, limitado a ese flujo. Solo la última request vigente puede publicar datos o errores; cambiar de paciente oculta los datos anteriores y reinicia formularios y pestaña. Los guardados o eliminaciones pendientes no recargan ni notifican una ficha abandonada. Se conserva la recarga posterior al guardado y la ficha existente si falla su actualización. Pruebas de ciclo de vida con React montado y `jsdom` como dependencia de desarrollo, incluidas respuestas demoradas y `StrictMode`. Los buscadores y sus debounces no cambian.

- AUD-008: dar de baja o reactivar una receta desde el listado usa `PATCH /recipes/:id` con solo `availableInCatalog`. Conserva las ediciones hechas desde otra pestaña y usa la receta actual devuelta por el servidor. Se elimina la reconstrucción del PUT desde la fila; el formulario sigue usando la edición completa.

## [0.0.2] - 2026-10-25

Incremento 2 (ver `docs/cierre-incremento-2.md` en el repo raíz).

### Added

- Sección **Catálogos** en el menú principal (T15). El Figma no tiene estas pantallas, así que se armaron con los componentes y tokens existentes. Tiene dos pestañas, Alimentos y Grupos:
  - **Alimentos** (`/catalogos/alimentos`):
    - Muestra los alimentos de la base común y los que cargó el nutricionista, que solo ve él.
    - Buscador por nombre, que consulta al backend cuando se deja de tipear.
    - Filtro por grupo, con las opciones indentadas según la jerarquía. Elegir un grupo incluye sus subgrupos.
    - Tabla con el grupo completo ("Carnes, pescados y huevos › Pescados") y las categorías.
  - **Nuevo alimento** (`/catalogos/alimentos/nuevo`):
    - Nombre, grupo y una o más categorías nutricionales con casillas.
    - El alimento queda privado del nutricionista. La pantalla aclara que después no se puede modificar, y que una corrección se le pide al administrador del catálogo.
    - Los errores del backend se muestran en su campo, con el borde en rojo (`aria-invalid`). Por ejemplo, un nombre repetido sin distinguir mayúsculas.
  - **Grupos** (`/catalogos/grupos`): listado indentado de la jerarquía, de solo lectura.
- No hay edición ni baja de alimentos, ni pantallas de patologías o de alta de grupos: son del rol administrador, que se implementa en una tarea aparte.
- Datos clínicos y contextuales del paciente (T16). No había Figma para estas secciones, así que se armaron con `SectionCard`, `FormField` y los tokens existentes.
  - **Formulario** (alta y edición), con cinco secciones nuevas, todas opcionales:
    - Antecedentes: antecedentes, medicación y tratamiento psicológico o psiquiátrico.
    - Hábitos y alimentación: actividad física, tabaco, alcohol, horarios de comida y de sueño, e ingesta fuera de las comidas.
    - Contexto de cocina.
    - Comidas fuera del hogar.
    - Ocupación y trabajo.
    - "¿Cocina?" y "¿Le gusta cocinar?" se eligen como Sin dato, Sí o No, para no confundir "no" con "no se sabe".
    - Los errores del backend se muestran en su campo, con el borde en rojo.
  - **Ficha:**
    - Se habilitan las pestañas **Información clínica** (Antecedentes) y **Hábitos y alimentación** (las otras cuatro secciones). Los campos vacíos muestran "Sin dato". **Planes** sigue en "Pronto".
    - Aviso visible arriba de las pestañas cuando el paciente no tiene patologías, alergias, intolerancias ni medicación registradas (RF-45, parte de la ficha). Lo calcula el backend (`missingClinicalData`) y no bloquea nada.
  - **Archivos y tests:**
    - `src/pages/patientClinicalFields.js` define campos, etiquetas y pestañas, y lo usan el formulario, la ficha y el mapeo.
    - Componente nuevo `src/components/ClinicalFieldInput.jsx`; `FormField` exporta `textareaClass`.
    - Tests del mapeo (ida y vuelta, Sí/No, se mandan todos los campos porque el `PUT` reemplaza el objeto completo) y de la configuración, que tiene que coincidir con los campos del backend.
- `src/api/catalogs.js`, `src/utils/foodGroupTree.js` (orden indentado y ruta de un grupo), `src/utils/foodCategories.js` (etiquetas en castellano) y `src/pages/foodFormMapping.js`, con sus tests.
- Componente de fecha único `src/components/DateInput.jsx`, con selector de calendario (T17; RNF-04). Es el que van a usar todas las fechas: nacimiento desde ahora, consulta y medición cuando lleguen sus pantallas (T19/T20).
  - Se tipea DD/MM/AAAA, con las barras agregadas solas, o se elige el día en un calendario (`react-day-picker`, en castellano, con listas de mes y año para saltar décadas). El calendario se estila con los tokens, sin el CSS de la librería.
  - Hacia el formulario el valor siempre es `AAAA-MM-DD`, el formato de la API. El calendario trabaja en hora local, así que el día elegido es el que se guarda, sin corrimiento por zona horaria.
  - Una fecha inexistente (30/02) o fuera de rango no se puede elegir en el calendario. Si se tipea, el campo avisa apenas se completa ("Esa fecha no existe", "La fecha no puede ser futura") y el formulario no guarda: frena el envío sin llamar a la API y marca el campo. Una fecha a medio escribir se avisa recién al intentar guardar. Nunca se convierte en "sin fecha". La regla es `dateValueError` en `src/utils/date.js`, para que cada formulario con fechas la reuse; el backend la sigue validando igual.
  - `min`/`max` en `AAAA-MM-DD` deshabilitan los días fuera de rango.
  - Helpers nuevos en `src/utils/date.js` (conversión DD/MM/AAAA ↔ AAAA-MM-DD, máscara, puente con el calendario), con tests en `src/utils/date.test.js` que corren en hora de Argentina.
- Condiciones alimentarias del paciente en la pestaña **Información clínica** (T18; RF-04 patologías, RF-07). No había Figma para este bloque, así que se armó con `SectionCard`, `FormField`, `Badge` y los tokens existentes.
  - Bloque "Condiciones alimentarias", debajo de Antecedentes, con cinco grupos: Patologías, Alergias, Intolerancias, Rechazos y Preferencias. Un grupo vacío muestra "Sin registros".
  - Cada condición muestra el alimento, grupo o patología (un grupo lleva la etiqueta "Grupo"), sus observaciones y la fecha de registro.
  - **Alta y edición** con un formulario dentro de la misma ficha:
    - Tipo de condición. Una patología se elige de un selector con el catálogo.
    - Para los demás tipos se elige si se refiere a un alimento o a un grupo. El alimento se busca por nombre (comunes y propios, solo vigentes), y la búsqueda sale cuando se deja de tipear. El grupo se elige de un selector indentado según la jerarquía.
    - Observaciones opcionales.
    - Los errores del backend se muestran en su campo. Por ejemplo, una condición repetida o un rechazo sin alimento ni grupo.
    - El botón se deshabilita mientras guarda.
  - **Baja** con confirmación.
  - Al agregar, editar o borrar una condición, la ficha vuelve a pedir el paciente, así el aviso de datos clínicos faltantes (RF-45) se actualiza solo.
  - `src/api/patientConditions.js` (las cuatro rutas) y `listPathologies` en `src/api/catalogs.js`.
  - `src/pages/patientConditions.js` (tipos, agrupado y mapeo del formulario), con tests: el payload manda solo el destino que corresponde al tipo y a lo elegido, y la edición vuelve al mismo payload.
- Pestaña **Consultas** en la ficha del paciente (T19; RF-13, RF-18, RF-22 registro). No había Figma, así que se armó con `SectionCard`, `FormField`, `DateInput`, `Badge` y los tokens existentes.
  - **Historial**, de la más reciente a la más antigua. Cada consulta muestra:
    - La fecha y el tipo (Primera o Seguimiento).
    - Los datos de RF-13 y las observaciones, solo los que se cargaron.
    - Los hábitos pautados con su estado. Al registrarlos es siempre "Pendiente"; los del seed ya evaluados muestran Cumplido o Parcial.
  - Sin consultas, muestra "Sin consultas registradas".
  - **Nueva consulta** con un formulario dentro de la misma pestaña:
    - Fecha con `DateInput`, obligatoria, no futura; arranca en el día de hoy.
    - Tipo con dos opciones. Propone Seguimiento si el paciente ya tiene consultas; es solo el valor inicial.
    - Motivación, origen de la decisión de cambio, obstáculo percibido, hábito principal a modificar y observaciones, todos opcionales.
    - Al final, la lista de hábitos pautados: una fila por hábito, "+ Agregar hábito" y "Quitar". Las filas en blanco no se mandan.
    - Los errores del backend se muestran en su campo; el de cualquier hábito, una sola vez debajo de la lista.
    - El botón se deshabilita mientras guarda.
  - No se puede editar una consulta desde la pantalla: la tarea pide historial y alta. El `PUT` existe en la API.
  - El encabezado de la ficha muestra la **última actualización** del paciente. Al guardar una consulta, la ficha vuelve a pedir el paciente y la fecha se actualiza.
  - `src/api/patientConsultations.js` (listado y alta).
  - `src/pages/patientConsultations.js` (tipos, campos, estados y mapeo del formulario), con tests: el payload descarta las filas de hábito en blanco y recorta las demás, y una consulta sin hábitos manda `habits: []`.
- Mediciones antropométricas y valores de laboratorio (T20; RF-11, RF-12). No había Figma, así que se armó con `SectionCard`, `FormField` y los tokens existentes.
  - **En el formulario de consulta**, un bloque opcional "Mediciones" antes de los hábitos pautados:
    - Peso (kg) y talla (cm). Aceptan coma decimal.
    - "+ Agregar medición o laboratorio": una fila por medición, con tipo (pliegue, circunferencia, colesterol, triglicéridos, glucemia u otro), detalle, valor y unidad, y un botón "Quitar".
    - La unidad se elige de un desplegable según el tipo:
      - Si el tipo tiene unidad fija, el desplegable muestra esa sola opción y no se puede cambiar: pliegue en mm, circunferencia en cm, y colesterol, triglicéridos y glucemia en mg/dL.
      - En "Otro" se elige de una lista de unidades de laboratorio, o "Sin unidad".
      - Al cambiar el tipo, la unidad vuelve a la del tipo nuevo.
      - Las listas son espejo de las del backend.
    - El detalle es obligatorio para pliegue, circunferencia y otro.
    - Todas toman la fecha de la consulta y se guardan junto con ella.
    - Antes de llamar a la API se validan valor y detalle, y el error se muestra en el campo y la fila que fallaron, con los mismos mensajes que el backend. El backend solo indica que falló alguna medición, sin decir cuál.
    - Peso y talla vacíos y las filas en blanco no se mandan.
  - **En la ficha**, la pestaña nueva **Mediciones**, entre Consultas y Planes, con el histórico de solo lectura en dos tablas:
    - Antropometría: fecha, tipo (con el detalle, ej. "Circunferencia · Cintura"), valor, unidad e IMC.
    - Laboratorio: fecha, tipo, valor y unidad. "Otro" va acá.
    - El IMC lo calcula el backend y se muestra con un decimal, sin clasificarlo. Si un peso no tiene talla anterior o del mismo día, se muestra "—".
    - Vacíos: "Sin mediciones registradas" y "Sin valores de laboratorio registrados".
  - No hay edición ni baja de mediciones, ni alta fuera de una consulta: la tarea pide la carga en la consulta y el histórico. Esas rutas existen en la API.
  - Los gráficos de evolución y la variación entre consultas son del Incremento 5.
  - `src/api/patientMeasurements.js` (listado).
  - `src/pages/patientMeasurements.js` (tipos, etiquetas, agrupado, validación y mapeo), con tests. Cubren:
    - El payload de peso, talla y filas.
    - Las unidades que ofrece cada tipo, y que la unidad cambie con el tipo.
    - Que no se manden las filas en blanco.
    - El detalle obligatorio.
    - Antropometría y laboratorio por separado.
    - El formato con coma decimal.
  - Componente nuevo `src/components/ConsultationMeasurementsFields.jsx`. `formToConsultationPayload` ahora manda `measurements`.
- Pestaña **Recetas** en Catálogos (T21; RF-27). No había Figma, así que se armó con `SectionCard`, `FormField`, `Badge` y los tokens existentes.
  - **Listado** (`/catalogos/recetas`):
    - Muestra solo las recetas del nutricionista.
    - Filtro por tipo de comida (desayuno, almuerzo, merienda, cena).
    - Casilla "Mostrar no disponibles" para ver también las dadas de baja, que se marcan "No disponible".
    - Tabla con nombre, tipos de comida, ingredientes, tiempo y un acceso a "Editar".
  - **Nueva receta** (`/catalogos/recetas/nueva`) y **Editar receta** (`/catalogos/recetas/:id/editar`):
    - Nombre, método de cocción, tiempo, lugar de compra, tipos de comida (casillas), ingredientes, preparación y nota final.
    - **Ingredientes:** se agregan con un buscador sobre el catálogo de alimentos (comunes y propios, vigentes), que consulta al backend cuando se deja de tipear.
      - Cada ingrediente tiene una cantidad descriptiva y se puede subir, bajar o quitar. El orden de la lista es el de la receta.
      - Un alimento ya agregado aparece deshabilitado en el buscador. Si se incorpora en tandas, se indica en la preparación.
      - Un alimento que se dio de baja después de cargarlo se marca "Dado de baja".
    - En la edición, la casilla "Disponible en el catálogo" da de baja o reactiva la receta. No hay borrado.
    - Los errores del backend se muestran en su campo, con el borde en rojo.
  - El filtro por condiciones del paciente (RF-28) existe en la API y no tiene pantalla en esta tarea: lo van a usar los planes del Incremento 3.
  - `src/api/recipes.js`, `src/utils/recipeLabels.js` (tipos de comida y métodos de cocción en castellano) y `src/pages/recipeFormMapping.js`, con tests: ida y vuelta del formulario, tipos en orden canónico, vacíos sin inventar datos, agregar sin repetir, mover filas y armado de la URL del listado.
  - Componentes nuevos `src/components/FoodPicker.jsx` y `src/components/RecipeIngredientsFields.jsx`.
- Pestaña **Recomendaciones** en Catálogos (T22; RF-30). No había Figma, así que se armó con `SectionCard`, `FormField`, `Badge` y los tokens existentes.
  - **Listado** (`/catalogos/recomendaciones`):
    - Agrupado por patología, con las comunes y las propias del nutricionista.
    - Filtro por patología.
    - Casilla "Mostrar dadas de baja" para ver también las dadas de baja, que se marcan "Dada de baja".
    - Cada recomendación muestra título, texto y si es "Común" o "Propia". "Editar" aparece solo en las propias: las comunes son de solo lectura.
  - **Nueva recomendación** (`/catalogos/recomendaciones/nueva`) y **Editar recomendación** (`/catalogos/recomendaciones/:id/editar`):
    - Patología, título y texto, todos obligatorios.
    - En la edición, la casilla "Vigente" da de baja o reactiva la recomendación. No hay borrado.
    - Abrir por URL la edición de una común muestra que es de solo lectura, sin formulario.
    - Los errores del backend se muestran en su campo, con el borde en rojo.
  - Títulos del encabezado para las tres pantallas.
  - `src/api/recommendations.js` y `src/pages/recommendationFormMapping.js`, con tests: ida y vuelta del formulario, alta sin `active`, vacíos sin inventar datos, agrupado por patología y armado de la URL del listado.
- Integración continua con GitHub Actions (T12; RNF-06, RNF-13), en `.github/workflows/ci.yml`. Corre en cada PR hacia `development` o `master`, en cada push a `development` y a mano (`workflow_dispatch`): `npm ci`, lint (oxlint), tests, `npm run build`, `npm audit --audit-level=high` y `docker build` sin push. Sin secrets ni variables. El job `ci` es el check obligatorio del ruleset de `development` y `master`.
- Despliegue en staging (T-; RNF-06, RNF-13). Cómo se opera: README de `nutria-backend`, sección "Staging".
  - `Dockerfile` en etapas: `prod` sirve el build estático con nginx (`nginx.conf`: cualquier ruta devuelve `index.html` para React Router; caché larga para `assets/`, ninguna para `index.html`) y `dev`, la última, sigue siendo el `vite dev` del compose local.
  - Aviso de entorno de prueba (`src/components/EnvironmentBanner.jsx`), fijo abajo en todas las pantallas, incluido el login. El texto sale de `VITE_ENV_LABEL` en el build; en local no está y no se muestra.
  - `.github/workflows/cd-staging.yml`: en cada push a `staging` (o a mano) corre el CI y, si pasa, despliega el servicio en la VM y verifica que la página responde por HTTPS.
  - El CI también corre en los PR hacia `staging`, se puede reutilizar desde otro workflow (`workflow_call`) y construye además la imagen `prod`.

### Changed

- Dependencias actualizadas con `npm audit fix` para que `npm audit --audit-level=high` de la CI pase (T12): `vite` 8.3.5, `vitest` 5.0.5 y `source-map-js` 1.2.2, dentro de los rangos de `package.json`.
- `indent` (sangría de las opciones de grupo) pasa de `Foods.jsx` y `FoodForm.jsx` a `src/utils/foodGroupTree.js`, para reusarla en el formulario de condiciones (T18).
- La fecha de nacimiento del formulario de paciente usa `DateInput` en lugar del `<input type="date">` del navegador (T17).

### Fixed

- `npm run lint` dentro del contenedor revisaba también `node_modules` (miles de avisos ajenos): oxlint se guía por `.gitignore`, que `.dockerignore` dejaba fuera de la imagen. Ahora entra.
- `todayInputValue()` (el tope de la fecha de nacimiento) usaba la fecha UTC, así que entre las 21 y las 24 en Argentina ya permitía elegir el día siguiente. Ahora usa la fecha local (T17).

## [0.0.1] - 2026-09-30

Incremento 1: tareas T1 a T8 y las de soporte (ver `docs/cierre-incremento-1.md` en el repo raíz).

### Added

- Página "no encontrada" (`src/pages/NotFound.jsx`) para cualquier ruta que no matchea, dentro del layout con sesión (ruta comodín `*` en `App.jsx`); sin sesión, redirige al login como el resto de las rutas protegidas.
- `max` (fecha de hoy en UTC, `todayInputValue()` en `src/utils/date.js`) en el selector de fecha de nacimiento del formulario de paciente: ayuda visual para no tipear una fecha futura, la validación real la hace el backend.
- Cliente HTTP único (`apiRequest` en `src/api/client.js`, T7): todas las llamadas al backend pasan por él y devuelven los datos o tiran un `ApiError` con `status`, `code`, `message`, `details` y `fields` (el mapa campo → mensaje de `details.fields`). Ningún fallo sale como error crudo de `fetch`: sin conexión da `NETWORK_ERROR` y una request que no responde en 15 s da `TIMEOUT`, ambos con un mensaje en castellano para mostrar. Una respuesta de error sin el formato de la API (por ejemplo, un 502 del proxy con HTML) da un mensaje genérico según el status. `src/api/auth.js` y `src/api/patients.js` quedan como una línea por endpoint.
- Aviso de sesión expirada en el login: si la sesión se cerró sola (token vencido o `401` del backend), el login muestra "Tu sesión expiró. Volvé a iniciar sesión." y, al volver a entrar, redirige a la pantalla donde estaba (`sessionExpired` en `AuthContext`).
- Errores de validación por campo en el login, debajo del input de email o contraseña, con el texto que devuelve el backend.
- Vitest (`npm test`) con tests del cliente HTTP (`src/api/client.test.js`): respuesta exitosa, sin conexión, timeout, `400` con campos, `401` con sesión (cierra sesión) y del login (no la cierra), y error no JSON.
- Estructura base con React + Vite (`src/App.jsx`, `src/layouts/MainLayout`).
- Páginas placeholder de Inicio y Pacientes.
- Pantalla de login (`src/pages/Login.jsx`) y su estilo asociado.
- Contexto de autenticación (`src/context/`) y cliente de API (`src/api/`) para llamar a `POST /auth/login` del backend y persistir la sesión.

### Changed

- Estilos migrados a Tailwind CSS v4 (T13), con el plugin `@tailwindcss/vite`. Los tokens del Figma (colores, tamaños de texto y sombra de card) están en el `@theme` de `src/index.css`. Layout, login, inicio, pacientes, ficha, formulario y 404 usan utilidades en el JSX y mantienen la misma funcionalidad. Componentes nuevos para lo que se repetía: `Button`, `Avatar`, `BackButton`, e `inputClass` exportado desde `FormField`. Decisión en `docs/decisiones/framework-de-estilos-tailwind.md` (repo de tooling).
- `color-scheme` fijo en `light`: la app no tiene diseño oscuro, y con `light dark` los inputs nativos salían oscuros si el sistema estaba en modo oscuro.
- `index.html`: `lang="es"` y título "NutrIA".
- Adaptado al formato de error del backend `{ error: { code, message, details? } }` (T7). Un `401` del login (credenciales inválidas) ya no se trata como sesión expirada.
- `MainLayout` y `App.jsx` ajustados para reflejar el estado de sesión y proteger las rutas internas.

### Fixed

- Datos del adulto responsable que quedaban tipeados en el formulario de paciente y se guardaban aunque la fecha de nacimiento hubiera pasado a ser de un adulto y la sección estuviera oculta. `formToPayload` (extraído a `src/pages/patientFormMapping.js`) ahora los manda vacíos en ese caso.
- Si la ficha de un paciente no cargaba en el formulario de edición (por ejemplo, un id inválido en la URL), el formulario se mostraba vacío y "Guardar paciente" seguía habilitado, permitiendo guardar sobre datos vacíos. Ahora se muestra el error y un botón para volver, sin formulario.

## Versiones

Cada incremento cerrado es una versión. Al cerrar el incremento en curso, el contenido de "Unreleased" pasa a una entrada `## [X.Y.Z] - AAAA-MM-DD` nueva, arriba de la anterior, y "Unreleased" queda vacío para lo que siga. Las versiones siguen el versionado semántico.
