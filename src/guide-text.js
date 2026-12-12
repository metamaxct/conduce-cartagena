// Las balizas quedan en el exterior o en un mirador, en coordenadas del juego.
// San Julián queda fuera del área transitable. Su relato se escucha desde la carretera.
export const FORT_STOPS = [
  { id: 'moros', name: 'Castillo de los Moros', x: 1032, z: -146 },
  { id: 'despenaperros', name: 'Fuerte de Despeñaperros', x: 545, z: -323 },
  { id: 'sanjose', name: 'Fortaleza de San José', x: 540, z: -543 },
  { id: 'galeras', name: 'Castillo de Galeras', x: -814, z: 1148 },
  { id: 'navidad', name: 'Fuerte de Navidad', x: -62.6, z: 1565.4 },
  { id: 'atalaya', name: 'Castillo de la Atalaya', x: -2065, z: -274 },
  { id: 'sanjulian', name: 'Mirador del Castillo de San Julián', x: 1579, z: 1949 },
  { id: 'roldan', name: 'Batería del Roldán', x: -4834.3, z: 1378 },
  { id: 'sanleandro', name: 'Batería de San Leandro', x: 890, z: 1365 },
  { id: 'fajardo', name: 'Baterías y cuartel de Fajardo', x: -437.3, z: 1751.1 },
  { id: 'podadera', name: 'Batería de la Podadera', x: -364.9, z: 1969 },
];

export const EXTRA_GUIDE_STOPS = [
  { id: 'decumano', name: 'Decumano de la plaza de los Tres Reyes', x: -104, z: -188 },
  { id: 'decumanoMerced', name: 'Decumano Máximo de la plaza de la Merced', x: 317, z: -325 },
  { id: 'moreno', name: 'Casa Moreno', x: 194.5, z: -269.8 },
];

export const GUIDE_APPROACHES = {
  castillo: { x: 247.4, z: -31.8 },
};

// Las fichas de src/tours.js enlazan las fuentes del centro histórico. Para los
// fuertes, las referencias de base son Turismo de Cartagena y Puerto de Culturas.
// https://turismo.cartagena.es/arquitectura_defensiva.asp
// https://puertodeculturas.cartagena.es/ficha_fuerte_navidad.asp
const languages = (es, en, fr) => ({ es, en, fr });

