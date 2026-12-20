// Aurora Mail Run — catalogue data: aircraft, liveries, routes, modes, rivals.
// Everything here is original to this game: names, places and numbers were
// invented for the mail-run fiction of lighthouse towns linked by seaplanes.

export const GAME_TITLE = 'AURORA MAIL RUN';
export const GAME_TAGLINE = 'Fly the lighthouse mail through dawn, storm and aurora';

export const AIRCRAFT = [
  { id: 'tern', name: 'Tern M-7', role: 'All-round mailplane', speed: 0.72, agility: 0.78, cargo: 6, hull: 0.7,
    blurb: 'The dependable harbour workhorse every lighthouse keeper knows by sound.',
    paint: { body: '#f4f1e6', accent: '#e4572e', wing: '#f7c548', glass: '#9fd8e8' } },
  { id: 'kestrel', name: 'Kestrel K-9', role: 'Ring-trial sprinter', speed: 0.94, agility: 0.96, cargo: 3, hull: 0.5,
    blurb: 'A nervous, brilliant sprinter built for threading gates at full song.',
    paint: { body: '#173f5f', accent: '#ffd166', wing: '#20639b', glass: '#bde0fe' } },
  { id: 'albatross', name: 'Albatross A-12', role: 'Long-haul freighter', speed: 0.62, agility: 0.55, cargo: 14, hull: 0.95,
    blurb: 'Carries a whole winter of letters, medicine and birthday cake in one hold.',
    paint: { body: '#e8e3d3', accent: '#2a9d8f', wing: '#264653', glass: '#a8dadc' } },
  { id: 'puffin', name: 'Puffin P-3', role: 'Rescue spotter', speed: 0.68, agility: 0.88, cargo: 5, hull: 0.66,
    blurb: 'Slow, sure and impossible to stall — the plane you want over a sinking boat.',
    paint: { body: '#22223b', accent: '#ff7b00', wing: '#f2e9e4', glass: '#caf0f8' } },
  { id: 'osprey', name: 'Osprey O-5', role: 'Storm courier', speed: 0.82, agility: 0.74, cargo: 8, hull: 0.88,
    blurb: 'Reinforced floats and a stubborn engine for weather nobody else flies in.',
    paint: { body: '#606c38', accent: '#dda15e', wing: '#283618', glass: '#d9ed92' } },
  { id: 'skua', name: 'Skua S-8', role: 'Night aurora runner', speed: 0.86, agility: 0.82, cargo: 6, hull: 0.72,
    blurb: 'Painted for the polar night, lit like a festival, quiet as falling snow.',
    paint: { body: '#3a0ca3', accent: '#4cc9f0', wing: '#7209b7', glass: '#b8f2e6' } },
  { id: 'heron', name: 'Heron H-4', role: 'Canyon glider', speed: 0.76, agility: 0.92, cargo: 4, hull: 0.58,
    blurb: 'Long wings that sip thermals and fold through slot canyons sideways.',
    paint: { body: '#f1fa8c', accent: '#c75146', wing: '#ead94c', glass: '#a2d2ff' } },
  { id: 'gannet', name: 'Gannet G-11', role: 'Champion racer', speed: 1.0, agility: 0.9, cargo: 4, hull: 0.62,
    blurb: 'The regatta winner three years running. Handle with respect and both hands.',
    paint: { body: '#ffffff', accent: '#d90429', wing: '#14213d', glass: '#8ecae6' } },
  { id: 'merlin', name: 'Merlin M-13', role: 'Airshow showplane', speed: 0.9, agility: 1.0, cargo: 2, hull: 0.55,
    blurb: 'Smoke trails, barrel rolls and a crowd that never sits down.',
    paint: { body: '#ffea00', accent: '#6a00f4', wing: '#ff8500', glass: '#caf0f8' } },
  { id: 'condor', name: 'Condor C-14', role: 'Heavy rescue lifter', speed: 0.58, agility: 0.5, cargo: 18, hull: 1.0,
    blurb: 'Lifts a whole field hospital. Lands like a falling cathedral, gently.',
    paint: { body: '#dee2e6', accent: '#c1121f', wing: '#495057', glass: '#a2d2ff' } },
  { id: 'firefly', name: 'Firefly F-6', role: 'Night post runner', speed: 0.8, agility: 0.86, cargo: 5, hull: 0.68,
    blurb: 'Lantern-lit wings for the midnight mail between sleeping towns.',
    paint: { body: '#10002b', accent: '#ffea00', wing: '#3c096c', glass: '#ffe66d' } },
  { id: 'orca', name: 'Orca O-15', role: 'Ocean crossing flagship', speed: 0.88, agility: 0.7, cargo: 12, hull: 0.92,
    blurb: 'Black and white and built for the longest water on the chart.',
    paint: { body: '#f8f9fa', accent: '#111111', wing: '#212529', glass: '#90e0ef' } },
  { id: 'phoenix', name: 'Phoenix P-16', role: 'Volcano courier', speed: 0.84, agility: 0.8, cargo: 7, hull: 0.9,
    blurb: 'Heat-shielded floats for ashfall runs over the caldera.',
    paint: { body: '#370617', accent: '#faa307', wing: '#9d0208', glass: '#ffba08' } },
  { id: 'auroraqueen', name: 'Aurora Queen A-17', role: 'Polar flagship', speed: 0.92, agility: 0.84, cargo: 9, hull: 0.86,
    blurb: 'The flagship of the night post, crowned in aurora green.',
    paint: { body: '#081c15', accent: '#52b788', wing: '#1b4332', glass: '#b7e4c7' } },
  { id: 'treasurehunter', name: 'Treasure T-18', role: 'Chart-and-compass hunter', speed: 0.78, agility: 0.9, cargo: 6, hull: 0.7,
    blurb: 'Old charts, brass compass, and a nose for buried gold.',
    paint: { body: '#7f4f24', accent: '#ffd60a', wing: '#936639', glass: '#caf0f8' } },
  { id: 'comet', name: 'Comet C-19', role: 'Record breaker', speed: 1.0, agility: 0.94, cargo: 3, hull: 0.6,
    blurb: 'Built to beat the sunrise from one lighthouse to the next.',
    paint: { body: '#03045e', accent: '#00b4d8', wing: '#0077b6', glass: '#caf0f8' } },
];

