// Translations (English, Portuguese, Spanish) without a library.
// The language comes from the saved choice, else the browser, else English.
// t('key', { name, n }) fills {placeholders}; entries with { one, other } pick by n.

export const LANGS = [
  { code: 'en', label: 'English', html: 'en' },
  { code: 'pt', label: 'Português', html: 'pt-BR' },
  { code: 'es', label: 'Español', html: 'es' },
];

const DICT = {
  en: {
    'meta.title': 'HomeLoci: Your home, as a memory palace',
    slogan: 'Your home, as a memory palace.',
    lede: 'Remember where things are by placing them in rooms you already know.',
    'places.title': 'Your places',
    'places.new': 'New place',
    'places.newHint': 'Office, family house…',
    'places.tapToStart': 'Tap to start',
    'places.untitled': 'Untitled',
    'why.title': 'Why HomeLoci?',
    'why.1': '🧠 The method of loci: memory works best by place.',
    'why.2': '🔎 Search lights up the exact shelf and box.',
    'why.3': '📱 Tap an NFC tag on a box to see what\'s inside.',
    'dialog.title': 'New place',
    'dialog.name': 'Name',
    'dialog.namePlaceholder': 'Mom\'s house',
    'dialog.kind': 'Kind',
    'dialog.create': 'Create',
    'dialog.cantSave': 'This browser is not letting HomeLoci save.',
    language: 'Language',
    spaces: { one: '{n} space', other: '{n} spaces' },
    pieces: { one: '{n} piece', other: '{n} pieces' },
    myHome: 'My home',

    'bar.walls': 'Walls',
    'bar.wallsTitle': 'Show all walls at full height',
    'bar.center': '⌂ Center',
    'bar.centerTitle': 'Show the whole home (or double-tap the background)',
    'bar.rooms': 'Rooms',
    'bar.homeTitle': 'All places',
    addSpace: 'Add space',
    close: 'Close',
    loading: 'Loading…',
    cancel: 'Cancel',
    save: 'Save',
    edit: 'Edit',
    done: 'Done',
    add: 'Add',
    more: 'More',

    'toast.overlapSpot': 'That spot overlaps “{name}”.',
    'toast.saveFailed': 'Could not save in this browser. Changes will be lost when you close the page.',
    'toast.noStorage': 'This browser is not letting HomeLoci save. Changes will be lost when you close the page.',
    'toast.unreadable': 'Your saved home could not be read, so this is a new one.',
    'toast.tapHint': 'Tap a piece of furniture to see what is inside',
    'toast.badFile': 'That file is not a HomeLoci home.',
    'toast.sampleFailed': 'Could not load the sample home.',
    'toast.dragSpace': 'Drag the space. It snaps to the edges of the others.',
    'toast.dragFurniture': 'Drag it on the floor. It snaps to the walls.',
    'toast.sizeOverlap': 'With that size it overlaps “{name}”.',

    'marker.title': 'Add a space to the {side} of {name}',
    'side.north': 'north', 'side.east': 'east', 'side.south': 'south', 'side.west': 'west',

    'house.welcomeBefore': 'Tap a ',
    'house.welcomeAfter': ' to add the next space.',
    'house.spaces': 'Spaces',
    'house.addSpace': '+ Add space',
    'house.addEntrance': '+ Add the entrance',
    'house.allPlaces': '← All places',
    'house.export': 'Export',
    'house.import': 'Import',
    'house.loadSample': 'Load the sample home',
    'house.startOver': 'Start over',
    'house.deletePlace': 'Delete this place',

    'room.furniture': 'Furniture',
    'room.noBoxesYet': 'No boxes yet',
    'room.empty': 'Nothing here yet. Add the furniture where you keep things.',
    'room.addFurniture': '+ Add furniture',
    'room.move': 'Move space',
    'room.addNext': '+ Add a space next to this one',

    'furn.high': '{h} m high',
    'furn.boxes': 'Boxes',
    'furn.noBoxes': 'No boxes here yet.',
    'furn.move': 'Move',
    'furn.rotate': 'Rotate ↻',

    'addSpace.what': 'What kind of space?',
    'addSpace.crumb': 'Add space',
    'addSpace.firstHint': 'This is your first space. You will add the others next to it.',
    'addSpace.nextTo': 'Next to',
    'addSpace.side': 'Which side',
    'addSpace.sideHint': 'The green preview shows where it goes.',
    'addSpace.align': 'Alignment',
    'addSpace.door': 'Add a door between them',
    'addSpace.overlaps': 'Overlaps “{name}”. Try another side or size.',
    'align.start': 'Start', 'align.center': 'Middle', 'align.end': 'End',

    'form.name': 'Name',
    'form.notes': 'Notes',
    'form.width': 'Width (m)',
    'form.depth': 'Depth (m)',
    'form.height': 'Height (m)',
    'form.floor': 'Floor',
    'form.floorColor': 'Floor color',
    'form.outdoor': 'Outdoor space (no walls)',
    'form.doors': 'Doors',
    'form.doorsHint': 'Measured from the north or west end of the wall. A door also opens the wall of the space next to it.',
    'form.wall': 'Wall',
    'form.fromCorner': 'From corner',
    'form.doorWidth': 'Width',
    'form.removeDoor': 'Remove door',
    'form.addDoor': '+ Add door',
    'form.deleteSpace': 'Delete this space',
    'form.editTitle': 'Edit {name}',
    'form.shape': 'Shape',
    'form.color': 'Color',
    'form.elevation': 'Off the floor (m)',
    'form.facing': 'Facing',
    'form.facingHint': 'Facing 0° is toward the bottom of the floor plan. Rotate ↻ does the same a quarter turn at a time.',
    'form.deleteFurniture': 'Delete this furniture',
    'form.editPlace': 'Edit place',
    'form.kind': 'Kind',
    'form.ceiling': 'Ceiling height (m)',
    'addFurniture.what': 'What do you want to add?',
    'addFurniture.crumb': 'Add furniture',

    'confirm.deleteSpace': 'Delete “{name}”? This can\'t be undone.',
    'confirm.deleteSpaceWith': {
      one: 'Delete “{name}” and its piece of furniture? This can\'t be undone.',
      other: 'Delete “{name}” and its {n} pieces of furniture? This can\'t be undone.',
    },
    'confirm.deleteFurniture': 'Delete “{name}”? This can\'t be undone.',
    'confirm.replaceFile': 'Replace “{name}” with the spaces from the file? What is here now will be lost.',
    'confirm.startOver': 'Delete all spaces and furniture and start again from just the entrance? This can\'t be undone. Use Export first if you want a backup.',
    'confirm.deletePlace': 'Delete “{name}” with all its spaces and furniture? This can\'t be undone.',
    'confirm.replaceSample': 'Replace “{name}” with the sample home? What is here now will be lost.',

    'floor.wood': 'Wood', 'floor.tile': 'Tile', 'floor.carpet': 'Carpet',
    'floor.stone': 'Stone', 'floor.grass': 'Grass', 'floor.plain': 'Plain',
    'shape.box': 'Cabinet', 'shape.round': 'Round', 'shape.table': 'Table', 'shape.shelf': 'Shelf',
    'shape.bed': 'Bed', 'shape.sofa': 'Sofa', 'shape.plant': 'Plant', 'shape.rug': 'Rug',

    'space.entrance': 'Entrance', 'space.living': 'Living room', 'space.bedroom': 'Bedroom',
    'space.kitchen': 'Kitchen', 'space.bathroom': 'Bathroom', 'space.hallway': 'Hallway',
    'space.dining': 'Dining room', 'space.office': 'Office', 'space.laundry': 'Laundry',
    'space.storage': 'Storage room', 'space.garage': 'Garage', 'space.leisure': 'Leisure area',
    'space.balcony': 'Balcony', 'space.room': 'Other space',

    'preset.wardrobe': 'Wardrobe', 'preset.cabinet': 'Cabinet', 'preset.drawers': 'Chest of drawers',
    'preset.bookshelf': 'Bookshelf', 'preset.shelving': 'Shelving', 'preset.counter': 'Counter',
    'preset.fridge': 'Fridge', 'preset.table': 'Table', 'preset.desk': 'Desk',
    'preset.round-table': 'Round table', 'preset.bed': 'Double bed', 'preset.single-bed': 'Single bed',
    'preset.sofa': 'Sofa', 'preset.plant': 'Plant', 'preset.rug': 'Rug', 'preset.other': 'Other',

    'place.home': 'Home', 'place.office': 'Office', 'place.family': 'Family house',
    'place.vacation': 'Vacation house', 'place.storage': 'Storage unit', 'place.other': 'Other',
  },

  pt: {
    'meta.title': 'HomeLoci: Sua casa, como um palácio da memória',
    slogan: 'Sua casa, como um palácio da memória.',
    lede: 'Lembre onde cada coisa está guardando-a em cômodos que você já conhece.',
    'places.title': 'Seus lugares',
    'places.new': 'Novo lugar',
    'places.newHint': 'Escritório, casa da família…',
    'places.tapToStart': 'Toque para começar',
    'places.untitled': 'Sem nome',
    'why.title': 'Por que HomeLoci?',
    'why.1': '🧠 O método de loci: a memória funciona melhor por lugar.',
    'why.2': '🔎 A busca acende a prateleira e a caixa exatas.',
    'why.3': '📱 Encoste o celular na tag NFC da caixa para ver o que tem dentro.',
    'dialog.title': 'Novo lugar',
    'dialog.name': 'Nome',
    'dialog.namePlaceholder': 'Casa da mãe',
    'dialog.kind': 'Tipo',
    'dialog.create': 'Criar',
    'dialog.cantSave': 'Este navegador não está deixando o HomeLoci salvar.',
    language: 'Idioma',
    spaces: { one: '{n} espaço', other: '{n} espaços' },
    pieces: { one: '{n} móvel', other: '{n} móveis' },
    myHome: 'Minha casa',

    'bar.walls': 'Paredes',
    'bar.wallsTitle': 'Mostrar todas as paredes inteiras',
    'bar.center': '⌂ Centralizar',
    'bar.centerTitle': 'Mostrar a casa inteira (ou toque duas vezes no fundo)',
    'bar.rooms': 'Cômodos',
    'bar.homeTitle': 'Todos os lugares',
    addSpace: 'Adicionar espaço',
    close: 'Fechar',
    loading: 'Carregando…',
    cancel: 'Cancelar',
    save: 'Salvar',
    edit: 'Editar',
    done: 'Pronto',
    add: 'Adicionar',
    more: 'Mais',

    'toast.overlapSpot': 'Esse lugar fica em cima de “{name}”.',
    'toast.saveFailed': 'Não deu para salvar neste navegador. As mudanças vão se perder ao fechar a página.',
    'toast.noStorage': 'Este navegador não está deixando o HomeLoci salvar. As mudanças vão se perder ao fechar a página.',
    'toast.unreadable': 'Não deu para ler a casa salva, então esta é uma nova.',
    'toast.tapHint': 'Toque num móvel para ver o que tem dentro',
    'toast.badFile': 'Esse arquivo não é uma casa do HomeLoci.',
    'toast.sampleFailed': 'Não deu para carregar a casa de exemplo.',
    'toast.dragSpace': 'Arraste o espaço. Ele gruda na borda dos outros.',
    'toast.dragFurniture': 'Arraste pelo chão. Ele gruda nas paredes.',
    'toast.sizeOverlap': 'Com esse tamanho ele fica em cima de “{name}”.',

    'marker.title': 'Adicionar um espaço ao {side} de {name}',
    'side.north': 'norte', 'side.east': 'leste', 'side.south': 'sul', 'side.west': 'oeste',

    'house.welcomeBefore': 'Toque num ',
    'house.welcomeAfter': ' para adicionar o próximo espaço.',
    'house.spaces': 'Espaços',
    'house.addSpace': '+ Adicionar espaço',
    'house.addEntrance': '+ Adicionar a entrada',
    'house.allPlaces': '← Todos os lugares',
    'house.export': 'Exportar',
    'house.import': 'Importar',
    'house.loadSample': 'Carregar a casa de exemplo',
    'house.startOver': 'Começar de novo',
    'house.deletePlace': 'Apagar este lugar',

    'room.furniture': 'Móveis',
    'room.noBoxesYet': 'Nenhuma caixa ainda',
    'room.empty': 'Nada aqui ainda. Adicione os móveis onde você guarda as coisas.',
    'room.addFurniture': '+ Adicionar móvel',
    'room.move': 'Mover espaço',
    'room.addNext': '+ Adicionar um espaço ao lado deste',

    'furn.high': '{h} m de altura',
    'furn.boxes': 'Caixas',
    'furn.noBoxes': 'Nenhuma caixa aqui ainda.',
    'furn.move': 'Mover',
    'furn.rotate': 'Girar ↻',

    'addSpace.what': 'Que tipo de espaço?',
    'addSpace.crumb': 'Adicionar espaço',
    'addSpace.firstHint': 'Este é o seu primeiro espaço. Os outros você adiciona ao lado dele.',
    'addSpace.nextTo': 'Ao lado de',
    'addSpace.side': 'Qual lado',
    'addSpace.sideHint': 'A prévia verde mostra onde ele vai ficar.',
    'addSpace.align': 'Alinhamento',
    'addSpace.door': 'Criar uma porta entre os dois',
    'addSpace.overlaps': 'Fica em cima de “{name}”. Tente outro lado ou tamanho.',
    'align.start': 'Início', 'align.center': 'Meio', 'align.end': 'Fim',

    'form.name': 'Nome',
    'form.notes': 'Notas',
    'form.width': 'Largura (m)',
    'form.depth': 'Profundidade (m)',
    'form.height': 'Altura (m)',
    'form.floor': 'Piso',
    'form.floorColor': 'Cor do piso',
    'form.outdoor': 'Espaço externo (sem paredes)',
    'form.doors': 'Portas',
    'form.doorsHint': 'Medido a partir da ponta norte ou oeste da parede. A porta também abre a parede do espaço ao lado.',
    'form.wall': 'Parede',
    'form.fromCorner': 'Do canto',
    'form.doorWidth': 'Largura',
    'form.removeDoor': 'Remover porta',
    'form.addDoor': '+ Adicionar porta',
    'form.deleteSpace': 'Apagar este espaço',
    'form.editTitle': 'Editar {name}',
    'form.shape': 'Formato',
    'form.color': 'Cor',
    'form.elevation': 'Altura do chão (m)',
    'form.facing': 'Frente para',
    'form.facingHint': 'Com 0° a frente aponta para baixo na planta. Girar ↻ faz o mesmo, um quarto de volta por vez.',
    'form.deleteFurniture': 'Apagar este móvel',
    'form.editPlace': 'Editar lugar',
    'form.kind': 'Tipo',
    'form.ceiling': 'Pé-direito (m)',
    'addFurniture.what': 'O que você quer adicionar?',
    'addFurniture.crumb': 'Adicionar móvel',

    'confirm.deleteSpace': 'Apagar “{name}”? Não dá para desfazer.',
    'confirm.deleteSpaceWith': {
      one: 'Apagar “{name}” e o móvel dele? Não dá para desfazer.',
      other: 'Apagar “{name}” e os {n} móveis dele? Não dá para desfazer.',
    },
    'confirm.deleteFurniture': 'Apagar “{name}”? Não dá para desfazer.',
    'confirm.replaceFile': 'Trocar “{name}” pelos espaços do arquivo? O que está aqui agora vai se perder.',
    'confirm.startOver': 'Apagar todos os espaços e móveis e recomeçar só com a entrada? Não dá para desfazer. Use Exportar antes se quiser um backup.',
    'confirm.deletePlace': 'Apagar “{name}” com todos os espaços e móveis? Não dá para desfazer.',
    'confirm.replaceSample': 'Trocar “{name}” pela casa de exemplo? O que está aqui agora vai se perder.',

    'floor.wood': 'Madeira', 'floor.tile': 'Cerâmica', 'floor.carpet': 'Carpete',
    'floor.stone': 'Pedra', 'floor.grass': 'Grama', 'floor.plain': 'Liso',
    'shape.box': 'Armário', 'shape.round': 'Redondo', 'shape.table': 'Mesa', 'shape.shelf': 'Estante',
    'shape.bed': 'Cama', 'shape.sofa': 'Sofá', 'shape.plant': 'Planta', 'shape.rug': 'Tapete',

    'space.entrance': 'Entrada', 'space.living': 'Sala', 'space.bedroom': 'Quarto',
    'space.kitchen': 'Cozinha', 'space.bathroom': 'Banheiro', 'space.hallway': 'Corredor',
    'space.dining': 'Sala de jantar', 'space.office': 'Escritório', 'space.laundry': 'Lavanderia',
    'space.storage': 'Depósito', 'space.garage': 'Garagem', 'space.leisure': 'Área de lazer',
    'space.balcony': 'Varanda', 'space.room': 'Outro espaço',

    'preset.wardrobe': 'Guarda-roupa', 'preset.cabinet': 'Armário', 'preset.drawers': 'Cômoda',
    'preset.bookshelf': 'Estante de livros', 'preset.shelving': 'Prateleira', 'preset.counter': 'Bancada',
    'preset.fridge': 'Geladeira', 'preset.table': 'Mesa', 'preset.desk': 'Escrivaninha',
    'preset.round-table': 'Mesa redonda', 'preset.bed': 'Cama de casal', 'preset.single-bed': 'Cama de solteiro',
    'preset.sofa': 'Sofá', 'preset.plant': 'Planta', 'preset.rug': 'Tapete', 'preset.other': 'Outro',

    'place.home': 'Casa', 'place.office': 'Escritório', 'place.family': 'Casa da família',
    'place.vacation': 'Casa de férias', 'place.storage': 'Depósito', 'place.other': 'Outro',
  },

  es: {
    'meta.title': 'HomeLoci: Tu casa, como un palacio de la memoria',
    slogan: 'Tu casa, como un palacio de la memoria.',
    lede: 'Recuerda dónde está cada cosa colocándola en habitaciones que ya conoces.',
    'places.title': 'Tus lugares',
    'places.new': 'Nuevo lugar',
    'places.newHint': 'Oficina, casa familiar…',
    'places.tapToStart': 'Toca para empezar',
    'places.untitled': 'Sin nombre',
    'why.title': '¿Por qué HomeLoci?',
    'why.1': '🧠 El método de loci: la memoria funciona mejor por lugares.',
    'why.2': '🔎 La búsqueda ilumina el estante y la caja exactos.',
    'why.3': '📱 Acerca el móvil a la etiqueta NFC de una caja para ver qué hay dentro.',
    'dialog.title': 'Nuevo lugar',
    'dialog.name': 'Nombre',
    'dialog.namePlaceholder': 'Casa de mamá',
    'dialog.kind': 'Tipo',
    'dialog.create': 'Crear',
    'dialog.cantSave': 'Este navegador no deja que HomeLoci guarde.',
    language: 'Idioma',
    spaces: { one: '{n} espacio', other: '{n} espacios' },
    pieces: { one: '{n} mueble', other: '{n} muebles' },
    myHome: 'Mi casa',

    'bar.walls': 'Paredes',
    'bar.wallsTitle': 'Mostrar todas las paredes completas',
    'bar.center': '⌂ Centrar',
    'bar.centerTitle': 'Mostrar toda la casa (o toca dos veces el fondo)',
    'bar.rooms': 'Espacios',
    'bar.homeTitle': 'Todos los lugares',
    addSpace: 'Añadir espacio',
    close: 'Cerrar',
    loading: 'Cargando…',
    cancel: 'Cancelar',
    save: 'Guardar',
    edit: 'Editar',
    done: 'Listo',
    add: 'Añadir',
    more: 'Más',

    'toast.overlapSpot': 'Ese sitio se superpone con “{name}”.',
    'toast.saveFailed': 'No se pudo guardar en este navegador. Los cambios se perderán al cerrar la página.',
    'toast.noStorage': 'Este navegador no deja que HomeLoci guarde. Los cambios se perderán al cerrar la página.',
    'toast.unreadable': 'No se pudo leer la casa guardada, así que esta es nueva.',
    'toast.tapHint': 'Toca un mueble para ver qué hay dentro',
    'toast.badFile': 'Ese archivo no es una casa de HomeLoci.',
    'toast.sampleFailed': 'No se pudo cargar la casa de ejemplo.',
    'toast.dragSpace': 'Arrastra el espacio. Se ajusta a los bordes de los demás.',
    'toast.dragFurniture': 'Arrástralo por el suelo. Se ajusta a las paredes.',
    'toast.sizeOverlap': 'Con ese tamaño se superpone con “{name}”.',

    'marker.title': 'Añadir un espacio al {side} de {name}',
    'side.north': 'norte', 'side.east': 'este', 'side.south': 'sur', 'side.west': 'oeste',

    'house.welcomeBefore': 'Toca un ',
    'house.welcomeAfter': ' para añadir el siguiente espacio.',
    'house.spaces': 'Espacios',
    'house.addSpace': '+ Añadir espacio',
    'house.addEntrance': '+ Añadir la entrada',
    'house.allPlaces': '← Todos los lugares',
    'house.export': 'Exportar',
    'house.import': 'Importar',
    'house.loadSample': 'Cargar la casa de ejemplo',
    'house.startOver': 'Empezar de nuevo',
    'house.deletePlace': 'Borrar este lugar',

    'room.furniture': 'Muebles',
    'room.noBoxesYet': 'Sin cajas aún',
    'room.empty': 'Nada aquí todavía. Añade los muebles donde guardas cosas.',
    'room.addFurniture': '+ Añadir mueble',
    'room.move': 'Mover espacio',
    'room.addNext': '+ Añadir un espacio al lado de este',

    'furn.high': '{h} m de alto',
    'furn.boxes': 'Cajas',
    'furn.noBoxes': 'Aún no hay cajas aquí.',
    'furn.move': 'Mover',
    'furn.rotate': 'Girar ↻',

    'addSpace.what': '¿Qué tipo de espacio?',
    'addSpace.crumb': 'Añadir espacio',
    'addSpace.firstHint': 'Este es tu primer espacio. Los demás los añades a su lado.',
    'addSpace.nextTo': 'Al lado de',
    'addSpace.side': 'Qué lado',
    'addSpace.sideHint': 'La vista previa verde muestra dónde irá.',
    'addSpace.align': 'Alineación',
    'addSpace.door': 'Crear una puerta entre los dos',
    'addSpace.overlaps': 'Se superpone con “{name}”. Prueba otro lado o tamaño.',
    'align.start': 'Inicio', 'align.center': 'Centro', 'align.end': 'Final',

    'form.name': 'Nombre',
    'form.notes': 'Notas',
    'form.width': 'Ancho (m)',
    'form.depth': 'Fondo (m)',
    'form.height': 'Alto (m)',
    'form.floor': 'Suelo',
    'form.floorColor': 'Color del suelo',
    'form.outdoor': 'Espacio exterior (sin paredes)',
    'form.doors': 'Puertas',
    'form.doorsHint': 'Se mide desde el extremo norte u oeste de la pared. La puerta también abre la pared del espacio de al lado.',
    'form.wall': 'Pared',
    'form.fromCorner': 'Desde la esquina',
    'form.doorWidth': 'Ancho',
    'form.removeDoor': 'Quitar puerta',
    'form.addDoor': '+ Añadir puerta',
    'form.deleteSpace': 'Borrar este espacio',
    'form.editTitle': 'Editar {name}',
    'form.shape': 'Forma',
    'form.color': 'Color',
    'form.elevation': 'Altura del suelo (m)',
    'form.facing': 'Orientación',
    'form.facingHint': 'Con 0° el frente mira hacia abajo en el plano. Girar ↻ hace lo mismo, un cuarto de vuelta cada vez.',
    'form.deleteFurniture': 'Borrar este mueble',
    'form.editPlace': 'Editar lugar',
    'form.kind': 'Tipo',
    'form.ceiling': 'Altura del techo (m)',
    'addFurniture.what': '¿Qué quieres añadir?',
    'addFurniture.crumb': 'Añadir mueble',

    'confirm.deleteSpace': '¿Borrar “{name}”? No se puede deshacer.',
    'confirm.deleteSpaceWith': {
      one: '¿Borrar “{name}” y su mueble? No se puede deshacer.',
      other: '¿Borrar “{name}” y sus {n} muebles? No se puede deshacer.',
    },
    'confirm.deleteFurniture': '¿Borrar “{name}”? No se puede deshacer.',
    'confirm.replaceFile': '¿Reemplazar “{name}” por los espacios del archivo? Lo que hay ahora se perderá.',
    'confirm.startOver': '¿Borrar todos los espacios y muebles y empezar de nuevo solo con la entrada? No se puede deshacer. Usa Exportar antes si quieres una copia.',
    'confirm.deletePlace': '¿Borrar “{name}” con todos sus espacios y muebles? No se puede deshacer.',
    'confirm.replaceSample': '¿Reemplazar “{name}” por la casa de ejemplo? Lo que hay ahora se perderá.',

    'floor.wood': 'Madera', 'floor.tile': 'Baldosa', 'floor.carpet': 'Moqueta',
    'floor.stone': 'Piedra', 'floor.grass': 'Césped', 'floor.plain': 'Liso',
    'shape.box': 'Armario', 'shape.round': 'Redondo', 'shape.table': 'Mesa', 'shape.shelf': 'Estantería',
    'shape.bed': 'Cama', 'shape.sofa': 'Sofá', 'shape.plant': 'Planta', 'shape.rug': 'Alfombra',

    'space.entrance': 'Entrada', 'space.living': 'Sala de estar', 'space.bedroom': 'Dormitorio',
    'space.kitchen': 'Cocina', 'space.bathroom': 'Baño', 'space.hallway': 'Pasillo',
    'space.dining': 'Comedor', 'space.office': 'Oficina', 'space.laundry': 'Lavadero',
    'space.storage': 'Trastero', 'space.garage': 'Garaje', 'space.leisure': 'Zona de ocio',
    'space.balcony': 'Balcón', 'space.room': 'Otro espacio',

    'preset.wardrobe': 'Armario ropero', 'preset.cabinet': 'Armario', 'preset.drawers': 'Cómoda',
    'preset.bookshelf': 'Librero', 'preset.shelving': 'Estantería', 'preset.counter': 'Encimera',
    'preset.fridge': 'Nevera', 'preset.table': 'Mesa', 'preset.desk': 'Escritorio',
    'preset.round-table': 'Mesa redonda', 'preset.bed': 'Cama doble', 'preset.single-bed': 'Cama individual',
    'preset.sofa': 'Sofá', 'preset.plant': 'Planta', 'preset.rug': 'Alfombra', 'preset.other': 'Otro',

    'place.home': 'Casa', 'place.office': 'Oficina', 'place.family': 'Casa familiar',
    'place.vacation': 'Casa de vacaciones', 'place.storage': 'Trastero', 'place.other': 'Otro',
  },
};

