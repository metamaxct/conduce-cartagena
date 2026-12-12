import * as THREE from '../vendor/three.module.js';
import { applyHeights, createWorld, createCar, stepCar, resetCar, carBlocked, pointInRing, SEA_LIMIT, TUNNEL_HEIGHT, tunnelFrame, tunnelFloor } from './world.js';
import { buildTunnels } from './tunnels.js';
import { buildBridges } from './bridges.js';
import { buildGisbert } from './gisbert.js';
import { buildLiftArea, solidLiftArea } from './lift-area.js';
import { VEHICLES, TURBO_DRONE, createVehicleShortcuts, vehicleModel, pickVehicle, spinRotors, airShadow, lightVehicle } from './vehicles.js';
import { buildCity } from './city.js';
import { createDaylight, clockLabel } from './daylight.js';
import { createSea } from './sea.js';
import { buildProps } from './props.js';
import { buildMonuments } from './monuments.js';
import { buildDetails } from './details.js';
import { arsenalBuildings, buildArsenal } from './arsenal.js';
import { landmarkBuildings, solidLandmarks, photoFree, buildLandmarks } from './landmarks.js';
import { buildRooftops } from './rooftops.js';
import { americaBuildings, buildNostromo, buildRipoll, nostromoBuildings, ripollBuildings } from './nostromo.js';
import { planFacades } from './frontage.js';
import { createExplorer } from './explore.js';
import { createWelcome } from './welcome.js';
import { createVisual, facadeDistricts } from './visual.js';
import { applyBuildingEdits, applyRoadEdits, buildEditorObjects } from './editor-runtime.js';
import { normalizeMapEdits } from './map-edits.js';
import { prepareAxisElevations } from './axis-streets.js';
import { shopfronts } from './shopfronts.js';
import { buildCaballero, planCaballero } from './caballero.js';
import { ALAMEDA_FRONTS, prepareAlamedaMap } from './alameda-plan.js';
import { ALAMEDA_APPEARANCES } from './alameda-appearances.js';
import { alamedaBuildings, buildAlamedaBuildings } from './alameda-buildings.js';
import { PASEO13_APPEARANCES } from './paseo13-appearances.js';
import { PASEO13_FRONTS, PASEO13_REPLACED_BUILDINGS } from './paseo13-plan.js';
import { buildPaseoBuildings, paseoBuildingIndices } from './paseo13-buildings.js';
import { ENSANCHE_APPEARANCES } from './ensanche-appearances.js';
import { buildEnsancheBuildings, ensancheBuildings } from './ensanche-buildings.js';
import { REINA_FRONTS, SALIDA_FRONTS } from './ensanche-plan.js';
import { GATE } from './arsenal-plan.js';
import { createModelStreaming } from './models.js';
import { loadJson } from './resources.js';
import { extendMap } from './map-extension.js';
import { buildDetailedCoast, coastGround, coastTrees, prepareCoast } from './costa.js';
import { buildDistricts, districtBuildings, SALA_PERAL } from './distritos.js';
import { prepareRondas } from './rondas.js';
import { buildSeamarks } from './seamarks.js';
import { buildHarbour } from './harbour.js';
import { buildPortPlaza, portPlazaGround, preparePortPlaza } from './port-plaza.js';
import { buildWaterfront, prepareWaterfront, waterfrontGround, waterfrontTrees } from './waterfront.js';
import { planStreets } from './street-plan.js';
import { buildStreetPaving } from './street-paving.js';
import { buildReyCourt, reyKioskBuildings, reyManagesTrees, reyTrees } from './plaza-rey.js';
import { buildPlazaSpaces, managesPlazaTrees, mandarachePalms } from './plazas.js';
import { buildPlazaBuildings, plazaBuildingIndices } from './plaza-buildings.js';
import { PLAZA_APPEARANCES, PLAZA_FRONTS, preparePlazaDestinations, RISUENO } from './plazas-plan.js';
import { LAGO_APPEARANCES, LAGO_FRONTS, prepareLagoDestinations } from './lago-plan.js';
import { buildLago, lagoTrees, managesLagoTrees, replacesLagoPath } from './lago.js';
import { buildRectorado, rectoradoBuildingIndices, rectoradoManagesTrees, rectoradoPalms, replacesRectoradoPath } from './rectorado.js';
import { buildRailStation, railwayBuildings } from './rail-station.js';
import { prepareStationMap, SAN_JOSE_TREES, stationIslandsManageTrees } from './station-plan.js';
import { buildStreetObjects, streetVegetation } from './street-objects.js';
import { siteBuildings, solidSites, buildSites } from './sites.js';
import { buildStatues } from './statues.js';
import { buildMemorials } from './memorials.js';
import { placeBuildings, solidPlaces, buildPlaces } from './places.js';
import { fortBuildings, solidForts, buildForts } from './forts.js';
import { civicBuildings, solidCivic, buildCivic } from './civic.js';
import { ancientBuildings, solidAncient, buildAncient } from './ancient.js';
import { outerBuildings, solidOuter, buildOuter } from './outer.js';
import { historicBuildings, solidHistoric, buildHistoric } from './historic.js';
import { buildCascoBuildings, planCascoBuildings, prepareCascoBuildings } from './casco-streets.js';
import { sanFranciscoBuildings } from './san-francisco-facades.js';
import { buildSanFrancisco } from './san-francisco.js';
import { createTours } from './tours.js';
import { createAutoTour } from './auto-tour.js';
import { createGuide } from './guide.js';
import { createNavigation } from './navigation.js';
import { createPlan } from './plan.js';
import { sportsBuildings, solidSports, buildSports } from './sports.js';
import { createAmbient } from './ambient.js';
import { createTraffic } from './traffic.js';
import { createPedestrians } from './pedestrians.js';
import { buildMarkings } from './markings.js';
import { createPad, mergeInput, flightInput } from './gamepad.js';
import { takeOff, land, stepDrone, droneCamera, inside, createRoofScan } from './drone.js';
import { launchBoat, stepBoat, createBoatWake } from './boat.js';
import { createMarine } from './marine.js';
import { createSound } from './sound.js';