export const LIVERIES = [
  'Harbour Cream', 'Signal Orange', 'Aurora Violet', 'Fjord Teal', 'Regatta Red',
  'Midnight Post', 'Sunrise Gold', 'Glacier White', 'Canyon Clay', 'Storm Olive',
  'Lantern Amber', 'Polar Mint', 'Coral Reef', 'Ink & Brass', 'Cloud Grey',
  'Festival Magenta', 'Deep Lagoon', 'Ember Black', 'Paper Plane', 'Lighthouse Stripe',
  'Winter Camo', 'Tidepool', 'Volcano Ash', 'Meadow Green', 'Rainbow Post', 'Fireworks Night',
  'Lantern Festival', 'Orca Black', 'Condor Rescue', 'Merlin Show', 'Golden Hour', 'Silver Mist',
  'Copper Canyon', 'Emerald Fjord', 'Ruby Regatta', 'Sapphire Night', 'Phoenix Ember', 'Aurora Crown',
  'Treasure Map', 'Comet Trail', 'Whale Song', 'Castle Stone', 'Glacier Arch', 'Searchlight',
  'Formation Five', 'Golden Gate', 'Midnight Sun', 'Harbour Festival',
];

export const BIOMES = {
  fjord:   { label: 'Fjord dawn',      sky: ['#2b4c7e', '#7fb2d9', '#f7c873'], sun: '#ffd98e', water: '#1d5c73', low: '#3e7c4f', mid: '#5b8c5a', high: '#8a8d7a', peak: '#f4f6f5', fog: 'rgba(247,200,115,0.16)' },
  aurora:  { label: 'Aurora night',    sky: ['#03071e', '#0b2545', '#13315c'], sun: '#e0fbfc', water: '#0a2e4f', low: '#123524', mid: '#1b4332', high: '#40916c', peak: '#eaf6f6', fog: 'rgba(80,255,190,0.10)' },
  canyon:  { label: 'Canyon sunset',   sky: ['#5f0f40', '#c75146', '#f2a65a'], sun: '#ffe8b6', water: '#2e6f73', low: '#9c6644', mid: '#b08968', high: '#cb997e', peak: '#ffe5d9', fog: 'rgba(242,166,90,0.18)' },
  tropic:  { label: 'Tropical noon',   sky: ['#118ab2', '#48cae4', '#caf0f8'], sun: '#fff3b0', water: '#0096c7', low: '#40916c', mid: '#74c69d', high: '#b7b327', peak: '#fefae0', fog: 'rgba(202,240,248,0.14)' },
  volcano: { label: 'Volcano dusk',    sky: ['#1a1a2e', '#53354a', '#e94560'], sun: '#ffb4a2', water: '#274156', low: '#3d405b', mid: '#5f6c5d', high: '#8d6e63', peak: '#e0e1dd', fog: 'rgba(233,69,96,0.12)' },
  autumn:  { label: 'Autumn valley',   sky: ['#355070', '#b56576', '#eaac8b'], sun: '#ffe5b4', water: '#2a6f97', low: '#606c38', mid: '#bc6c25', high: '#dda15e', peak: '#fefae0', fog: 'rgba(234,172,139,0.16)' },
  arctic:  { label: 'Arctic morning',  sky: ['#4361ee', '#90e0ef', '#ffffff'], sun: '#ffffff', water: '#3a86a8', low: '#caf0f8', mid: '#ade8f4', high: '#e0fbfc', peak: '#ffffff', fog: 'rgba(255,255,255,0.20)' },
  lagoon:  { label: 'Lagoon evening',  sky: ['#240046', '#7b2cbf', '#ff8500'], sun: '#ffd60a', water: '#3c096c', low: '#2d6a4f', mid: '#40916c', high: '#95d5b2', peak: '#f1fa8c', fog: 'rgba(255,133,0,0.12)' },
};