export const NARRATIONS = {
  teatro: languages(
    'Ante ti está el Teatro Romano. Se levantó en tiempos de Augusto, entre los años cinco y uno antes de nuestra era. Los constructores aprovecharon la ladera del cerro de la Concepción para sostener parte del graderío. Desde abajo, fíjate en cómo los asientos dibujan un semicírculo alrededor del espacio reservado a la escena.',
    'You are looking at the Roman Theatre. It was built under Augustus, between five and one before the Common Era. The builders used the hillside of La Concepción to support part of the seating. From below, you can see how the rows of seats form a semicircle around the space set aside for the stage.',
    "Voici le Théâtre romain. Il a été construit sous Auguste, entre cinq et un avant notre ère. Les bâtisseurs ont utilisé le versant de la colline de la Concepción pour soutenir une partie des gradins. Depuis le bas, observez comment les rangées de sièges dessinent un demi-cercle autour de l’espace réservé à la scène.",
  ),
  palacio: languages(
    'Desde la plaza del Ayuntamiento puedes reconocer el Palacio Consistorial por sus torres y cúpulas. Se inauguró en mil novecientos siete, en la época de esplendor del modernismo cartagenero. Si lo rodeas, verás que la planta es triangular. Cada fachada ofrece una vista distinta de un edificio pensado para destacar junto al puerto.',
    'From the town hall square, look for the towers and domes of the Palacio Consistorial. It opened in nineteen oh seven, in the heyday of Cartagena’s Art Nouveau architecture. Walk around it and you can see that the building has a triangular plan. Each side gives you a different view of this striking waterfront landmark.',
    "Depuis la place de l’Hôtel de Ville, repérez les tours et les coupoles du Palais consistorial. Il a été inauguré en mille neuf cent sept, à l’âge d’or de l’Art nouveau à Carthagène. En faisant le tour, vous remarquerez son plan triangulaire. Chaque façade offre un point de vue différent sur cet édifice du port.",
  ),
  cavite: languages(
    'El monumento se inauguró en mil novecientos veintitrés para recordar a quienes murieron en las batallas navales de Cavite y Santiago de Cuba en mil ochocientos noventa y ocho. La altura del obelisco lo hace visible desde distintos puntos de la plaza. Acércate a la base para distinguir las figuras que acompañan la inscripción.',
    'This monument was unveiled in nineteen twenty-three to commemorate those who died in the naval battles of Cavite and Santiago de Cuba in eighteen ninety-eight. The tall obelisk is visible from different points around the square. Look carefully near its base to pick out the sculpted figures that accompany the memorial inscription.',
    "Ce monument a été inauguré en mille neuf cent vingt-trois en mémoire des victimes des batailles navales de Cavite et de Santiago de Cuba en mille huit cent quatre-vingt-dix-huit. Le grand obélisque est visible depuis plusieurs endroits de la place. Observez son socle pour distinguer les figures sculptées qui accompagnent l’inscription.",
  ),
  museonaval: languages(
    'El Museo Naval guarda el submarino original de Isaac Peral, botado en mil ochocientos ochenta y ocho. Su diseño apostaba por la propulsión eléctrica para navegar sumergido. Frente al puerto, imagina lo distinto que era construir y gobernar una nave bajo el agua. Puedes ver su casco en la sala dedicada al inventor.',
    'The Naval Museum houses Isaac Peral’s original submarine, launched in eighteen eighty-eight. It was designed to run on electric power while submerged. Here by the harbour, imagine how different it was to build and steer a vessel that could travel underwater. You can see its hull in the museum gallery dedicated to the inventor.',
    "Le Musée naval conserve le sous-marin original d’Isaac Peral, lancé en mille huit cent quatre-vingt-huit. Sa propulsion électrique lui permettait de naviguer en immersion. Face au port, imaginez les difficultés rencontrées pour construire et manœuvrer un navire sous l’eau. Sa coque est exposée dans la salle du musée consacrée à l’inventeur.",
  ),
  peral: languages(
    'En esta glorieta se alza una réplica del submarino de Isaac Peral, realizada por alumnos del Instituto Politécnico de Cartagena. Está aquí desde dos mil dieciséis. La silueta larga y estrecha recuerda el diseño de la nave original, que se conserva en el Museo Naval. Puedes comparar ambas a lo largo de la visita.',
    'This roundabout is home to a replica of Isaac Peral’s submarine, made by students from Cartagena’s Polytechnic Institute. It has stood here since twenty sixteen. Its long, narrow outline recalls the design of the original vessel, now preserved in the Naval Museum. You can compare the two as you explore different parts of town.',
    "Ce rond-point accueille une réplique du sous-marin d’Isaac Peral, réalisée par des élèves de l’Institut polytechnique de Carthagène. Elle est installée ici depuis deux mille seize. Sa silhouette longue et étroite évoque le bateau d’origine, conservé au Musée naval. Vous pourrez comparer les deux en poursuivant la visite à travers la ville.",
  ),
  arqua: languages(
    'Este es el Museo Nacional de Arqueología Subacuática, cuya sede del paseo marítimo se inauguró en dos mil ocho. Su especialidad son los objetos y culturas que conocemos a través de hallazgos bajo el agua. Piensa en lo que nos puede contar un cargamento hundido sobre las personas que navegaban, comerciaban y trabajaban en el mar.',
    'This is the National Museum of Underwater Archaeology. Its waterfront home opened in two thousand and eight. The museum explores objects and cultures that we know about through discoveries made underwater. Think about what a sunken cargo can tell us about the people who sailed, traded and made a living at sea long ago.',
    "Voici le Musée national d’archéologie subaquatique, installé sur le front de mer depuis deux mille huit. Il présente des objets et des cultures que nous connaissons grâce à des découvertes sous l’eau. Imaginez ce qu’une cargaison engloutie peut raconter sur celles et ceux qui naviguaient, commerçaient et vivaient autrefois de la mer.",
  ),
  castillo: languages(
    'Desde el cerro de la Concepción se distinguen el casco antiguo, el puerto y las colinas que rodean Cartagena. La fortaleza medieval ocupa un lugar desde el que era posible vigilar esos accesos. Su silueta aparece en el escudo de la ciudad. Mira hacia la dársena para entender por qué este punto era tan valioso.',
    'From La Concepción hill you can see the old town, the harbour and the hills surrounding Cartagena. The medieval fortress occupies a position from which the approaches could be watched. Its outline appears on the city’s coat of arms. Look out over the harbour basin to see why this vantage point mattered so much.',
    "Du haut de la Concepción, on distingue la vieille ville, le port et les collines qui entourent Carthagène. Cette forteresse médiévale permettait de surveiller les voies d’accès. Sa silhouette figure sur les armoiries de la ville. Regardez vers le bassin du port pour comprendre ce qui rendait ce point d’observation si précieux.",
  ),
  anfiteatro: languages(
    'En este lugar se superponen dos recintos de espectáculos. Abajo están los restos del anfiteatro de la Cartagena romana. Sobre ellos se levantó la plaza de toros, inaugurada en mil ochocientos cincuenta y cuatro. Al rodear el recinto se aprecia cómo la curva del edificio más reciente sigue conservando la forma general de la arena.',
    'Two places of entertainment occupy the same site here. At the lower level lie the remains of Cartagena’s Roman amphitheatre. The bullring above them opened in eighteen fifty-four. As you walk around the outside, notice how the curves of the later building still give a sense of the broad shape of the arena.',
    "Deux lieux de spectacle se superposent à cet endroit. En dessous se trouvent les vestiges de l’amphithéâtre de la Carthagène romaine. Les arènes modernes ont été inaugurées en mille huit cent cinquante-quatre. En longeant le bâtiment, on remarque que les courbes de la construction récente dessinent encore la forme générale de l’arène.",
  ),
  caridad: languages(
    'La basílica de la Caridad guarda la imagen de la patrona de Cartagena. Desde la calle destaca la cúpula, que anuncia el espacio circular del interior. El templo forma parte de la memoria de la ciudad y de sus celebraciones. Puedes buscar su silueta desde las calles próximas, entre los edificios del casco histórico.',
    'The Basilica of La Caridad houses the image of Cartagena’s patron saint. From the street, the dome stands out and hints at the circular space inside. The church is part of the city’s memory and its celebrations. Look for its outline from neighbouring streets as it appears between the buildings of the old town.',
    "La basilique de la Caridad abrite la statue de la patronne de Carthagène. Depuis la rue, sa coupole se détache et annonce l’espace circulaire de l’intérieur. L’église fait partie de la mémoire de la ville et de ses fêtes. Cherchez sa silhouette entre les bâtiments de la vieille ville en parcourant les rues voisines.",
  ),
  aguirre: languages(
    'El Palacio de Aguirre es una casa modernista del arquitecto Víctor Beltrí. La esquina ayuda a reconocerlo. Levanta la vista hacia la torre y después recorre con la mirada los balcones, los huecos y los detalles decorativos. La fachada muestra el cuidado con el que el modernismo de Cartagena vestía una vivienda urbana.',
    'The Palacio de Aguirre is an Art Nouveau house by architect Víctor Beltrí. The corner is a good place to recognise it. Look up to the tower, then follow the balconies, openings and decorative details with your eyes. The façade shows the care with which Cartagena’s Art Nouveau architects dressed a city home.',
    "Le Palais Aguirre est une demeure Art nouveau de l’architecte Víctor Beltrí. On le reconnaît facilement depuis l’angle de la rue. Levez les yeux vers la tour, puis suivez du regard les balcons, les ouvertures et les ornements. La façade montre avec quel soin l’Art nouveau de Carthagène habillait une demeure urbaine.",
  ),
  granhotel: languages(
    'El Gran Hotel ocupa una esquina muy visible del casco histórico. Su fachada reúne curvas, balcones y materiales de distintos tonos. El edificio muestra influencias del modernismo vienés y francés, adaptadas a las calles de Cartagena. Al alejarte un poco podrás apreciar mejor cómo remata la esquina y cómo se ordenan sus alturas.',
    'The Gran Hotel occupies a prominent corner in the historic centre. Its façade brings together curves, balconies and materials of different colours. The building shows the influence of Viennese and French Art Nouveau, adapted to the streets of Cartagena. Step back to see how the corner is crowned and how the different floors are arranged.',
    "Le Gran Hotel occupe un angle bien visible du centre historique. Sa façade réunit des courbes, des balcons et des matériaux aux teintes variées. On y reconnaît les influences des courants viennois et français de l’Art nouveau. Avec un peu de recul, observez le couronnement de l’angle et la façon dont les étages s’organisent.",
  ),
  punica: languages(
    'Este tramo de muralla recuerda la ciudad de Qart Hadast, fundada por Asdrúbal hacia el año doscientos veintinueve antes de nuestra era. La defensa protegía el acceso por tierra. Imagina la diferencia entre vivir mirando al mar y tener que controlar también el paso estrecho por el que se llegaba desde el interior.',
    'This stretch of wall recalls the city of Qart Hadast, founded by Hasdrubal around two hundred and twenty-nine before the Common Era. The defences protected the landward approach. Imagine the difference between looking out to sea and also having to control the narrow passage through which anyone coming from inland had to travel.',
    "Ce tronçon de muraille rappelle la ville de Qart Hadast, fondée par Hasdrubal vers deux cent vingt-neuf avant notre ère. Cette défense protégeait l’accès terrestre. Imaginez ce que représentait pour une ville tournée vers la mer la nécessité de contrôler aussi le passage étroit par lequel on arrivait depuis l’intérieur des terres.",
  ),
  ciega: languages(
    'Aunque su nombre diga torre, estamos ante un monumento funerario romano del siglo primero antes de nuestra era. La Torre Ciega se levantó fuera del núcleo urbano, junto a una antigua vía de acceso. Su forma y su aparejo de piedra nos recuerdan que las rutas romanas eran también lugares de memoria.',
    'Its name means blind tower, but this is a Roman funerary monument from the first century before the Common Era. The Torre Ciega stood outside the urban centre, by one of the ancient roads into town. Its shape and stonework remind us that Roman roads were also places where people commemorated their dead.',
    "Malgré son nom de Tour aveugle, il s’agit d’un monument funéraire romain du premier siècle avant notre ère. La Torre Ciega se dressait hors de la ville, près d’une ancienne voie d’accès. Sa forme et son appareil de pierre rappellent que les routes romaines étaient aussi des lieux où l’on commémorait les morts.",
  ),
  augusteum: languages(
    'Bajo la calle Caballero, el Augusteum conserva restos asociados al culto del emperador Augusto. Las excavaciones de principios de los años noventa sacaron a la luz parte del edificio. En la ciudad romana, lugares como este unían religión y vida pública. Imagina cómo destacaría este recinto entre las calles de Carthago Nova.',
    'Beneath Calle Caballero, the Augusteum preserves remains associated with the worship of Emperor Augustus. Excavations in the early nineteen nineties brought part of the building to light. In Roman cities, places like this connected religion and public life. Imagine how this precinct would have stood out among the streets of ancient Carthago Nova.',
    "Sous la rue Caballero, l’Augusteum conserve les vestiges d’un lieu consacré au culte de l’empereur Auguste. Les fouilles du début des années quatre-vingt-dix ont mis au jour une partie du bâtiment. Dans les villes romaines, ces lieux reliaient religion et vie publique. Imaginez l’enceinte dans les rues de l’ancienne Carthago Nova.",
  ),
  fortuna: languages(
    'Bajo la plaza del Risueño se conserva parte de una vivienda romana. Una inscripción en el suelo saludaba a quien entraba por la puerta trasera y dio nombre a la Casa de la Fortuna. Las habitaciones, los pavimentos y la decoración nos acercan a lo que era la vida cotidiana en Carthago Nova.',
    'Part of a Roman home survives beneath Plaza del Risueño. An inscription in the floor greeted anyone entering through the back door and gave the House of Fortune its name. The rooms, flooring and decoration bring us a little closer to what everyday domestic life was like in the ancient city of Carthago Nova.',
    "Sous la place du Risueño se conserve une partie d’une demeure romaine. Une inscription au sol accueillait les visiteurs de la porte arrière et a donné son nom à la Maison de la Fortune. Les pièces, les revêtements de sol et les décors nous rapprochent de la vie quotidienne dans l’ancienne Carthago Nova.",
  ),
  refugio: languages(
    'En mil novecientos treinta y siete comenzó la excavación de refugios bajo el cerro de la Concepción. Estas galerías de la calle Gisbert ofrecían protección frente a los bombardeos de la Guerra Civil. El museo recuerda la experiencia de la población. Desde la entrada puedes imaginar el tránsito entre la calle y la roca.',
    'In nineteen thirty-seven, work began on shelters cut into the hill of La Concepción. The tunnels entered from Calle Gisbert offered protection from bombing during the Spanish Civil War. Today the museum remembers the experiences of the people who sheltered here. From the entrance, picture the transition from the open street into solid rock.',
    "En mille neuf cent trente-sept, on a commencé à creuser des abris sous la colline de la Concepción. Ces galeries de la rue Gisbert protégeaient la population des bombardements de la guerre civile espagnole. Le musée rappelle l’expérience des habitants. Depuis l’entrée, imaginez le passage de la rue ouverte aux galeries taillées dans la roche.",
  ),
  molinete: languages(
    'En la ladera del Molinete se han excavado varias manzanas de la ciudad romana. Entre ellas hay unas termas, un edificio articulado alrededor de un atrio y un santuario dedicado a Isis. Las calles conservadas permiten entender cómo se conectaban esos espacios y cómo se movía la gente entre el baño, el culto y la plaza.',
    'Several blocks of the Roman city have been excavated on the slopes of the Molinete. They include public baths, a building arranged around an atrium and a sanctuary dedicated to Isis. The surviving streets show how these places connected and how people once moved between the baths, places of worship and the city’s public square.',
    "Sur le versant du Molinete, les fouilles ont dégagé plusieurs îlots de la ville romaine. On y trouve des thermes, un édifice organisé autour d’un atrium et un sanctuaire dédié à Isis. Les rues conservées montrent comment ces espaces étaient reliés et comment les habitants circulaient entre les bains, le sanctuaire et la place publique.",
  ),
  moros: languages(
    'Desde el cerro de los Moros, la fortaleza protegía el sector del Hospital y las Puertas de San José. Se construyó en el siglo dieciocho, en tiempos de Carlos Tercero. Un camino cubierto la comunicaba con la muralla. Si miras hacia la ciudad, puedes situar el recorrido entre el castillo y el antiguo recinto.',
    'From the hill of Los Moros, this fortress protected the Hospital sector and the San José Gates. It was built in the eighteenth century, in the reign of Charles the Third. A covered path linked it to the city walls. Looking towards town, you can picture the route between the castle and the old defences.',
    "Depuis la colline de Los Moros, cette forteresse protégeait le secteur de l’Hôpital et les portes de San José. Elle a été construite au dix-huitième siècle, sous le règne de Charles Trois. Un chemin couvert la reliait aux remparts. En regardant vers la ville, imaginez le parcours entre le château et l’ancienne enceinte.",
  ),
  despenaperros: languages(
    'Despeñaperros es una de las cinco colinas históricas de Cartagena. En la segunda mitad del siglo diecinueve se fortificó esta altura para proteger las Puertas de San José, el Hospital de Marina y el Castillo de los Moros. Desde aquí se entiende cómo varias defensas podían vigilar juntas los accesos del lado oriental.',
    'Despeñaperros is one of Cartagena’s five historic hills. This height was fortified in the second half of the nineteenth century to protect the San José Gates, the Naval Hospital and the Castle of Los Moros. From here, you can see how several positions worked together to watch over the approaches on the eastern side.',
    "Despeñaperros est l’une des cinq collines historiques de Carthagène. Cette hauteur a été fortifiée dans la seconde moitié du dix-neuvième siècle pour protéger les portes de San José, l’Hôpital de la Marine et le château de Los Moros. On comprend ici comment ces positions pouvaient surveiller ensemble les accès du côté est.",
  ),
  sanjose: languages(
    'Aquí, junto al cerro de San José, se reconoce el antiguo lado oriental de las defensas de Cartagena. Por estas alturas discurría la muralla que enlazaba la Serreta con Despeñaperros y el cerro de la Concepción. Contempla el relieve del barrio para entender cómo las pendientes condicionaban el trazado de aquella protección.',
    'Here, near the hill of San José, you can make out the old eastern side of Cartagena’s defences. The wall used to run along these heights, linking the Serreta with Despeñaperros and La Concepción hill. Look at the shape of the surrounding neighbourhood to see how its slopes helped determine the route of the wall.',
    "Ici, près de la colline de San José, on reconnaît l’ancien côté oriental des défenses de Carthagène. Les remparts suivaient ces hauteurs, reliant la Serreta à Despeñaperros et à la colline de la Concepción. Observez le relief du quartier pour comprendre comment les pentes ont guidé le tracé de cette protection.",
  ),
  galeras: languages(
    'El Castillo de Galeras se alza al oeste de la dársena, en una posición elevada desde la que se domina Cartagena. Se construyó en el siglo dieciocho, durante el gran programa de fortificaciones de la ciudad. Observa la relación entre el monte y el puerto. Desde la altura se descubre el valor de este emplazamiento.',
    'Galeras Castle stands west of the harbour basin at a high vantage point overlooking Cartagena. It was built in the eighteenth century during the city’s major programme of fortification. Notice how the hill rises above the harbour. The view from this height makes it easy to understand why the position was so valuable.',
    "Le château de Galeras domine Carthagène à l’ouest du bassin portuaire. Il a été construit au dix-huitième siècle, à l’époque du grand programme de fortification de la ville. Observez le rapport entre cette hauteur et le port. Le panorama permet de comprendre pourquoi ce point d’observation revêtait une telle importance.",
  ),
  navidad: languages(
    'El Fuerte de Navidad se adapta a la ladera junto a la entrada de la bahía. Aquí hubo una batería desde el siglo diecisiete. El edificio que ves tomó forma en el diecinueve, con casamatas en el nivel inferior y una terraza artillada. Mira al otro lado de la bocana para imaginar la defensa conjunta.',
    'Fuerte de Navidad follows the slope at the entrance to the bay. A gun battery stood here from the seventeenth century. The building you see took shape in the nineteenth century, with gun chambers on the lower level and a gun platform above. Look across the harbour mouth to picture the defences on both sides.',
    "Le fort de Navidad épouse le versant à l’entrée de la baie. Une batterie se trouvait ici dès le dix-septième siècle. L’édifice actuel a pris forme au dix-neuvième siècle, avec des casemates en bas et une terrasse d’artillerie au-dessus. Regardez de l’autre côté du chenal pour imaginer comment ces positions se complétaient.",
  ),
  atalaya: languages(
    'El Castillo de la Atalaya se terminó en mil setecientos setenta y siete. Desde este monte se vigilan tanto el puerto como las rutas terrestres. La fortaleza formó parte de las obras impulsadas en tiempos de Carlos Tercero. Desde el mirador, busca la dársena y el campo de Cartagena para apreciar el alcance de su posición.',
    'Atalaya Castle was completed in seventeen seventy-seven. From this hill, you can watch both the harbour and the approaches over land. The fortress was part of the works commissioned in the reign of Charles the Third. From the viewpoint, look for the harbour basin and the Cartagena plain to see how far the position commands.',
    "Le château de l’Atalaya a été achevé en mille sept cent soixante-dix-sept. Depuis cette hauteur, on pouvait surveiller le port et les routes terrestres. La forteresse faisait partie des travaux entrepris sous Charles Trois. Cherchez le bassin du port et la plaine de Carthagène pour apprécier l’étendue du paysage visible depuis ce point.",
  ),
  sanjulian: languages(
    'Desde esta carretera, mira hacia la cumbre de San Julián. Allí se encontraba una de las grandes posiciones defensivas que vigilaban el litoral. El castillo se desarrolló entre los siglos dieciocho y diecinueve. Su altura permite abarcar la bahía de Escombreras y el puerto, dos paisajes unidos por la misma costa.',
    'From this road, look up towards the summit of San Julián. It held one of the great defensive positions watching over the coast. The castle was developed between the eighteenth and nineteenth centuries. Its height offers views over Escombreras Bay and the harbour of Cartagena, two distinct landscapes joined by the same coastline.',
    "Depuis cette route, regardez vers le sommet de San Julián. Il abritait l’une des grandes positions qui surveillaient le littoral. Le château s’est développé entre le dix-huitième et le dix-neuvième siècle. Sa hauteur permet d’embrasser la baie d’Escombreras et le port de Carthagène, deux paysages reliés par le même littoral.",
  ),
  roldan: languages(
    'Desde la senda que asciende al Roldán se ve cómo la sierra baja hacia el Mediterráneo. La batería ocupaba esta posición elevada del sistema defensivo de Cartagena. Durante la subida, fíjate en cómo cambia la vista a cada curva. La perspectiva de la costa desde la altura ayuda a entender el valor de este lugar.',
    'From the trail up to Roldán you can see how the hills slope down to the Mediterranean. The battery occupied this high position in Cartagena’s defences. As you climb, notice how the view changes at each turn in the path. Looking along the coast from above helps explain why this position was valuable.',
    "Depuis le sentier qui monte au Roldán, on voit comment la sierra descend vers la Méditerranée. La batterie occupait cette position élevée du système défensif de Carthagène. Pendant la montée, observez comment le paysage change à chaque virage. La vue sur la côte aide à comprendre l’importance stratégique de cet endroit.",
  ),
  sanleandro: languages(
    'La batería de San Leandro se encuentra junto al dique de la Curra. Es una fortificación del siglo dieciocho que formaba parte de la defensa de la entrada del puerto. Desde aquí se distingue el paso estrecho hacia la dársena. Ese paso explica por qué las baterías costeras se distribuían a ambos lados de la bahía.',
    'The San Leandro battery stands beside the La Curra breakwater. This eighteenth-century fortification formed part of the harbour entrance defences. From here you can see the narrow passage leading into the basin. That passage helps explain why coastal batteries were built on both sides of the bay, each watching a different stretch of water.',
    "La batterie de San Leandro se trouve près de la digue de la Curra. Cette fortification du dix-huitième siècle faisait partie des défenses de l’entrée du port. On distingue d’ici le passage étroit qui mène au bassin. Ce chenal explique pourquoi les batteries côtières étaient réparties des deux côtés de la baie.",
  ),
  fajardo: languages(
    'Al sur del monte de Galeras, las baterías de Fajardo se distribuyen en terrazas a diferentes alturas. El cuartel se construyó para alojar a la tropa que atendía las defensas de este sector. Fíjate en cómo la ladera escalonada combina un amplio campo de visión con espacio para los asentamientos y los almacenes.',
    'South of Galeras hill, the Fajardo batteries occupy terraces at different heights. The barracks were built to house the troops who served the harbour defences in this sector. Notice how the stepped hillside combines a wide view over the surroundings with room for the gun platforms, ammunition stores and buildings used by the garrison.',
    "Au sud du mont de Galeras, les batteries de Fajardo sont disposées en terrasses à différentes hauteurs. La caserne logeait les troupes qui servaient les défenses de ce secteur. Observez comment ce versant en gradins offre un large champ de vision tout en laissant de la place aux emplacements et aux magasins.",
  ),
  podadera: languages(
    'La punta de la Podadera forma parte del lado occidental de la entrada al puerto. La batería se modernizó a finales del siglo diecinueve para hacer frente a los cambios en los buques y en la artillería. Al mirar hacia mar abierto, se entiende cómo la propia forma de la costa organizaba las defensas.',
    'Punta de la Podadera forms part of the western side of the harbour entrance. Its battery was modernised in the late nineteenth century as warships and artillery were changing rapidly. Look out towards the open sea and you can see how the shape of the coastline itself helped determine where defensive positions were built.',
    "La pointe de la Podadera se trouve à l’ouest de l’entrée du port. La batterie a été modernisée à la fin du dix-neuvième siècle, alors que les navires de guerre et l’artillerie évoluaient rapidement. En regardant vers le large, on comprend comment la forme du littoral a guidé l’emplacement des défenses.",
  ),
  decumano: languages(
    'Bajo la plaza de los Tres Reyes se conservan las losas de una calle de Carthago Nova. Un decumano recorría la ciudad de este a oeste. En este lugar también aparecieron restos vinculados a las termas cercanas. Asómate desde la plaza para ver cuánto ha cambiado el nivel de la calle desde entonces.',
    'Beneath Plaza de los Tres Reyes lie the paving slabs of a street in Roman Carthago Nova. A decumanus ran east to west across a Roman town. Remains linked to the nearby baths were also found on this site. Look down from the square to see how much the street level has changed.',
    "Sous la place des Trois Rois se trouvent les dalles d’une rue de Carthago Nova. Un decumanus traversait la cité romaine d’est en ouest. On a aussi retrouvé ici des vestiges liés aux thermes voisins. Regardez en contrebas depuis la place pour voir à quel point le niveau de la rue a changé.",
  ),
  decumanoMerced: languages(
    'En la plaza de la Merced, conocida como El Lago, la excavación dejó al descubierto un tramo del Decumano Máximo. Era uno de los grandes ejes de Carthago Nova. Mira el tamaño de las losas y su disposición. El pavimento ayuda a imaginar el paso diario de viajeros y mercaderes por la ciudad romana.',
    'At Plaza de la Merced, also called El Lago, excavations uncovered a stretch of the Decumanus Maximus. It was one of the main routes through Carthago Nova. Look at the size and arrangement of the paving slabs. They make it easier to imagine the daily passage of travellers and merchants through the Roman city.',
    "Sur la place de la Merced, appelée El Lago, des fouilles ont dégagé un tronçon du Decumanus Maximus. C’était l’une des grandes voies de Carthago Nova. Regardez la taille et la disposition des dalles. Le dallage aide à imaginer le passage quotidien des voyageurs et des marchands dans la cité de l’époque romaine.",
  ),
  moreno: languages(
    'La Casa Moreno se encuentra en la esquina donde la calle Caballero llega a la calle de la Caridad. El edificio acoge a la Federación de Tropas y Legiones de las fiestas de Carthagineses y Romanos. Aquí la historia de la ciudad enlaza con una celebración que la devuelve a sus calles cada año.',
    'Casa Moreno stands where Calle Caballero meets Calle de la Caridad. It is home to the Federation of Troops and Legions for the Carthaginians and Romans festival. The building connects the years of ancient Cartagena with an annual celebration that brings episodes from the city’s history back onto the streets in the form of public performances.',
    "La Casa Moreno se trouve à l’angle de la rue Caballero et de la rue de la Caridad. Elle abrite la Fédération des Troupes et Légions des fêtes des Carthaginois et Romains. La vie de l’ancienne Carthagène rejoint ici une fête qui fait revenir chaque année dans les rues les épisodes de son histoire.",
  ),
};