const padEl = document.getElementById('pad');
const status = document.getElementById('status');
const speedEl = document.getElementById('speed');
const altEl = document.getElementById('alt');
const streetEl = document.getElementById('street');
const placeEl = document.getElementById('place');
const clockEl = document.getElementById('day-clock');

function createRenderer() {
  try {
    return new THREE.WebGLRenderer({ antialias: true });
  } catch (cause) {
    throw new Error('No se pudo iniciar WebGL. Prueba otro navegador o activa la aceleración gráfica.', { cause });
  }
}

function fillCredits(facades) {
  const list = document.getElementById('credits-list');
  const link = (text, href) => {
    const a = document.createElement('a');
    a.textContent = text;
    // Solo enlaces web: los datos vienen de fuentes externas.
    if (/^https?:\/\//.test(href ?? '')) a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  };
  for (const { subject, credit } of facades) {
    const item = document.createElement('li');
    item.append(`${subject}: `, link(credit.title.replace(/^File:/, ''), credit.pageUrl), `, de ${credit.author}, `, link(credit.licence, credit.licenceUrl));
    list.append(item);
  }
  const dialog = document.getElementById('credits-dialog');
  document.getElementById('credits-open').addEventListener('click', (event) => {
    event.currentTarget.blur();
    dialog.showModal();
  });
}

function creditModel(model) {
  const list = document.getElementById('credits-list');
  const item = document.createElement('li');
  const link = Object.assign(document.createElement('a'), { textContent: model.title, target: '_blank', rel: 'noopener' });
  if (/^https:\/\//.test(model.url ?? '')) link.href = model.url;
  item.append('Modelo 3D: ', link, `, de ${model.author}, ${model.licence} (malla simplificada y reescalada)`);
  list.append(item);
}

async function start() {
  const renderer = createRenderer();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  document.body.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const daylight = createDaylight(scene);
  scene.userData.daylight = daylight.state;
  // La niebla tapa todo a 1500 m: no hace falta dibujar más lejos.
  const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 1600);

  const bar = document.getElementById('load-bar');
  const percent = document.getElementById('load-percent');
  const stage = document.getElementById('load-stage');
  const progress = (value, label) => {
    if (value !== bar.value) {
      bar.value = value;
      percent.textContent = `${value} %`;
    }
    if (label) stage.textContent = label;
  };
  const paintStage = async (value, label) => {
    progress(value, label);
    // Deja un fotograma al navegador antes de cada bloque de construcción del mapa.
    await new Promise((resolve) => {
      if (document.hidden) setTimeout(resolve, 0);
      else requestAnimationFrame(() => setTimeout(resolve, 0));
    });
  };
  const files = [
    ['data/extras.json', true], ['data/heights.json', true], ['data/facades.json', true], ['data/detail.json', true],
    ['data/rooftops.json', true], ['data/sports.json', true], ['data/roofs.json', true], ['data/marks.json', true],
    ['assets/models/manifest.json', true], ['data/map-edits.json', true], ['data/street-objects.json', true],
    ['data/avance-costa.json'], ['data/alzados-rondas.json'],
  ];
  let downloaded = 0, mapFraction = 0;
  const downloadProgress = () => progress(Math.floor(5 + 59 * (mapFraction * 20 + downloaded) / (20 + files.length)));
  progress(5, 'Descargando el mapa…');
  const mapRequest = loadJson('data/cartagena.json', {
    useWorker: true,
    estimatedBytes: 6_000_000,
    onProgress: (fraction) => { mapFraction = fraction; downloadProgress(); },
  }).catch((cause) => {
    throw new Error('No se pudo cargar el mapa de Cartagena. Recarga la página para volver a intentarlo.', { cause });
  });
  const [map, extras, measured, listed, detail, rooftops, sports, roofs, marks, manifest, fileEdits, urbanObjects, extension, rondasPlan] = await Promise.all([
    mapRequest, ...files.map(([url, optional]) => loadJson(url, { optional }).finally(() => { downloaded++; downloadProgress(); })),
  ]);
  await paintStage(67, 'Preparando el terreno…');
  let edits = fileEdits;
  try {
    const path = new URL('./tools/map-editor.html', location.href).pathname;
    const draft = localStorage.getItem('cartagena-ediciones:' + path);
    if (draft) edits = normalizeMapEdits(JSON.parse(draft));
  } catch (error) { console.warn('Se usará el mapa del proyecto.', error); }
  extendMap(map, extension);
  preparePlazaDestinations(map);
  prepareLagoDestinations(map);
  applyHeights(map.buildings, measured?.heights);
  prepareAlamedaMap(map);
  prepareStationMap(map);
  preparePortPlaza(map);
  prepareWaterfront(map);
  prepareCoast(map);
  applyRoadEdits(map, edits);
  applyBuildingEdits(map, edits);
  const world = createWorld({ ...map, extras }, {
    groundOverlay: (x, z, y) => coastGround(x, z, waterfrontGround(x, z, portPlazaGround(x, z, y))),
  });
  const sea = createSea(world, daylight.state);
  const wake = createBoatWake(sea.heightAt);
  scene.add(sea.mesh, wake.mesh);
  clockEl.addEventListener('click', () => {
    daylight.next();
    sea.update(0);
    updateNight(0);
    drawClock();
  });
  drawClock();
  world.monumentHeadings = edits?.headings;
  // Tejados reales (color y forma) sacados de la ortofoto del IGN; sin el fichero, city.js usa azoteas de colores al azar.
  world.roofs = roofs;
  solidLandmarks(world);
  solidSites(world);
  solidPlaces(world);
  solidLiftArea(world);
  solidForts(world);
  solidCivic(world);
  solidAncient(world);
  solidOuter(world);
  solidHistoric(world);
  solidSports(world, sports);
  const cascoBuildings = planCascoBuildings(world);
  prepareCascoBuildings(cascoBuildings);
  // El fichero anota también los edificios descartados, sin recorte.
  const facades = (listed ?? []).filter((f) => f.quad);
  const facadePlan = planFacades(world, facades, measured?.heights);
  const sanFrancisco = sanFranciscoBuildings(world);
  for (const i of sanFrancisco) world.data.buildings[i].solid = true;
  const cascoShells = new Set();
  world.modelledEdges = new Set();
  for (const [i, { style }] of cascoBuildings) {
    if (!style.overlay) cascoShells.add(i);
    else for (const [edge] of [...(style.sections ?? []), ...(style.fronts ?? [])]) world.modelledEdges.add(`${i}:${edge}`);
  }
  const ripoll = [...ripollBuildings(world), ...americaBuildings(world)];
  const nostromo = [...nostromoBuildings(world), ...ripoll];
  const railFacilities = railwayBuildings(world);
  const reyKiosks = reyKioskBuildings(world);
  const alamedaLandmarks = alamedaBuildings(world);
  const paseoLandmarks = paseoBuildingIndices(world);
  const ensancheLandmarks = ensancheBuildings(world);
  const districtLandmarks = districtBuildings(world);
  const plazaLandmarks = plazaBuildingIndices(world);
  const rectoradoLandmarks = rectoradoBuildingIndices(world);
  const customBuildings = [
    ...landmarkBuildings(world), ...placeBuildings(world), ...fortBuildings(world), ...civicBuildings(world),
    ...ancientBuildings(world), ...outerBuildings(world), ...historicBuildings(world), ...sportsBuildings(world, sports),
    ...nostromo, ...railFacilities, ...reyKiosks, ...sanFrancisco, ...alamedaLandmarks, ...paseoLandmarks,
    ...ensancheLandmarks, ...districtLandmarks, ...plazaLandmarks, ...rectoradoLandmarks,
  ];
  const sites = siteBuildings(world);
  // photoFree también descarta recortes que apuntan a otro inmueble, como la iglesia del Carmen.
  const unused = new Set([...photoFree(world), ...customBuildings, ...cascoShells]);
  const reusedGate = detail ? GATE : null;
  const ownShells = new Set([...customBuildings, ...sites, ...cascoShells]);
  const axis = prepareAxisElevations(world, ownShells);
  const alameda = prepareAxisElevations(world, ownShells, {
    fronts: ALAMEDA_FRONTS, appearances: ALAMEDA_APPEARANCES, replacedBuildings: [553, 917],
  });
  const paseo = prepareAxisElevations(world, ownShells, {
    fronts: PASEO13_FRONTS, appearances: PASEO13_APPEARANCES,
    replacedBuildings: PASEO13_REPLACED_BUILDINGS, skipBuildings: ownShells,
  });
  const options = { appearances: ENSANCHE_APPEARANCES, replacedBuildings: [], skipBuildings: ownShells };
  const reina = prepareAxisElevations(world, ownShells, { ...options, fronts: REINA_FRONTS });
  const salida = prepareAxisElevations(world, ownShells, { ...options, fronts: SALIDA_FRONTS });
  const plazas = prepareAxisElevations(world, ownShells, {
    fronts: PLAZA_FRONTS, appearances: PLAZA_APPEARANCES, replacedBuildings: [348], skipBuildings: ownShells,
  });
  const lago = prepareAxisElevations(world, ownShells, {
    fronts: LAGO_FRONTS, appearances: LAGO_APPEARANCES, replacedBuildings: [], skipBuildings: ownShells,
  });
  const axes = [axis, alameda, paseo, reina, salida, plazas, lago, shopfronts(world, ownShells), planCaballero(world, ownShells)];
  const rondas = prepareRondas(world, rondasPlan, ownShells, axes);
  axes.push(rondas);
  const replacedFacades = new Set(axes.flatMap(({ replaced }) => [...replaced]));
  for (const key of world.photoEdges) {
    const i = Number(key.split(':')[0]);
    if (i === reusedGate || unused.has(i) || replacedFacades.has(i)) world.photoEdges.delete(key);
  }
  world.axisShells = new Map(axes.flatMap(({ shells }) => [...shells]));
  for (const { edgeKeys } of axes) for (const key of edgeKeys) world.modelledEdges.add(key);
  const elevations = facadePlan.filter(({ facade }) => facade.building !== reusedGate &&
    !unused.has(facade.building) && !replacedFacades.has(facade.building));
  const detailed = new Set([...ownShells, ...replacedFacades, ...world.axisShells.keys(), ...elevations.map(e => e.facade.building)]);
  try {
    localStorage.setItem('cartagena-modelados', JSON.stringify([...detailed].map(i => map.buildings[i]?.id).filter(Boolean)));
  } catch { /* El editor puede funcionar sin este índice. */ }
  fillCredits(facades.filter((f) => !unused.has(f.building) && !replacedFacades.has(f.building)));
  const monuments = buildMonuments(world);
  // world.industrial son los edificios que city.js no levanta. El Arsenal dibuja los suyos
  // antes de que se sumen las iglesias y el Consistorial.
  world.industrial = detail ? arsenalBuildings(world) : new Set();
  if (detail) scene.add(buildArsenal(world, detail));
  world.industrial = new Set([...world.industrial, ...customBuildings, ...sites]);
  // El torreón del Gran Hotel sigue apoyado en la altura de su fachada modelada.
  const rooftopModels = buildRooftops(world, rooftops ?? []);
  for (const i of cascoShells) world.industrial.add(i);
  scene.add(buildSanFrancisco(world, sanFrancisco), buildCascoBuildings(world, cascoBuildings), buildCaballero(world));
  const seamarks = buildSeamarks(world);
  const portPlaza = buildPortPlaza(world);
  const waterfront = buildWaterfront(world);
  const reyCourt = buildReyCourt(world);
  const plazaSpaces = buildPlazaSpaces(world);
  const elLago = buildLago(world);
  const streets = planStreets(world.data);
  const portRoad = waterfront.userData.replacesRoad;
  const replacesRoad = (road, x, z) => portRoad(road, x, z) || streets.replacesRoad(road, x, z) ||
    replacesLagoPath(road, x, z) || replacesRectoradoPath(road, x, z) ||
    (road.n === 'Plaza de Risueño' && pointInRing(x,z,RISUENO));
  await paintStage(76, 'Construyendo la ciudad…');
  const city = buildCity(world, replacesRoad, streets.halfLane);
  const editedFurniture = buildEditorObjects(world, edits);
  const districts = facadeDistricts(world, [elevations, ...axes.map(axis => axis.facades)]);
  await paintStage(80, 'Preparando calles y fachadas…');
  scene.add(
    city, districts.group, editedFurniture,
    buildPlazaBuildings(world, plazaLandmarks), plazaSpaces,
    elLago, buildRectorado(world, rectoradoLandmarks),
    buildEnsancheBuildings(world, ensancheLandmarks),
    buildDistricts(world, districtLandmarks),
    buildAlamedaBuildings(world, alamedaLandmarks),
    buildPaseoBuildings(world, paseoLandmarks),
    buildLandmarks(world), rooftopModels, monuments, seamarks, buildTunnels(world), buildBridges(world), buildGisbert(world), buildLiftArea(world), buildSites(world), buildPlaces(world), buildForts(world), buildCivic(world), buildAncient(world), buildOuter(world), buildHistoric(world), buildDetails(world, detail), buildStatues(world, detail), buildMemorials(world, detail),
  );
  await paintStage(84, 'Colocando arbolado y mobiliario…');
  const portTrees = waterfrontTrees(world);
  const managesSquares = (x,z) => managesPlazaTrees(x,z) || managesLagoTrees(x,z) || rectoradoManagesTrees(x,z);
  const furniture = buildProps(world, {
    trees: [...portTrees.trees, ...lagoTrees(), ...rectoradoPalms(),
      ...streetVegetation(world, streets).filter(({ x, z }) => !portTrees.manages(x, z) && !stationIslandsManageTrees(x, z) && !reyManagesTrees(x, z) && !managesSquares(x,z)),
      ...SAN_JOSE_TREES.map(([x, z]) => ({ x, z, kind: 'fan', palm: true, scale: 0.56 })), ...reyTrees(), ...coastTrees(), ...mandarachePalms()],
    manages: (x, z) => portTrees.manages(x, z) || streets.managesTrees(x, z) || stationIslandsManageTrees(x, z) || reyManagesTrees(x, z) || managesSquares(x,z),
    halfLane: streets.halfLane,
  });
  scene.add(furniture, buildSports(world, sports));
  scene.add(buildMarkings(world, marks), buildHarbour(world), buildNostromo(world), buildRipoll(world, ripoll), portPlaza, waterfront, buildDetailedCoast(world));
  scene.add(buildStreetPaving(world, streets), buildStreetObjects(world, streets, urbanObjects ?? []), buildRailStation(world), reyCourt);
  const modelStreaming = createModelStreaming(world, monuments, manifest, { onLoaded: creditModel });
  const marine = createMarine(world, sea);
  scene.add(marine.group);

  await paintStage(88, 'Preparando los vehículos…');
  const car = createCar(world.data.start);
  resetCar(world, car);
  const peralButton = document.getElementById('peral-visit');
  let museumView = false;
  const peralNearby = () => !car.air && !car.spec.water && Math.hypot(car.x - SALA_PERAL.entrance[0], car.z - SALA_PERAL.entrance[1]) < 42;
  function visitPeral(visit) {
    if (visit && !peralNearby()) return;
    museumView = visit;
    car.speed = 0;
    if (visit) sound.update(vehicle, 0, 0, car.spec.top);
    peralButton.textContent = visit ? 'Volver a la calle' : 'Ver el submarino Peral';
  }
  peralButton.addEventListener('click', () => visitPeral(!museumView));
  addEventListener('keydown', (event) => {
    if (museumView && event.key === 'Escape') visitPeral(false);
  });
  const traffic = createTraffic(world, { marks });
  const people = createPedestrians(world);
  const streetVehicles = [...traffic.cars, ...traffic.buses];
  const visual = createVisual({ renderer, scene, camera, daylight, city, furniture, traffic, people, districts });
  scene.add(traffic.group, people.group);
  // Después de todo lo sólido: las paradas se comprueban contra los obstáculos.
  const tours = createTours(world, {doc:null});
  const nav = createNavigation(world, { detail, guideStops:tours.sights });
  const auto = createAutoTour(world,nav,tours.sights);
  scene.add(nav.group);
  let vehicle;
  let model;
  const headlights = new THREE.SpotLight('#fff0cb', 0, 49, 0.48, 0.66, 1.65);
  headlights.name = 'Faros del jugador';
  scene.add(headlights, headlights.target);
  let beaconTime = 0;
  const vehicleModels = new Map();
  // Mancha en el suelo bajo el dron (la escena no usa mapas de sombras) y lo que ven el tráfico
  // y los peatones mientras vuela: un coche muy por encima de la calle.
  const shadow = airShadow();
  scene.add(shadow);
  const ghost = {};
  let roofScan;
  let first = true;
  let berth;
  let explorer;
  let guide;
  function startTour() {
    nav.cancel();
    guide?.cancel();
    if (!auto.start(car)) {
      Object.assign(car,createCar(world.data.start,car.spec),{air:null,tunnel:null,level:undefined});
      first=true;
      auto.start(car);
    }
  }
  function toggleTour() {
    if (nav.open || explorer.paused || explorer.photo) return;
    if (vehicle !== 'tuktuk' || explorer.walking) {choose('tuktuk');return;}
    guide.cancel();
    if (auto.active) auto.stop();
    else startTour();
  }
  document.getElementById('guide-tour').onclick = toggleTour;
  const parking = () => ({ x: car.x, z: car.z, heading: car.heading, tunnel: car.tunnel, level: car.level });
  let ashore = parking();
  const vehicleShortcuts = createVehicleShortcuts((id) => { if (!nav.open) choose(id); });
  function choose(id) {
    vehicleShortcuts.cancel();
    explorer?.leaveModes();
    auto.stop();
    guide?.cancel();
    const turbo = id === TURBO_DRONE.id;
    if (id === vehicle && id === 'tuktuk') { startTour(); return; }
    if ((!turbo && !Object.hasOwn(VEHICLES, id)) || id === vehicle) return;
    if (museumView) visitPeral(false);
    if (car.spec.water) {
      berth = { x: car.x, z: car.z, heading: car.heading };
      Object.assign(car, createCar(ashore, car.spec), ashore);
      wake.reset();
      first = true;
    } else if (!car.air) ashore = parking();
    vehicle = id;
    if (model) scene.remove(model);
    const modelId = turbo ? 'dron' : id;
    if (!vehicleModels.has(modelId)) vehicleModels.set(modelId, vehicleModel(modelId));
    model = vehicleModels.get(modelId);
    scene.add(model);
    car.spec = turbo ? TURBO_DRONE : VEHICLES[id];
    if (car.spec.water) {
      launchBoat(world, car, berth);
      nav.cancel();
      first = true;
    } else if (car.spec.fly) {
      // El dron despega de donde esté el coche; al dejarlo, el coche se posa donde quepa.
      if (!car.air) takeOff(world, car);
      // Los modelos propios (torres, cúpulas) suben la azotea que debe respetar el dron: se miden por trozos.
      roofScan ??= createRoofScan(world, scene.children.filter((c) => c.isGroup && c.children.length <= 100 && ![traffic.group, people.group, guide?.group, nav.group, model].includes(c)));
    } else if (car.air) land(world, car);
    document.body.dataset.mode = modelId;
    if (id === 'tuktuk') startTour();
    document.getElementById('turbo-mode').hidden = !turbo;
    // Uno más grande puede no caber donde estaba el anterior.
    if (!car.spec.water && !car.air && carBlocked(world, car.x, car.z, car.heading, car.spec.half, car.tunnel, car.level, car.spec.bike)) {
      resetCar(world, car);
    }
    for (const button of document.querySelectorAll('[data-vehicle]')) button.setAttribute('aria-pressed', button.dataset.vehicle === id);
    if (!turbo) {
      try { localStorage.setItem('vehiculo', id); } catch { /* sin almacenamiento */ }
    }
  }
  const reset = () => {
    explorer?.leaveModes();
    auto.stop();
    guide?.cancel();
    if (car.spec.water) {
      launchBoat(world, car);
      wake.reset();
      first = true;
      return;
    }
    resetCar(world, car);
    if (vehicle === 'tuktuk') startTour();
    if (car.air) takeOff(world, car);
  };
  const cycle = () => {
    const ids = Object.keys(VEHICLES);
    choose(ids[(ids.indexOf(vehicle) + 1) % ids.length]);
  };
  for (const button of document.querySelectorAll('[data-vehicle]')) {
    button.addEventListener('click', () => { choose(button.dataset.vehicle); button.blur(); });
  }
  document.getElementById('boat-reset').addEventListener('click', (event) => { reset(); event.currentTarget.blur(); });
  let saved;
  try { saved = localStorage.getItem('vehiculo'); } catch { /* sin almacenamiento */ }
  choose(pickVehicle(saved));

  const mini = document.getElementById('minimap');
  const mg = mini.getContext('2d');
  const SCALE = 0.9;
  const plan = createPlan(world, SCALE);

  const keys = new Set();
  let farCamera = false;

  let silent = false;
  try { silent = localStorage.getItem('silencio') === 'si'; } catch { /* sin almacenamiento */ }
  const sound = createSound({ muted: silent });
  const ambient = createAmbient(world, sound);
  guide = createGuide({scene, world, car, sound, auto, tours, current:()=>vehicle});
  explorer = createExplorer({ world, scene, camera, renderer, daylight, car, keys, tours, nav, traffic, auto, guide,
    choose, current: () => vehicle, getModel: () => model, visual,
    resetCamera: () => { first = true; if (museumView) visitPeral(false); } });
  const muteButton = document.getElementById('mute');
  const showMute = () => {
    muteButton.textContent = sound.muted ? '🔇 Sin sonido' : '🔊 Sonido';
    muteButton.setAttribute('aria-pressed', !sound.muted);
  };
  function toggleSound() {
    sound.setMuted(!sound.muted);
    guide.cancel();
    if (!sound.muted) auto.restartCommentary();
    showMute();
    try { localStorage.setItem('silencio', sound.muted ? 'si' : 'no'); } catch { /* sin almacenamiento */ }
  }
  showMute();
  const welcome = createWelcome({ current: () => vehicle, choose, daylight, sound, toggleSound, explorer });
  document.getElementById('home').onclick = () => {
    document.getElementById('options').close();
    keys.clear();
    vehicleShortcuts.cancel();
    welcome.open(true);
  };
  muteButton.addEventListener('click', () => { toggleSound(); muteButton.blur(); });
  const ring = () => { if (vehicle === 'bici') sound.bell(); };
  // El navegador exige una pulsación antes de dejar sonar nada.
  for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => {
    if (!welcome.visible) sound.unlock();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sound.context?.suspend();
    else if (!welcome.visible) sound.context?.resume();
  });
  // Interfaz oculta: solo la calle (y los créditos, que han de verse). Se recuerda entre visitas.
  const setClean = (on) => {
    document.body.classList.toggle('clean', on);
    try { localStorage.setItem('interfaz', on ? 'oculta' : 'visible'); } catch { /* sin almacenamiento */ }
  };
  const toggleClean = () => setClean(!document.body.classList.contains('clean'));
  try { if (localStorage.getItem('interfaz') === 'oculta') document.body.classList.add('clean'); } catch { /* sin almacenamiento */ }
  document.getElementById('ui-toggle').addEventListener('click', (e) => { toggleClean(); e.currentTarget.blur(); });
  addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.target?.closest?.('input, textarea, select, [contenteditable], dialog')) return;
    if (explorer.paused) return;
    if (explorer.photo) {
      if (event.code === 'Escape') explorer.exitPhoto();
      else keys.add(event.code);
      return;
    }
    if (event.code === 'KeyP') { explorer.open(); return; }
    if (event.code === 'KeyV' && !event.repeat) { explorer.toggleView(); return; }
    if (event.code === 'KeyF' && !event.repeat) { explorer.capture(); return; }
    if (event.code === 'KeyT' && !event.repeat) { toggleTour(); return; }
    if (event.code === 'Space' && event.target?.closest?.('button')) return;
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    keys.add(event.code);
    if (event.code === 'KeyR') reset();
    if (event.code === 'KeyC') farCamera = !farCamera;
    if (event.code === 'KeyM' && !event.repeat) toggleSound();
    if (event.code === 'KeyH' && !event.repeat) ring();
    if (event.code === 'KeyO' && !event.repeat) toggleClean();
    vehicleShortcuts.keydown(event);
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => { keys.clear(); vehicleShortcuts.cancel(); });
  for (const button of document.querySelectorAll('[data-key]')) {
    const code = button.dataset.key;
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      keys.add(code);
    });
    for (const type of ['pointerup', 'lostpointercapture', 'pointercancel']) button.addEventListener(type, () => keys.delete(code));
  }
  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  const held = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const pad = createPad({
    onFirstPerson: explorer.toggleView, onPhoto: explorer.capture,
    onCamera: () => { farCamera = !farCamera; },
    onReset: reset,
    onVehicle: cycle,
    onHorn: ring,
    onMap: () => nav.toggleMap(),
    onRoute: () => nav.cancel('Ruta cancelada.'),
    onStatus: (text) => { padEl.textContent = text; },
  });
  const input = () => {
    const keyboard = {
      throttle: held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'),
      steer: held('KeyA', 'ArrowLeft') - held('KeyD', 'ArrowRight'),
      handbrake: keys.has('Space'),
    };
    if (!car.air) return mergeInput(keyboard, pad.read());
    // Dron: Espacio o E suben, Shift o Q bajan (Ctrl+W cerraría la pestaña).
    return flightInput({ ...keyboard, rise: held('Space', 'KeyE'), fall: held('ShiftLeft', 'ShiftRight', 'KeyQ') }, pad.read());
  };

  const ground = (x, z) => Math.max(world.groundAt(x, z, car.tunnel, car.level), SEA_LIMIT) + 0.22;
  const eye = new THREE.Vector3();
  const target = new THREE.Vector3();

  // Cámara del dron: más lejos y más alta, y no atraviesa edificios ni terreno.
  const airEye = { x: 0, y: 0, z: 0 };
  function placeDroneCamera(dt) {
    const [back, up] = farCamera ? [26, 14] : car.spec.camera;
    droneCamera(world, car, back, up, airEye);
    eye.set(airEye.x, airEye.y, airEye.z);
    if (first) camera.position.copy(eye);
    else {
      camera.position.lerp(eye, 1 - Math.exp(-9 * dt));
      // El suavizado corta esquinas: si ha dejado la cámara dentro de algo, va directa a su sitio.
      if (inside(world, camera.position.x, camera.position.y, camera.position.z)) camera.position.copy(eye);
    }
    first = false;
    target.set(car.x + Math.sin(car.heading) * 6, car.air.y + 0.4, car.z + Math.cos(car.heading) * 6);
    camera.lookAt(target);
  }

  // Acerca la cámara si entre ella y el coche hay una fachada.
  function placeCamera(dt, y) {
    if (car.air) return placeDroneCamera(dt);
    if (auto.current?.centre) {
      const {id,centre:[x,z]} = auto.current;
      const [radius, rise, bearing, focus] = {
        cavite:[32,14,0.2,7], museonaval:[55,22,0.5,6], palacio:[48,25,0.58,10],
        castillo:[85,48,0.15,10], arqua:[92,34,0.3,4], teatro:[55,72,-2.3,3],
      }[id];
      const angle = bearing + (14-auto.remaining)*0.024;
      const base = world.heightAt(x,z);
      camera.position.set(x+Math.sin(angle)*radius,base+rise,z+Math.cos(angle)*radius);
      camera.lookAt(x,base+focus,z);
      first=true;
      return;
    }
    // La bajada entre muros no tiene techo: allí la cámara lejana sigue valiendo hasta cerca de la boca.
    const roofed = car.tunnel && tunnelFrame(car.tunnel, car.x, car.z).s > car.tunnel.open - 25;
    const far = farCamera && !roofed;
    const [back, up] = far ? [22, 16] : car.spec.camera;
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    let reach = back;
    for (let d = 1; d <= back; d += 0.5) {
      if (!far && !car.tunnel && world.buildingAt(car.x - fx * d, car.z - fz * d)) {
        reach = Math.max(2.5, d - 1);
        break;
      }
    }
    const x = car.x - fx * reach;
    const z = car.z - fz * reach;
    eye.set(x, Math.max(y + up + (back - reach) * 0.35, ground(x, z) + 1.5), z);
    if (car.tunnel) {
      // La cámara no sale del hueco del túnel.
      const { s, side } = tunnelFrame(car.tunnel, x, z);
      const limit = car.tunnel.half - 0.5;
      const back2 = Math.max(-limit, Math.min(limit, side)) - side;
      eye.x -= car.tunnel.u[1] * back2;
      eye.z += car.tunnel.u[0] * back2;
      if (s > car.tunnel.open - 1) eye.y = Math.min(eye.y, tunnelFloor(car.tunnel, s) + TUNNEL_HEIGHT - 0.6);
    }
    if (first) camera.position.copy(eye);
    else camera.position.lerp(eye, 1 - Math.exp(-7 * dt));
    first = false;
    const look = explorer.walking ? 1.2 : 6;
    target.set(car.x + fx * look, y + (explorer.walking ? 1.26 : 1.4), car.z + fz * look);
    camera.lookAt(target);
  }

  function drawMinimap() {
    if (document.body.classList.contains('clean')) return;
    mg.save();
    mg.fillStyle = '#1f6f8b';
    mg.fillRect(0, 0, mini.width, mini.height);
    mg.translate(mini.width / 2, mini.height / 2);
    plan.draw(mg, car.x, car.z, mini.width, mini.height);
    mg.rotate(Math.PI - car.heading);
    mg.fillStyle = '#c8232c';
    mg.strokeStyle = '#fff';
    mg.lineWidth = 2;
    mg.beginPath();
    mg.moveTo(0, -10);
    mg.lineTo(7, 8);
    mg.lineTo(-7, 8);
    mg.closePath();
    mg.fill();
    mg.stroke();
    mg.restore();
    guide.minimap(mg,SCALE);
    nav.drawMinimap(mg, car, SCALE);
  }

  function drawHud() {
    speedEl.textContent = Math.round(Math.abs(car.speed) * 3.6);
    // Altitud sobre lo que tenga debajo (suelo, mar o azotea); solo se ve con el dron.
    if (car.air) altEl.textContent = Math.round(car.air.agl);
    const near = car.spec.water ? null : world.nearestRoad(car.x, car.z, 2);
    streetEl.textContent = car.spec.water ? 'Bahía de Cartagena' : car.tunnel ? car.tunnel.n : near && near.d < 12 ? near.road.n ?? '' : '';
    let mark;
    for (const m of world.data.landmarks) {
      const d = Math.hypot(m.x - car.x, m.z - car.z);
      if (!mark || d < mark.d) mark = { m, d };
    }
    placeEl.textContent = mark ? `${mark.m.n} · ${Math.round(mark.d)} m` : '';
    drawClock();
  }

  function drawClock() {
    const time = clockLabel(daylight.hour);
    if (clockEl.textContent !== time) {
      clockEl.textContent = time;
      clockEl.setAttribute('aria-label', `Hora del juego ${time}. Pasar al siguiente momento del día`);
    }
  }

  function updateNight(dt) {
    beaconTime += dt;
    const level = THREE.MathUtils.smoothstep(1 - daylight.state.day, 0.24, 0.68);
    furniture.userData.setNight(level);
    editedFurniture.userData.setNight?.(level);
    reyCourt.userData.setNight(level);
    seamarks.userData.setNight(level, beaconTime);
    traffic.setNight(level);
    lightVehicle(model, headlights, level);
  }

  let last = performance.now();
  let frames = 0;
  function update(dt, visualDt = dt) {
    daylight.update(visualDt);
    sea.update(visualDt);
    marine.update(dt, car);
    portPlaza.userData.update(visualDt);
    peralButton.hidden = !museumView && !peralNearby();
    if (museumView) {
      const [x,z] = SALA_PERAL.camera;
      const y = world.heightAt(x,z) + 2.4;
      camera.position.set(x,y,z);
      camera.up.set(0,1,0);
      camera.lookAt(SALA_PERAL.look[0],y+0.18,SALA_PERAL.look[1]);
      return;
    }
    const drive = input();
    if (auto.active) auto.update(car,dt);
    else if (explorer.walking) explorer.stepWalk(drive, dt);
    else if (car.air) stepDrone(world, car, drive, dt);
    else if (car.spec.water) stepBoat(world, car, drive, dt);
    else stepCar(world, car, drive, dt);
    if (roofScan && !roofScan.done) roofScan.step(4);
    const seen = car.air || car.spec.water ? Object.assign(ghost, car, { level: 1e4 }) : car;
    traffic.update(dt, auto.active ? {...seen} : seen, people.walkers);
    people.update(dt, seen, streetVehicles);
    sound.update(explorer.walking ? 'bici' : car.air ? 'dron' : vehicle, explorer.walking ? 0 : car.speed, drive.throttle, car.spec.top, car.air ? Math.min(1, car.air.agl / car.spec.ceiling) : 0);
    guide.update(dt,explorer.walking,explorer.photo);
    nav.update(dt, car, car.spec.top);
    ambient.update(dt, car);
    explorer.check(dt);
    if (explorer.walking) {
      const y = ground(car.x,car.z);
      explorer.walkView(y,dt);
      if (!explorer.interior) placeCamera(dt,y);
      return;
    }
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    if (car.air) {
      // El dron: inclinado al avanzar, con las hélices girando y su mancha en el suelo.
      const { y: height, agl, pitch, roll } = car.air;
      model.position.set(car.x, height, car.z);
      model.rotation.set(pitch, car.heading, roll);
      spinRotors(model, dt, 60 + (20 * Math.abs(car.speed)) / car.spec.top);
      shadow.visible = true;
      shadow.position.set(car.x, height - agl + 0.25, car.z);
      shadow.scale.setScalar(0.9 + Math.min(agl, 40) * 0.05);
      shadow.material.opacity = 0.4 * Math.max(0.1, 1 - agl / 60);
      if (explorer.interior) explorer.view(height);
      else placeCamera(dt, height);
      return;
    }
    shadow.visible = false;
    if (car.spec.water) {
      const y = sea.heightAt(car.x, car.z);
      const front = sea.heightAt(car.x + fx * 1.8, car.z + fz * 1.8);
      const rear = sea.heightAt(car.x - fx * 1.8, car.z - fz * 1.8);
      const pitch = (rear - front) / 3.6 - Math.max(0, car.speed) * 0.003;
      const roll = THREE.MathUtils.clamp(-car.turning * car.speed * 0.015, -0.23, 0.23);
      model.position.set(car.x, y, car.z);
      model.rotation.set(pitch, car.heading, roll);
      wake.update(car, visualDt);
      if (explorer.interior) explorer.view(y);
      else placeCamera(dt, y);
      return;
    }
    const front = ground(car.x + fx * 1.5, car.z + fz * 1.5);
    const rear = ground(car.x - fx * 1.5, car.z - fz * 1.5);
    const left = ground(car.x + fz * 0.9, car.z - fx * 0.9);
    const right = ground(car.x - fz * 0.9, car.z + fx * 0.9);
    const y = (front + rear) / 2;
    model.position.set(car.x, y, car.z);
    // La moto se tumba hacia el lado de la curva.
    const lean = -Math.max(-0.5, Math.min(0.5, car.turning * car.speed * car.spec.lean));
    model.rotation.set(-Math.atan2(front - rear, 3), car.heading, Math.atan2(left - right, 1.8) + lean);
    if (explorer.interior) explorer.view(y);
    else placeCamera(dt, y);
  }
  function frame(now) {
    const elapsed = Math.max(0, (now - last) / 1000);
    last = now;
    guide.pause(welcome.visible || nav.open || explorer.paused || explorer.photo || museumView || document.hidden);
    if (welcome.visible || document.hidden) {
      if (!document.hidden) welcome.poll();
      requestAnimationFrame(frame);
      return;
    }
    if (nav.open || explorer.paused) {
      if (nav.open) pad.read();
      sound.update(car.air ? 'dron' : vehicle, 0, 0, car.spec.top);
      requestAnimationFrame(frame);
      return;
    }
    const visualDt = Math.min(0.25, elapsed);
    if (explorer.photo) {
      explorer.flyCamera(visualDt);
      districts.update(camera.position, 620);
    } else {
      const steps = Math.max(1, Math.ceil(visualDt / 0.04));
      for (let i = 0; i < steps; i++) update(visualDt / steps);
      updateNight(visualDt);
      visual.update(visualDt, car);
    }
    if (frames++ % 6 === 0) drawHud();
    drawMinimap();
    renderer.render(scene, camera);
    modelStreaming.update(camera);
    requestAnimationFrame(frame);
  }
  await paintStage(96, 'Dibujando el primer fotograma…');
  update(0);
  updateNight(0);
  drawHud();
  drawMinimap();
  renderer.render(scene, camera);
  await paintStage(100, 'Listo');
  status.remove();
  welcome.open();
  last = performance.now();
  requestAnimationFrame(frame);

  // Para pruebas desde la consola.
  window.__debug = { world, car, traffic, people, tours, auto, guide, nav, ambient, keys, sound, daylight, sea, renderer, scene, camera, explorer, visual, update, updateNight, render: () => { drawHud(); drawMinimap(); renderer.render(scene, camera); }, frames: () => frames };
}

start().catch((error) => {
  console.error(error);
  status.setAttribute?.('role', 'alert');
  status.textContent = error.message;
});