export const ROUTES = [
  { id: 'r01', name: 'Dawn Fjord Post', biome: 'fjord', from: 'Kittiwake Harbour', to: 'Lantern Rock', legs: 48, wind: 0.3, traffic: 0.4, note: 'First light over glass water; the classic training run.' },
  { id: 'r02', name: 'Aurora Letter Line', biome: 'aurora', from: 'Polaris Dock', to: 'Vigil Light', legs: 60, wind: 0.5, traffic: 0.3, note: 'Fly under the green fire with the town lights below.' },
  { id: 'r03', name: 'Ember Canyon Courier', biome: 'canyon', from: 'Redwall Strip', to: 'Sundown Mesa', legs: 54, wind: 0.6, traffic: 0.2, note: 'Thread the slot canyon before the sun drops.' },
  { id: 'r04', name: 'Coral Atoll Express', biome: 'tropic', from: 'Palmwater Bay', to: 'Turtle Cay', legs: 44, wind: 0.25, traffic: 0.7, note: 'Boats, balloons and water landings between reefs.' },
  { id: 'r05', name: 'Ashfall Medicine Run', biome: 'volcano', from: 'Cinder Port', to: 'Emberwatch', legs: 52, wind: 0.8, traffic: 0.25, note: 'Volcanic thermals lift you — and try to drop you.' },
  { id: 'r06', name: 'Harvest Valley Mail', biome: 'autumn', from: 'Orchard Field', to: 'Coppermill', legs: 46, wind: 0.35, traffic: 0.5, note: 'Golden fields, river bends and a forgiving tailwind.' },
  { id: 'r07', name: 'Iceberg Post Road', biome: 'arctic', from: 'Frosthaven', to: 'White Vigil', legs: 58, wind: 0.55, traffic: 0.2, note: 'White on white: trust the instruments, not your eyes.' },
  { id: 'r08', name: 'Lagoon Festival Run', biome: 'lagoon', from: 'Violet Quay', to: 'Firefly Isle', legs: 50, wind: 0.3, traffic: 0.9, note: 'Deliver the festival lanterns before the first song.' },
  { id: 'r09', name: 'Stormwall Crossing', biome: 'fjord', from: 'Gale Harbour', to: 'Widow Light', legs: 64, wind: 1.0, traffic: 0.35, note: 'The run that made the Osprey famous. Hold on.' },
  { id: 'r10', name: 'Midnight Sun Circuit', biome: 'aurora', from: 'Solstice Dock', to: 'Eternal Dawn', legs: 72, wind: 0.45, traffic: 0.45, note: 'A full circuit that never quite gets dark.' },
  { id: 'r11', name: 'Canyon of Bells', biome: 'canyon', from: 'Bellrock', to: 'Echo Landing', legs: 56, wind: 0.5, traffic: 0.3, note: 'Every gate chimes. Fly the whole song clean.' },
  { id: 'r12', name: 'Monsoon Post', biome: 'tropic', from: 'Rainharbour', to: 'Monsoon Cay', legs: 62, wind: 0.9, traffic: 0.6, note: 'Rain squalls, sudden calms and very wet mail.' },
  { id: 'r13', name: 'The Long White Night', biome: 'arctic', from: 'Aurora Station', to: 'Last Light', legs: 80, wind: 0.65, traffic: 0.15, note: 'The longest route on the board. Bring cocoa.' },
  { id: 'r14', name: 'Regatta Grand Tour', biome: 'lagoon', from: 'Champion Quay', to: 'Champion Quay', legs: 68, wind: 0.4, traffic: 1.0, note: 'Every rival, every balloon, one golden trophy.' },
  { id: 'r15', name: 'Rainbow Fjord Run', biome: 'fjord', from: 'Prism Harbour', to: 'Spectrum Light', legs: 52, wind: 0.3, traffic: 0.55, note: 'Chase the rainbow arch from gate to gate.' },
  { id: 'r16', name: 'Lantern Night Post', biome: 'lagoon', from: 'Firefly Quay', to: 'Moonrise Isle', legs: 58, wind: 0.25, traffic: 0.8, note: 'A river of floating lanterns lights the way home.' },
  { id: 'r17', name: 'Airshow Bay Circuit', biome: 'tropic', from: 'Showground Bay', to: 'Showground Bay', legs: 46, wind: 0.2, traffic: 1.0, note: 'Smoke, fireworks and ten thousand cheering hats.' },
  { id: 'r18', name: 'Aurora Crown Expedition', biome: 'aurora', from: 'Crown Station', to: 'Zenith Light', legs: 84, wind: 0.6, traffic: 0.2, note: 'The crown of the polar night, for master pilots only.' },
  { id: 'r19', name: 'Whale Song Crossing', biome: 'tropic', from: 'Songbay', to: 'Fluke Island', legs: 54, wind: 0.3, traffic: 0.75, note: 'Fly with the whales on their ancient road.' },
  { id: 'r20', name: 'Castle Rock Post', biome: 'autumn', from: 'Castle Rock', to: 'Bannerfield', legs: 50, wind: 0.4, traffic: 0.45, note: 'Deliver the royal mail past towers and banners.' },
  { id: 'r21', name: 'Glacier Arch Run', biome: 'arctic', from: 'Archhaven', to: 'Blue Cathedral', legs: 62, wind: 0.5, traffic: 0.25, note: 'Through arches of blue ice older than the towns.' },
  { id: 'r22', name: 'Grand Lighthouse Tour', biome: 'fjord', from: 'First Light', to: 'Last Light', legs: 96, wind: 0.55, traffic: 0.85, note: 'Every lighthouse on the chart in one legendary tour.' },
];