function detect() {
  const saved = safeGet('hl-lang');
  if (DICT[saved]) return saved;
  for (const l of navigator.languages || [navigator.language || 'en']) {
    const code = String(l).slice(0, 2).toLowerCase();
    if (DICT[code]) return code;
  }
  return 'en';
}

function safeGet(k) {
  try { return localStorage.getItem(k); } catch { return null; }
}

export const lang = detect();
const locale = LANGS.find(l => l.code === lang).html;

export function t(key, vars = {}) {
  let s = DICT[lang][key] ?? DICT.en[key] ?? key;
  if (typeof s === 'object') s = vars.n === 1 ? s.one : s.other;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

// numbers the local way (2,5 in Portuguese and Spanish)
export const fmt = n => Number(n).toLocaleString(locale, { maximumFractionDigits: 2 });

export function setLang(code) {
  try { localStorage.setItem('hl-lang', code); } catch { /* private mode: just this page */ }
  location.reload();
}

// Fill static markup: data-i18n (text), data-i18n-title, data-i18n-placeholder, data-i18n-aria.
export function translatePage(root = document) {
  document.documentElement.lang = locale;
  for (const n of root.querySelectorAll('[data-i18n]')) n.textContent = t(n.dataset.i18n);
  for (const n of root.querySelectorAll('[data-i18n-title]')) n.title = t(n.dataset.i18nTitle);
  for (const n of root.querySelectorAll('[data-i18n-placeholder]')) n.placeholder = t(n.dataset.i18nPlaceholder);
  for (const n of root.querySelectorAll('[data-i18n-aria]')) n.setAttribute('aria-label', t(n.dataset.i18nAria));
}

// <select> to switch language
export function languagePicker(className = '') {
  const s = document.createElement('select');
  s.className = className;
  s.setAttribute('aria-label', t('language'));
  for (const l of LANGS) s.append(Object.assign(document.createElement('option'), { value: l.code, textContent: l.label }));
  s.value = lang;
  s.addEventListener('change', () => setLang(s.value));
  return s;
}
