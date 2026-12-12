import type { PluginDefaultTranslationsObject, PluginLanguage } from '../types'

/** The platform's panel strings in Spanish, key for key with `en.ts`. */
export const esTranslations: PluginDefaultTranslationsObject = {
  core: {
    'storage.imageNotCleaned':
      '{{name}} no es una imagen que el sitio pueda guardar sin lo que escribió su cámara, como el lugar donde se tomó. Guárdela como JPEG, PNG o WebP y súbala de nuevo.',
    'agents.updatedVia.description':
      'Cómo llegó el último guardado: REST es el panel o el sitio, MCP un agente de IA que actúa por la persona de «Actualizado por», local el propio servidor (una carga inicial, una importación, una tarea). Vacío en un guardado anterior a este registro.',
    'agents.updatedVia.label': 'Guardado por última vez mediante',
    'capabilities.assignRoles':
      'Conceder y terminar los roles de cualquier persona, en cualquier parte del sitio. Solo el rol de superusuario la incluye.',
    'capabilities.manage':
      'Cambiar o eliminar cualquier archivo de la biblioteca de medios, sin importar quién lo haya añadido. Un archivo lo comparten todas las páginas que lo muestran, así que esto corresponde al administrador de contenidos.',
    'capabilities.panel':
      'Entrar en el panel de administración. Abre la puerta y nada de lo que hay detrás: lo que aparece allí depende de las demás capacidades que se tengan.',
    'capabilities.removeAccounts':
      'Eliminar una cuenta desde el panel de administración. Cada persona cierra la suya desde la página de su cuenta. Ningún rol la incluye: es del superusuario.',
    'capabilities.runJobs':
      'Ejecutar a mano la cola de tareas. Las tareas hacen llamadas reales y facturadas; el programador las ejecuta con su secreto. Ningún rol la incluye: es del superusuario.',
    'capabilities.siteIdentity':
      'Cambiar la identidad del sitio: su nombre y descripción, su imagen para redes sociales y lo que se indica a los buscadores y a las vistas previas de enlaces.',
    'capabilities.upload':
      'Añadir un archivo a la biblioteca de medios. La incluye todo rol cuyo trabajo adjunta una imagen: la de una entrada, un producto, una sede o un evento.',
    'content.capabilities.manageAlbums':
      'Crear, cambiar y eliminar álbumes de fotos que no estén publicados; indicar quién puede ver un álbum o una foto; revisar cada foto e indicar quién aparece en ella; cambiar o eliminar cualquier foto. Leer todos los álbumes y fotos, publicados o no. Publicar un álbum, o cambiar o eliminar uno ya publicado, requiere además la capacidad de publicar.',
    'content.capabilities.manageHeaderAndFooter':
      'Cambiar la cabecera y el pie de página del sitio: sus menús, columnas y avisos.',
    'content.capabilities.manageForms':
      'Crear y eliminar formularios, indicar a quién avisa un formulario, y leer y eliminar lo que los visitantes enviaron a través de ellos.',
    'content.capabilities.updateLegalDocuments':
      'Cambiar el texto de los documentos legales (términos, privacidad y similares) que no estén publicados. No qué documentos existen. Publicar una nueva versión, lo que pide a cada miembro que vuelva a aceptarlos, o cambiar un documento ya publicado, requiere además la capacidad de publicar.',
    'content.capabilities.manageLegalDocuments':
      'Crear o eliminar un documento legal: un acto estructural con consecuencias de cumplimiento normativo, ya que las tiendas de aplicaciones y los procesadores de pago enlazan a ellos. Eliminar uno ya publicado, o crear uno ya publicado, requiere además la capacidad de publicar. Ningún rol la incluye: es del superusuario.',
    'content.capabilities.managePages':
      'Crear, cambiar y eliminar páginas que no estén publicadas, y leer una página o una entrada que aún no se ha publicado. Publicar una, o cambiar o eliminar una ya publicada, requiere además la capacidad de publicar.',
    'content.capabilities.addPhotos':
      'Añadir fotos a un álbum, y cambiar o eliminar las fotos que añadió su titular mientras esperan revisión. Leer todos los álbumes y fotos en el panel. Nunca revisa una foto, ni indica quién puede verla, ni publica un álbum.',
    'content.capabilities.managePosts':
      'Crear, cambiar y eliminar cualquier entrada que no esté publicada, la haya escrito quien la haya escrito, y leer una página o una entrada que aún no se ha publicado. Publicar una, o cambiar o eliminar una ya publicada, requiere además la capacidad de publicar.',
    'content.capabilities.publishContent':
      'Publicar y despublicar páginas, entradas, álbumes de fotos y documentos legales, y las biografías, lugares, instalaciones, hitos de la cronología y citas que se mantienen junto a ellas, y cambiar o eliminar lo ya publicado. Alcanza lo que su titular ya mantiene o escribe: todas las páginas para quien mantiene las páginas, cualquier entrada para quien mantiene todas, las propias para quien escribe, los álbumes para quien los mantiene, los documentos legales para quien mantiene su texto. Por sí sola no alcanza nada. Quien mantiene o escribe sin ella guarda borradores para que los publique quien la tiene.',
    'content.capabilities.manageRedirects':
      'Crear, cambiar y eliminar redirecciones de una dirección a otra.',
    'content.capabilities.reindexSearch':
      'Escribir el índice de búsqueda a mano. El sitio lo mantiene a medida que se publican los documentos. Ningún rol la incluye: es del superusuario.',
    'content.capabilities.manageTags':
      'Crear, cambiar y eliminar las etiquetas en las que se clasifican las entradas.',
    'content.capabilities.authorPosts':
      'Escribir entradas: crear una, y cambiar o eliminar las entradas en las que su titular figura como autor mientras no estén publicadas, y ninguna otra. Añadir una etiqueta o una categoría que necesite una entrada. Leer una página o una entrada que aún no se ha publicado. Publicar una requiere además la capacidad de publicar.',
    'content.roles.administrator.description':
      'Cada página, entrada, etiqueta, álbum, foto y archivo multimedia, los formularios y lo que los visitantes enviaron a través de ellos, las redirecciones, la cabecera, el pie de página, el texto de los documentos legales y la identidad del sitio. No puede gestionar cuentas ni asignar roles, ni crear o eliminar un documento legal.',
    'content.roles.administrator.label': 'Administrador de contenido',
    'content.roles.author.description':
      'Escribe entradas y sube archivos multimedia; cambia y elimina solo las entradas en las que figura, mientras son borradores, y añade una etiqueta o una categoría que necesite una entrada. No publica nada. Ni páginas, ni globales, ni entradas de otras personas.',
    'content.roles.author.label': 'Autor',
    'content.roles.editor.description':
      'Cada página, entrada, etiqueta, álbum, foto y archivo multimedia. No los formularios, las redirecciones, la cabecera y el pie de página ni los documentos legales. Para un sitio que separa la edición de la gestión del módulo de contenido; la mayoría asigna el administrador en su lugar.',
    'content.roles.editor.label': 'Editor',
    'content.roles.photographer.description':
      'Añade fotos a los álbumes, y cambia o elimina las suyas hasta que se revisan. Ve todos los álbumes y fotos en el panel, revisados o no. No revisa nada, no indica quién puede ver una foto y no publica nada.',
    'content.roles.photographer.label': 'Fotógrafo',
    'donation.capabilities.readDonations':
      'Leer todas las donaciones y todas las donaciones recurrentes, sin importar quién las hizo, con la nota interna al lado, y descargar el recibo de cualquier donación completada. Un donante lee las suyas sin esta capacidad.',
    'donation.capabilities.manageDonations':
      'Introducir una donación que llegó por cheque, en efectivo o por un servicio de pago, corregirla o eliminarla, indicar a qué sede va una donación, corregir el registro de una donación recurrente, confirmar una donación desde la bandeja de entrada de pagos y enviar el recibo de una donación.',
    'donation.roles.administrator.description':
      'Responde de las donaciones: todo lo que puede hacer el registrador de donaciones, y las entidades jurídicas cuyo nombre, número de identificación fiscal, dirección y firma imprimen los recibos y las cartas anuales.',
    'donation.roles.administrator.label': 'Administrador de donaciones',
    'donation.roles.recorder.description':
      'Introduce, corrige y elimina donaciones: lee todas las donaciones y donaciones recurrentes, introduce las que llegan fuera del procesador de tarjetas, las corrige, indica a qué sede va una donación, las confirma desde la bandeja de entrada de pagos y envía los recibos. No cambia las entidades jurídicas que imprime un recibo.',
    'donation.roles.recorder.label': 'Registrador de donaciones',
    'grants.chooseRole':
      'Elija un rol. La vista Roles indica qué puede hacer cada uno.',
    'grants.description':
      'Los roles que tiene esta cuenta. Un rol es un puesto declarado en el código; la vista Roles indica qué puede hacer cada uno. Solo un superusuario cambia esto, y una asignación pasada su fecha de fin no concede nada.',
    'grants.fixedOnceSaved':
      'No se puede cambiar una vez guardada: termine esta asignación y añada otra para cambiarla.',
    'grants.grant': 'Asignación {{number}}',
    'grants.locationsDescription':
      'Dónde rige el rol: se asigna por sede y no hace nada en otras.',
    'grants.noPanel': 'Sin panel de administración.',
    'grants.notDeclared': '{{role}} (no declarado)',
    'grants.notDeclaredDescription':
      'Este sitio no declara este rol; no concede nada.',
    'grants.noteDescription':
      'Por qué: “voluntario de recepción para la feria de otoño”.',
    'grants.opensPanel': 'Abre el panel de administración.',
    'grants.plural': 'Asignaciones',
    'grants.role': 'Rol',
    'grants.roleAndKey': '{{label}} ({{key}})',
    'grants.roleDescription':
      'Como <módulo>:<rol>, por ejemplo reservation:check-in. No se puede cambiar una vez guardada: termine esta asignación y añada otra para cambiarla.',
    'grants.singular': 'Asignación',
    'grants.twoFactorEnforced':
      'Pide la verificación en dos pasos: no concede nada hasta que su titular la active.',
    'grants.twoFactorNotEnforced':
      'Pide la verificación en dos pasos (no se exige aquí).',
    'grants.until': ' · hasta el {{day}}',
    'grants.untilDescription':
      'Cuándo termina la asignación. Se lee en cada comprobación, así que nadie tiene que acordarse de quitarla. Vacío significa hasta que se revoque.',
    'location.capabilities.manageActivities':
      'Crear y cambiar lo que se repite en cada sede: sus clases, reuniones y demás sesiones habituales, cuándo se celebran a lo largo del año, quién las dirige y cómo participar.',
    'location.capabilities.manageLegalEntities':
      'Crear y cambiar entidades legales: el nombre legal, el número de identificación fiscal, la dirección postal, la firma y el firmante que imprimen los recibos y las cartas de las sedes que las indican.',
    'location.capabilities.manageLocations':
      'Crear y cambiar los lugares desde los que opera la organización: nombre, dirección, teléfonos, lo que otros módulos guardan en una sede (sus ajustes de reservas, si allí se recogen los pedidos), a qué entidad legal pertenece y cuál es la sede principal.',
    'location.capabilities.updateTimeZones':
      'Corregir la zona horaria de una sede ya guardada: cada sesión de la sede, incluidas las pasadas, conserva su hora de reloj en la zona corregida. Ningún rol la incluye: es del superusuario.',
    'location.roles.administrator.description':
      'Gestiona los lugares desde los que opera la organización y las entidades legales a las que pertenecen: añade y cambia sedes y lo que se repite en cada una, marca la sede principal y registra el nombre, el número de identificación fiscal, la dirección y el firmante de cada entidad legal. No nombra a nadie para ningún puesto: los roles, y dónde rigen, los asigna el superusuario.',
    'location.roles.administrator.label': 'Administrador de sedes',
    'media.luminanceDescription':
      'Se mide automáticamente al subir el archivo. Determina el velo de contraste del texto sobre esta imagen.',
    'meta.contactEmailDescription':
      'Se usa como dirección de remitente (“from”) de los correos transaccionales.',
    'meta.defaultOgImageDescription':
      'Imagen de respaldo para compartir en redes sociales (Open Graph) en las páginas y entradas que no definen la suya.',
    'meta.siteDescriptionDescription':
      'Un lema o descripción breve que se usa como respaldo para los metadatos de las páginas y el manifiesto de la aplicación web. Se traduce automáticamente como el contenido ordinario.',
    'meta.siteNameDescription':
      'El nombre completo de la organización. Este campo se excluye a propósito de la traducción automática: escriba usted mismo una variante por idioma si quiere un nombre distinto en cada uno; si no, se usa en todas partes este valor del idioma predeterminado.',
    'meta.siteNameShortDescription':
      'Un nombre corto (p. ej., para la pestaña del navegador o la etiqueta del icono en la pantalla de inicio). Como el nombre del sitio, solo se traduce a mano.',
    'meta.siteTwitterHandleDescription':
      'P. ej., @SuOrg — se usa como usuario creador de la tarjeta de Twitter/X.',
    'nudges.done': 'Hecho',
    'nudges.progress': '{{done}} de {{total}} hechos',
    'nudges.requiredHeading': 'Requiere su atención',
    'nudges.stepsHeading': 'Configuración del sitio',
    'payment.capabilities.reconcilePayments':
      'Procesar la bandeja de entrada de pagos: leer lo que llegó fuera del procesador de tarjetas, importar la exportación de un banco, apartar una fila, mantener los datos guardados de un pagador y leer el id de cliente de Stripe de una cuenta. Asignar un pago a una donación, una reserva o un pedido requiere además la capacidad propia de ese módulo.',
    'payment.capabilities.managePaymentInstructions':
      'Indicar adónde envía la gente el dinero que no pasa por el procesador de tarjetas: a nombre de quién se extiende un cheque, la dirección o el enlace de un servicio de pago, los datos bancarios; y vincular la cuenta bancaria propia de la organización a la bandeja de entrada de pagos. Una dirección cambiada desvía el dinero, así que ningún rol la incluye: es del superusuario.',
    'payment.roles.bookkeeper.description':
      'Procesa la bandeja de entrada de pagos: lee lo que llegó por transferencia bancaria, cheque o un servicio de pago, importa la exportación del banco, aparta filas y mantiene los datos guardados de un pagador. Para asignar un pago a una donación, una reserva o un pedido necesita además el rol de ese módulo.',
    'payment.roles.bookkeeper.label': 'Contable',
    'policy.abandonedCheckoutDays':
      'Días que se conserva una compra que no se pagó',
    'policy.addressLookup': 'Búsqueda de direcciones (Google)',
    'policy.altText':
      'Descripciones de imágenes generadas por un modelo de visión',
    'policy.bankFeed': 'La conexión bancaria (Stripe Financial Connections)',
    'policy.bankFeedReadMinutes':
      'Minutos entre dos lecturas de la conexión bancaria',
    'policy.donations': 'Donativos',
    'policy.failedMailDays':
      'Días que se conserva un correo que no se pudo enviar',
    'policy.formSubmissionsKeptDays':
      'Días que conserva sus envíos el formulario que más tiempo los guarda, entre los formularios que los eliminan',
    'policy.formsKeptForever':
      'Un formulario que conserva sus envíos para siempre',
    'policy.machineTranslation':
      'Traducción automática de las páginas que escribe el personal',
    'policy.newsletters': 'Boletines',
    'policy.store': 'La tienda',
    'policy.stripe': 'Pagos con tarjeta (Stripe)',
    'policy.texts': 'Mensajes de texto',
    'policy.unfoundZelleBusinessDays':
      'Días hábiles antes de escribir por un Zelle informado que no se encuentra',
    'publication.capabilities.managePublicationFiles':
      'Añadir los archivos de una publicación y sustituirlos, y leer todos los archivos, restringidos o no. No eliminar ninguno.',
    'publication.capabilities.managePublications':
      'Crear, cambiar, publicar y eliminar publicaciones, sus entradas y las series que las agrupan, decir quién puede leer cada una, y leerlas todas, publicadas o no, restringidas o no.',
    'publication.capabilities.readRestrictedPublications':
      'Leer y descargar las publicaciones publicadas marcadas como restringidas. Por sí sola no actúa sobre nada: cada sitio la incluye en un rol propio para las personas a las que va dirigida una publicación restringida (el patronato, un comité).',
    'publication.capabilities.deletePublicationFiles':
      'Eliminar un archivo de una publicación. Un archivo es lo que los lectores descargaron y lo que es una edición; eliminarlo no es una tarea de limpieza. Ningún rol la incluye: es del superusuario.',
    'publication.roles.administrator.description':
      'Todo lo relativo a las publicaciones: las crea, cambia, publica y elimina, junto con sus entradas y series, dice quién puede leer cada una y gestiona sus archivos. Lee todas las publicaciones, restringidas o no.',
    'publication.roles.administrator.label': 'Administrador de publicaciones',
    'publication.roles.librarian.description':
      'Gestiona los archivos de las publicaciones: añade y sustituye los PDF y los libros electrónicos, y lee todos los archivos, restringidos o no. No cambia una publicación ni dice quién puede leerla.',
    'publication.roles.librarian.label': 'Bibliotecario',
    'reservation.capabilities.manageBookings':
      'Leer y cambiar cualquier inscripción o estancia: fuera de los plazos de autogestión, por encima del aforo con un motivo, avalar una inscripción, reservar para un invitado que aloja el personal, abrir una página de pago en nombre de otra persona.',
    'reservation.capabilities.confirmStays':
      'Confirmar una estancia en cualquier sede, sea o no coordinador allí.',
    'reservation.capabilities.coordinateEventsAt':
      'Registrar la llegada de las personas a los eventos de las sedes que nombra su asignación, y confirmar allí una inscripción por encima del aforo, desde la lista de espera o pendiente del personal. Los eventos de otras sedes no se muestran.',
    'reservation.capabilities.coordinateStaysAt':
      'Leer las estancias de las sedes que nombra su asignación, asignar sus habitaciones y confirmarlas. Las estancias de otras sedes no se muestran.',
    'reservation.capabilities.checkInGuestsAt':
      'Registrar la llegada de los invitados a los eventos de las sedes que nombra su asignación: ver quién está inscrito, marcar a las personas como llegadas, anotar el dinero cobrado al registrar la llegada, inscribir a quien llega sin inscripción, añadir un nombre a un grupo mientras haya sitio. Donde un evento nombra a su personal de registro de llegada, solo en los eventos que le nombran.',
    'reservation.capabilities.manageEvents':
      'Crear y cambiar eventos: sus sesiones, aforo, precios, exención y enlaces.',
    'reservation.capabilities.stayWithoutCharge':
      'Alojarse sin cargo: cada estancia que solicite no cuesta nada, para todo su grupo. Un coordinador aún la confirma.',
    'reservation.capabilities.manageStaySetup':
      'Configurar las estancias: tipos de estancia con sus precios y exenciones, habitaciones y calendarios.',
    'reservation.policy.appleWallet': 'Entradas en Apple Wallet',
    'reservation.policy.events': 'Inscripciones en eventos',
    'reservation.policy.googleWallet': 'Entradas en Google Wallet',
    'reservation.policy.hostedGuestContactDays':
      'Días tras el fin de una reserva en que se conservan los datos de contacto de un huésped',
    'reservation.policy.selfServiceHours':
      'Horas antes de una reserva hasta las que un invitado puede cambiarla o cancelarla',
    'reservation.policy.stays': 'Estancias',
    'reservation.roles.administrator.description':
      'Dirige los eventos y las estancias: todo lo que pueden hacer los roles de abajo salvo alojarse sin cargo, y configura eventos, tipos de estancia, habitaciones, precios y exenciones, y confirma una estancia en cualquier sede.',
    'reservation.roles.administrator.label': 'Administrador de reservas',
    'reservation.roles.bookings.description':
      'Gestiona las inscripciones y las estancias una vez que existen: lee y cambia cualquiera de ellas, por encima del aforo con un motivo, avala, reserva para un invitado que aloja el personal. No configura eventos ni precios, y confirma una estancia solo donde también tiene asignado Coordinador de estancias.',
    'reservation.roles.bookings.label': 'Gestión de reservas',
    'reservation.roles.check-in.description':
      'Registra desde el sitio la llegada de los invitados a los eventos de las sedes que nombra la asignación o, donde un evento nombra a su personal de registro de llegada, a los eventos que nombran a la persona: encuentra una inscripción, marca a las personas como llegadas, anota el dinero cobrado, inscribe a quien llega sin inscripción. Sin panel de administración, y no lee ninguna inscripción fuera del registro de llegada. Se asigna por sede; póngale una fecha de fin para un voluntario.',
    'reservation.roles.check-in.label': 'Recepción',
    'reservation.roles.event-coordinator.description':
      'Gestiona los eventos de las sedes que nombra la asignación: registra la llegada de las personas a ellos, ve sus inscripciones y ninguna otra, y confirma una por encima del aforo, desde la lista de espera o avalándola. Se asigna por sede.',
    'reservation.roles.event-coordinator.label': 'Coordinador de eventos',
    'reservation.roles.free-stay.description':
      'Se aloja en cualquier sede sin cargo: cada estancia que solicita esta cuenta no cuesta nada, para todo su grupo, y un coordinador aún la confirma. No forma parte de ningún otro rol; asígnelo junto a lo que ya tenga el personal o un voluntario, con una fecha de fin para un voluntario.',
    'reservation.roles.free-stay.label': 'Se aloja sin cargo',
    'reservation.roles.stay-coordinator.description':
      'Confirma las estancias de las sedes que nombra la asignación: ve esas estancias y ninguna otra, asigna una habitación, confirma o rechaza. Se asigna por sede.',
    'reservation.roles.stay-coordinator.label': 'Coordinador de estancias',
    'roleWords.superuser.description':
      'Todo, en todos los módulos, y el único rol que concede o termina los roles de cualquier persona. Nunca se concede desde el panel: desde una terminal con `payload users:grant-role`, o mediante BOOTSTRAP_ADMIN_EMAILS. Resérvelo a las una o dos personas que gestionan el sitio.',
    'roleWords.superuser.label': 'Superusuario',
    'roles.bootReportClean': 'El informe de arranque no tiene avisos.',
    'roles.dashboardHeading': 'Lo que viene a hacer aquí',
    'roles.everyCapability': 'Todas las capacidades, de todos los módulos.',
    'roles.everyRole': 'Todos los roles de este sitio',
    'roles.denyByDefaultHeading':
      'Lo que cambiaría el acceso denegado por defecto',
    'roles.denyByDefaultIn': 'El acceso denegado por defecto está en el modo',
    'roles.denyByDefaultMode': 'actualmente.',
    'roles.denyByDefaultReport':
      'Desde que se inició este servidor, en modo report: operaciones que el propio acceso de una colección permitió y que el acceso denegado por defecto rechazaría.',
    'roles.forPanelPeople':
      'Esta vista es para quienes trabajan en el panel de administración.',
    'roles.fromRoles': 'Según los roles que tiene su cuenta.',
    'roles.grantsEnding':
      'Asignaciones que terminan en los próximos {{days}} días:',
    'roles.heldBy': 'Asignado a:',
    'roles.holdsNoRole': 'Su cuenta no tiene ningún rol en este sitio.',
    'roles.intro':
      'Un rol es un puesto declarado en el código: un conjunto de capacidades, que son lo que piden las comprobaciones del sitio. Esta página se lee de esas declaraciones, así que dice lo que el sitio hace. Aquí no se puede cambiar nada: lo que concede un rol se cambia en el código, y quién lo tiene en su cuenta lo decide un superusuario.',
    'roles.nobody': 'nadie',
    'roles.none': 'ninguna.',
    'roles.notDeclared': '(no declarada)',
    'roles.notInForce': '{{roles}}: aún sin efecto.',
    'roles.roles': 'Roles',
    'roles.saysWhat': 'indican qué puede hacer cada uno.',
    'roles.siteState': 'El estado del sitio',
    'roles.tagAudience': 'un público: {{label}}',
    'roles.tagFromShell': 'solo se concede desde una terminal',
    'roles.tagNoPanel': 'sin panel de administración',
    'roles.tagNotEnforced': ' (no se exige aquí)',
    'roles.tagOff': 'desactivado: incluido, pero no se ofrece',
    'roles.tagOn': 'activado',
    'roles.tagPanel': 'abre el panel de administración',
    'roles.tagTwoFactor': 'pide la verificación en dos pasos',
    'roles.twoFactorEnforced':
      'Un rol que pide la verificación en dos pasos no concede nada hasta que su titular la haya activado.',
    'roles.twoFactorNotEnforced':
      'La verificación en dos pasos no se exige en este sitio: un rol que la pide funciona sin ella.',
    'roles.untilDay': ' (hasta el {{day}})',
    'roles.waitingOne':
      'Este rol pide la verificación en dos pasos y su cuenta no la ha activado. Actívela desde la página de seguridad de su cuenta en el sitio y vuelva aquí.',
    'roles.waitingMany':
      'Estos roles piden la verificación en dos pasos y su cuenta no la ha activado. Actívela desde la página de seguridad de su cuenta en el sitio y vuelva aquí.',
    'roles.whereItWorks': 'Dónde funciona:',
    'roles.yoursUntil': 'Lo tiene hasta el',
    'store.capabilities.manageProducts':
      'Crear, cambiar, publicar y eliminar productos, sus variantes y opciones, precios, imágenes y las categorías y colecciones que los agrupan, y leer un producto que aún no está publicado.',
    'store.capabilities.manageStoreSettings':
      'Gestionar los cupones; eliminar un pedido, y leer y corregir los carritos y los registros de pago de los clientes. Las tarifas de envío y de impuestos se fijan en la configuración del sitio.',
    'store.capabilities.manageOrders':
      'Leer todos los pedidos y lo que se pagó por ellos, marcar uno como enviado o recogido, registrar un pago cobrado al recogerlo y saldar un pedido desde la bandeja de entrada de pagos. Un cliente lee y cancela los suyos sin ella.',
    'store.capabilities.manageInventory':
      'Cambiar cuántas unidades de un producto o de una variante tiene cada sede, y nada más de él; leer un producto que aún no está publicado.',
    'store.roles.administrator.description':
      'Responde de la tienda: todo lo que pueden hacer el responsable de catálogo y la preparación de pedidos, además de los cupones, los carritos de los clientes y la eliminación de un pedido.',
    'store.roles.administrator.label': 'Administrador de la tienda',
    'store.roles.fulfillment.description':
      'Procesa los pedidos de todas las sedes: lee cada uno, lo marca como enviado o recogido, registra un pago cobrado en la recogida y salda un pedido desde la bandeja de entrada de pagos. No cambia productos, precios ni cupones.',
    'store.roles.fulfillment.label': 'Preparación de pedidos',
    'store.roles.merchandiser.description':
      'Mantiene lo que vende la tienda: productos, variantes, precios, imágenes, las categorías y colecciones que los agrupan y las existencias. No lee ningún pedido ni ningún cliente.',
    'store.roles.merchandiser.label': 'Responsable de catálogo',
    'store.roles.inventory-manager.description':
      'Gestiona las existencias de cada sede, y nada más de un producto. No lee ningún pedido ni ningún cliente.',
    'store.roles.inventory-manager.label': 'Gestor de inventario',
    'subscription.capabilities.readIssues':
      'Leer qué se envió, a quién y cuándo; ver qué haría volver a enviar un documento; y retirar una edición programada que aún no ha salido.',
    'subscription.capabilities.manageIssueRecords':
      'Escribir o eliminar a mano el registro de una edición, y leer los tokens de confirmación y de baja de un suscriptor. El módulo escribe las ediciones por sí mismo, y eliminar una ya enviada destruye el registro de qué se envió a quién. Ningún rol la incluye: es del superusuario.',
    'subscription.capabilities.resendIssues':
      'Volver a enviar un documento publicado a todos los suscriptores de sus etiquetas, dejando constancia del motivo. Quien redacta no es por eso quien pulsa enviar.',
    'subscription.capabilities.manageSubscribers':
      'Leer la lista de suscriptores y la lista de exclusión de envíos, añadir una dirección a cualquiera de las dos, corregir una fila y eliminar un suscriptor. No quitar una dirección de la lista de exclusión: eso enviaría correo a alguien que pidió silencio.',
    'subscription.capabilities.removeSuppressions':
      'Quitar o cambiar una entrada de la lista de exclusión de envíos, lo que puede permitir volver a escribir a una dirección después de que pidiera silencio, rebotara o fuera suprimida. Ningún rol la incluye: es del superusuario.',
    'subscription.events.remindDaysBefore':
      'Días antes del evento para recordar a los suscriptores',
    'subscription.events.remindDaysBeforeDescription':
      'Envía el evento de nuevo a los suscriptores de sus etiquetas que no se han inscrito, esta cantidad de días antes de que empiece. Déjelo vacío para no enviar ningún recordatorio.',
    'subscription.roles.administrator.description':
      'Responde de lo que se envía por correo: todo lo que puede hacer el gestor de listas, y además vuelve a enviar un documento publicado. No quita direcciones de la lista de exclusión de envíos.',
    'subscription.roles.administrator.label': 'Administrador de suscripciones',
    'subscription.roles.list-manager.description':
      'Lee qué se envió y a quién, gestiona la lista de exclusión de envíos, previsualiza un segundo envío y retira una edición programada. No vuelve a enviar nada.',
    'subscription.roles.list-manager.label': 'Gestor de listas',
    'users.preferences': 'Preferencias',
    'users.publicIdDescription':
      'Referencia externa derivada por el sistema. No se garantiza que sea única. Nunca es editable.',
    'users.themeDescription':
      'Qué tema prefiere: sistema, claro u oscuro. Nunca se establece por defecto al registrarse.',
    'profile.capabilities.create':
      'Crear una cuenta para una persona que no tiene, después de buscarla: un cheque de un donante nuevo, un huésped que reservó por teléfono. La dirección de correo indicada queda sin verificar hasta que su titular inicie sesión con ella, y se rechaza una que ya tenga cualquier cuenta. Una segunda cuenta para una misma persona es difícil de deshacer; por eso pocos tienen esta capacidad.',
    'profile.capabilities.updateUsers':
      'Corregir la ficha de otra persona cuando lo pide: su nombre, cómo dirigirse a ella, idioma y zona horaria, fecha de nacimiento, relaciones, direcciones y números de teléfono. Un número cambiado así queda sin verificar hasta que su titular lo verifique. No sus direcciones de correo, ni nada más que demuestre quién es.',
    'profile.capabilities.eraseUsers':
      'Suprimir para siempre la cuenta de una persona. Ningún rol la incluye: es del superusuario.',
    'profile.capabilities.find':
      'Buscar a una persona con cuenta, para asociarle un registro o ver de quién es: su nombre, su dirección de correo y su teléfono principal, y nada más de su ficha.',
    'profile.capabilities.manageCredentials':
      'Cambiar lo que demuestra quién es una persona y cómo inicia sesión: las direcciones de correo y su verificación, un teléfono verificado por otra vía, la configuración de la verificación en dos pasos, la aceptación de los términos, la restricción por edad y las fechas en que una cuenta se convirtió en conmemorativa, se suprimió o se pidió su eliminación; leer los registros de inicio de sesión. Ningún rol la incluye: es del superusuario.',
    'profile.capabilities.manageUserRecords':
      'Eliminar una nota o un documento, cambiar la nota de un colega y depurar las solicitudes de fusión.',
    'profile.capabilities.memorializeUsers':
      'Convertir en conmemorativa la cuenta de alguien que ha fallecido. Ningún rol la incluye: es del superusuario.',
    'profile.capabilities.mergeUsers':
      'Iniciar la fusión de dos cuentas que son la misma persona, llevarla a cabo cuando ambos buzones lo hayan confirmado y cancelar una solicitud que ha caducado.',
    'profile.capabilities.readUsers':
      'Leer la ficha completa de una persona: cómo contactarla, sus direcciones, fechas y relaciones, y lo que ha pasado con la cuenta. No quién tiene qué rol, que solo lee el superusuario.',
    'profile.capabilities.reassignUserRecords':
      'Trasladar los registros de una persona a otra cuenta. Ningún rol la incluye: es del superusuario.',
    'profile.capabilities.writeUserRecords':
      'Escribir notas sobre una persona y subir documentos para ella, leer todas las notas, documentos y entradas del diario, y reenviar un correo de verificación que nunca llegó.',
    'profile.roles.administrator.description':
      'Responde del registro de personas: todo lo que puede hacer el registrador, y además crea una cuenta para una persona que no tiene, elimina una nota o un documento, cambia la nota de un colega y depura las solicitudes de fusión. No suprime ni convierte en conmemorativa una cuenta, no traslada registros entre cuentas ni concede roles: eso es del superusuario.',
    'profile.roles.administrator.label': 'Administrador de personas',
    'profile.roles.registrar.description':
      'Gestiona el registro de personas: lee la ficha de una persona y la corrige cuando lo pide, escribe notas y sube documentos para ella, lee el diario de lo que ha pasado con una cuenta, fusiona dos cuentas que son una misma persona y reenvía un correo de verificación. No crea cuentas para nadie: eso es del administrador de personas.',
    'profile.roles.registrar.label': 'Registrador',
    'profile.policy.accountRecoveryDays':
      'Días en que se puede reabrir una cuenta cerrada',
    'profile.policy.ageOfMajority': 'Mayoría de edad, en años',
    'profile.policy.appleSignIn': 'Iniciar sesión con Apple',
    'profile.policy.birthdate':
      'Se pide una fecha de nacimiento, guardada cifrada',
    'profile.policy.closedAccountsErased':
      'Una cuenta cerrada se suprime al terminar su plazo de recuperación',
    'profile.policy.erasureWarningDays':
      'Días antes de la supresión en que se avisa a una cuenta cerrada',
    'profile.policy.firstNameRequired': 'Se pide un nombre al registrarse',
    'profile.policy.googleSignIn': 'Iniciar sesión con Google',
    'profile.policy.gravatar': 'Fotos de perfil de Gravatar',
    'profile.policy.knownBrowserDays':
      'Días que un navegador sigue reconocido tras un inicio de sesión',
    'profile.policy.lastSignInMethodDays':
      'Días que se recuerda el último método de inicio de sesión',
    'profile.policy.minimumAge': 'Edad mínima para tener una cuenta, en años',
    'profile.policy.sessionDays': 'Días que dura una sesión',
    'profile.policy.trustedDeviceDays':
      'Días que un dispositivo de confianza omite el segundo factor',
    'profile.policy.tiers':
      'La posición de una persona en la organización (un nivel como voluntario), registrada por el personal',
    'profile.policy.turnstile':
      'Protección contra spam en el registro (Cloudflare Turnstile)',
  },
}

/** Spanish as one of Payload's languages, for the map in `../index.ts`. */
export const es: PluginLanguage = {
  dateFNSKey: 'es',
  translations: esTranslations,
}