export const MODES = [
  { id: 'mail', name: 'Mail Run', icon: '✉', desc: 'Thread every glowing gate, then land the mail at the lighthouse strip.' },
  { id: 'rings', name: 'Ring Trial', icon: '◎', desc: 'Pure time trial: 60 gates, split times, ghost of your best run.' },
  { id: 'rescue', name: 'Rescue Drop', icon: '✚', desc: 'Spot the beacon, line up low and drop supplies into the target ring.' },
  { id: 'storm', name: 'Storm Courier', icon: '⚡', desc: 'Gusts, rain squalls and thermals. Deliver before the weather closes in.' },
  { id: 'landing', name: 'Landing Challenge', icon: '⚓', desc: 'Short strips, crosswinds and water landings scored on gentleness.' },
  { id: 'free', name: 'Free Flight', icon: '☁', desc: 'No clock, no gates. Explore, buzz the balloons, chase the aurora.' },
  { id: 'airshow', name: 'Airshow', icon: '🎆', desc: 'Smoke trails, fireworks and crowd-pleasing gates over the bay.' },
  { id: 'nightpost', name: 'Night Post', icon: '🏮', desc: 'Lantern-lit midnight deliveries between sleeping lighthouse towns.' },
  { id: 'formation', name: 'Formation Display', icon: '✈', desc: 'Hold the V with the display team through smoke and fireworks.' },
  { id: 'treasure', name: 'Treasure Hunt', icon: '🗺', desc: 'Golden gates hide chart fragments. Collect them all, find the gold.' },
];

export const RIVALS = [
  { name: 'Maren Voss', call: 'LANTERN-1', skill: 0.97, colour: '#ffd166' },
  { name: 'Ilya Petrov', call: 'NORTHWIND', skill: 0.93, colour: '#4cc9f0' },
  { name: 'Sana Iqbal', call: 'MONSOON', skill: 0.91, colour: '#ff7b00' },
  { name: 'Tomas Rey', call: 'CANYON CAT', skill: 0.88, colour: '#e4572e' },
  { name: 'Aiko Tan', call: 'PAPER CRANE', skill: 0.86, colour: '#f1fa8c' },
  { name: 'Bram Dekker', call: 'TIDEWATER', skill: 0.83, colour: '#2a9d8f' },
  { name: 'Lucia Mar', call: 'FIREFLY', skill: 0.80, colour: '#ff5d8f' },
  { name: 'Old Fenwick', call: 'GREY GULL', skill: 0.77, colour: '#adb5bd' },
  { name: 'Freya Lind', call: 'AURORA QUEEN', skill: 0.95, colour: '#80ffdb' },
  { name: 'Diego Sol', call: 'EMBER', skill: 0.89, colour: '#ff8500' },
  { name: 'Mei Chen', call: 'LANTERN', skill: 0.85, colour: '#ffe66d' },
  { name: 'Kofi Mensah', call: 'TRADEWIND', skill: 0.82, colour: '#95d5b2' },
  { name: 'Ingrid Solberg', call: 'GLACIER', skill: 0.94, colour: '#caf0f8' },
  { name: 'Rafael Ortiz', call: 'PHOENIX', skill: 0.9, colour: '#faa307' },
  { name: 'Yuki Mori', call: 'COMET', skill: 0.87, colour: '#00b4d8' },
  { name: 'Captain Wren', call: 'OLD LIGHT', skill: 0.84, colour: '#e9c46a' },
];

export const WEATHER = [
  { id: 'clear', name: 'Clear', gust: 0.1, rain: 0, fog: 0.1 },
  { id: 'breeze', name: 'Sea breeze', gust: 0.35, rain: 0, fog: 0.2 },
  { id: 'squall', name: 'Rain squalls', gust: 0.7, rain: 0.8, fog: 0.55 },
  { id: 'gale', name: 'Gale', gust: 1.0, rain: 0.4, fog: 0.4 },
  { id: 'aurora', name: 'Aurora calm', gust: 0.15, rain: 0, fog: 0.05 },
];

export const CARGO = [
  'love letters', 'medicine', 'birthday cake', 'lighthouse oil', 'winter seeds',
  'wedding rings', 'sheet music', 'hot cocoa', 'spare propellers', 'festival lanterns',
  'exam results', 'baby clothes', 'radio valves', 'map updates', 'honey jars',
];

export const ACHIEVEMENTS = [
  'First Delivery', 'Gate Threader', 'Storm Rider', 'Aurora Chaser', 'Gentle Touchdown',
  'Canyon Singer', 'Rescue Angel', 'Regatta Champion', 'Night Owl', 'Tailwind Master',
  'Perfect Circuit', 'Lighthouse Friend',
];

export function routeById(id) { return ROUTES.find((r) => r.id === id) || ROUTES[0]; }
export function aircraftById(id) { return AIRCRAFT.find((a) => a.id === id) || AIRCRAFT[0]; }
export function modeById(id) { return MODES.find((m) => m.id === id) || MODES[0]; }
export function totalLegs() { return ROUTES.reduce((sum, r) => sum + r.legs, 0); }
export function catalogueSummary() {
  return `${AIRCRAFT.length} aircraft · ${ROUTES.length} routes · ${totalLegs()} gates · ${MODES.length} modes · ${LIVERIES.length} liveries`;
}
