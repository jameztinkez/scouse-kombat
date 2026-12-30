// ============================================================================
//  THE ROSTER.  One entry = one fighter. Add an entry and they appear on the
//  map, in the ladder and in the fights. No other file needs touching.
//
//  venue    name shown on the sign, pos [x, z] in metres, arena radius
//  look     read by fighter.js  (skin, hair, top, legs, extras...)
//  stats    power / speed / reach / hp are multipliers around 1
//  special  kind: 'throw' (projectile) | 'charge' | 'spin'
//  ambush   'alley' or 'night': also jumps you while you're wandering
//
//  These are affectionate cartoon parodies with made-up names, not portraits.
// ============================================================================

export const PLAYERS = [
  {
    id: 'p-joe', name: 'JOE', tag: 'Six foot of elbows. Business up front, party at the back.', stats: { power: .96, speed: 1.1, reach: 1.12, hp: .96 },
    look: { skin: '#e3b193', eyes: '#5b4630', hair: 'mullet', hairCol: '#4b2f1c', glasses: 'square', stubble: .22, top: 'denim', topCol: '#33496a', shirtCol: '#f0eee8', paint: 'denim', legs: 'skinny', legCol: '#1d1f26', belt: '#1a1310', shoe: '#efece6', build: .8, muscle: .8, scale: 1.075, face: { jaw: .92, noseLen: 1.5, chin: 1, wide: .96, scowl: .3, hl: .196 } },
    special: { kind: 'spin', name: 'MULLET WHIPLASH' }, win: 'Me glasses never even moved.',
  },
  {
    id: 'mic', name: 'MIC', tag: 'Long-haul trucker. The hair adds a foot.', stats: { power: 1.18, speed: .9, reach: 1.03, hp: 1.12 },
    look: { skin: '#dca280', eyes: '#4f86b8', hair: 'quiff', hairCol: '#d8b566', browCol: '#8a6428', stubble: .18, beardCol: '#a87a3a', top: 'check', topCol: '#b3261f', shirtCol: '#f3f1ec', paint: 'plaid', legs: 'jeans', legCol: '#38557f', belt: '#4a2c17', shoe: '#7a5230', boots: 1, build: 1.27, muscle: 1.28, fat: .25, scale: 1.04, face: { jaw: 1.1, chin: 1.35, nose: 1.1, wide: 1.05, scowl: .45, lid: .3 } },
    special: { kind: 'throw', item: 'tyre', name: 'SPARE TYRE' }, win: 'Hurts being this handsome.',
  },
  {
    id: 'james', name: 'JAMES', tag: 'No hair. No small talk. No survivors.', stats: { power: 1.1, speed: 1.06, reach: 1, hp: 1.02 },
    look: { skin: '#d79f80', eyes: '#6b5a3c', hair: 'none', hairCol: '#4a3a2e', shave: 1, stubble: .85, browA: .8, top: 'henley', topCol: '#3b4038', trim: '#15171b', legs: 'jeans', legCol: '#1d2432', belt: '#17110d', shoe: '#1c1613', boots: 1, build: 1.08, muscle: 1.24, face: { jaw: 1.12, chin: 1.18, nose: 1.16, noseLen: 1.3, brow: .1492, scowl: 1.2, lid: .8, eye: .8, age: .55, brows: 1.1, lips: .8, cheek: .3 } },
    special: { kind: 'charge', name: 'THE GETAWAY' }, ai: { prefer: 'kick' }, win: 'Told you. Rule one.',
  },
  {
    id: 'jay', name: 'JAY', tag: 'Can\'t see you through the fringe. Doesn\'t need to.', stats: { power: .98, speed: 1.14, reach: 1, hp: .98 },
    look: { skin: '#cf9468', eyes: '#4a3323', hair: 'fringe', hairCol: '#1d1311', smoky: 1, lipCol: '#c98c7c', top: 'knit', topCol: '#17171b', legs: 'skinny', legCol: '#101115', shoe: '#131112', boots: 1, build: .88, female: 1, earrings: 1, face: { scowl: .2, jaw: .88, wide: .98, age: .22, eye: 1.18 } },
    special: { kind: 'throw', item: 'letter', name: 'YOU\'RE BANISHED' }, win: 'Faithful. One hundred percent.',
  },
  {
    id: 'ann', name: 'ANN', tag: 'Red hair, red lippy, red mist. In her glory era.', stats: { power: 1.02, speed: 1.02, reach: 1.02, hp: 1.02 },
    look: { skin: '#eec3a8', eyes: '#4d86a8', hair: 'waves', hairCol: '#8c2a14', browCol: '#7a3a20', lipCol: '#c0142c', smoky: .22, freckles: 1, top: 'sequin', topCol: '#1b2a5e', shirtCol: '#f6f3ee', legs: 'skinny', legCol: '#17181e', belt: '#caa24a', shoe: '#8d1220', boots: 1, build: .9, muscle: .8, fat: .12, female: 1, pearls: 1, earrings: 1, extra: 'handbag', face: { age: .85, jaw: .88, cheek: .5, scowl: .15, eye: 1.08 } },
    special: { kind: 'spin', item: 'bag', name: 'THE HANDBAG ERA' }, win: 'Respect your elders, love.',
  },
];

export const OPPONENTS = [
  {
    id: 'tony', name: 'TONY "THE BOMBER" BELLOW', short: 'TONY BELLOW', stats: { power: 1.14, speed: .98, reach: 1.02, hp: 1.05 },
    venue: { name: 'THE ECHO ARENA', short: 'Echo Arena', pos: [-67, 483], r: 9, colour: '#38b6ff' },
    look: { skin: '#dca484', eyes: '#5a4630', hair: 'crop', hairCol: '#2b1d14', stubble: .9, top: 'bare', legs: 'shorts', legCol: '#1c47b8', trim: '#ffffff', shoe: '#f1f0ec', boots: 1, gloves: '#1c47b8', build: 1.14, muscle: 1.16, fat: .3, face: { jaw: 1.12, nose: 1.22, wide: 1.04, scowl: .9, lid: .3, cheek: .4 } },
    special: { kind: 'charge', name: 'THE BIG BOMB' }, ai: { aggro: .72, block: .5, prefer: 'punch' },
    intro: 'I\'ve headlined this gaff, lad. You couldn\'t headline a karaoke.', win: 'That\'s for the whole city, that!', lose: 'Fair play. That was a proper dig.',
  },
  {
    id: 'molly', name: 'MOLLY "MEATBOMB" McSCRAP', short: 'MOLLY McSCRAP', stats: { power: 1.04, speed: 1.14, reach: .95, hp: 1 },
    venue: { name: 'ROYAL ALBERT DOCK', short: 'Albert Dock', pos: [-54, 95], r: 8, colour: '#ff5a36' },
    look: { skin: '#e6b08f', eyes: '#5f8fb0', hair: 'braids', hairCol: '#b8894a', top: 'crop', topCol: '#c81f26', trim: '#c81f26', legs: 'shorts', legCol: '#16181d', shoe: 'bare', gloves: '#1a1b20', mma: 1, build: .95, muscle: 1.2, female: 1, face: { jaw: 1, cheek: .7, scowl: .7, nose: .95 } },
    special: { kind: 'throw', item: 'meatball', name: 'SPICY MEATBALL' }, ai: { aggro: .85, block: .35, prefer: 'punch' },
    intro: 'Come \'ed then! I\'ve got tea on in ten minutes!', win: 'MEATBOMB, BABY! WOOO!', lose: 'Aw, that was boss. Go again?',
  },
  {
    id: 'moptop', name: 'MICKEY MOP-TOP', short: 'MICKEY MOP-TOP', stats: { power: .92, speed: 1.1, reach: 1.06, hp: .95 },
    venue: { name: 'PIER HEAD', short: 'Pier Head', pos: [-300, -168], r: 9, colour: '#ffd23e' },
    look: { skin: '#ecc0a2', eyes: '#5a3d28', hair: 'moptop', hairCol: '#2a1a11', top: 'suit', topCol: '#2f333d', shirtCol: '#f5f4f0', tie: '#0d0d10', legs: 'trousers', legCol: '#2f333d', shoe: '#0e0d0d', boots: 1, build: .9, extra: 'guitar', face: { noseLen: 1.3, scowl: .1, jaw: .95 } },
    special: { kind: 'spin', item: 'guitar', name: 'TWIST AND CLOUT' }, ai: { aggro: .5, block: .5, prefer: 'kick' },
    intro: 'I was nearly in the band, y\'know. Fifth. Maybe ninth.', win: 'Yeah, yeah, and indeed, yeah.', lose: 'It\'s been a hard day\'s... ow.',
  },
  {
    id: 'cilla', name: 'SURPRISE CILLA', short: 'SURPRISE CILLA', stats: { power: .98, speed: 1.02, reach: 1.02, hp: 1 },
    venue: { name: 'MATHEW STREET', short: 'Mathew Street', pos: [283, -427], r: 5.5, colour: '#ff4fa3' },
    look: { skin: '#efc3a8', eyes: '#5b7f56', hair: 'bouffant', hairCol: '#93301a', browCol: '#7a3a20', lipCol: '#c22448', smoky: .3, top: 'dress', topCol: '#d8247c', trim: '#f7cfe2', legs: 'none', legCol: '#000', shoe: '#d8247c', build: .9, female: 1, earrings: 1, pearls: 1, face: { age: .35, jaw: .92, wide: .98, scowl: .1, noseLen: 1.25, lips: 1.35 } },
    special: { kind: 'throw', item: 'heart', name: 'BLIND DATE' }, ai: { aggro: .55, block: .55, prefer: 'kick' },
    intro: 'What\'s yer name and where d\'ya come from? Actually, don\'t care, chuck.', win: 'Lorra lorra bruises there, chuck!', lose: 'Well. That was a surprise, surprise.',
  },
  {
    id: 'joe', name: 'BIG MAYOR JOE', short: 'BIG MAYOR JOE', stats: { power: 1.22, speed: .84, reach: 1.02, hp: 1.15 },
    venue: { name: 'THE TOWN HALL', short: 'Town Hall', pos: [28, -505], r: 7, colour: '#ffb01f' },
    look: { skin: '#e2a88a', eyes: '#5d7280', hair: 'balding', hairCol: '#b9b4ac', top: 'robe', topCol: '#9c1420', trim: '#cfc8b6', shirtCol: '#f3f1ea', tie: '#1b2a55', legs: 'trousers', legCol: '#22242c', shoe: '#101012', build: 1.24, muscle: .95, fat: .95, chain: 1, face: { age: .8, cheek: 1.6, jaw: 1.2, wide: 1.07, nose: 1.15, scowl: .6 } },
    special: { kind: 'throw', item: 'bill', name: 'COUNCIL TAX BILL' }, ai: { aggro: .5, block: .6, prefer: 'punch' },
    intro: 'This battering has been approved by full council.', win: 'Motion carried!', lose: 'I\'d like that struck from the minutes.',
  },
  {
    id: 'steve', name: 'METRO STEVE', short: 'METRO STEVE', stats: { power: 1.04, speed: 1.05, reach: 1, hp: 1.05 },
    venue: { name: 'JAMES STREET STATION', short: 'James Street', pos: [-59, -190], r: 9, colour: '#ffe600' },
    look: { skin: '#e4b092', eyes: '#58788a', hair: 'short', hairCol: '#8f8981', glasses: 'square', top: 'suit', topCol: '#27406f', shirtCol: '#f4f4f2', tie: '#e6b717', legs: 'trousers', legCol: '#27406f', shoe: '#1a120c', build: 1.02, fat: .2, extra: 'lanyard', face: { age: .62, jaw: 1.05, scowl: .4 } },
    special: { kind: 'charge', name: 'THE 17:42 TO ORMSKIRK' }, ai: { aggro: .62, block: .6, prefer: 'kick' },
    intro: 'Mind the gap, lad. The one where yer teeth were.', win: 'Fully integrated. Like me buses.', lose: 'We apologise for the delay to this mayor.',
  },
  {
    id: 'paddy', name: 'PADDY "THE BADLAD" PIMBLE', short: 'PADDY PIMBLE', stats: { power: 1.08, speed: 1.14, reach: 1.03, hp: 1.05 },
    venue: { name: 'LIVERPOOL ONE', short: 'Liverpool ONE', pos: [186, -85], r: 9, colour: '#43e27a' },
    look: { skin: '#ecbd9d', eyes: '#5f93bb', hair: 'blondmop', hairCol: '#d9b25c', browCol: '#9a7234', stubble: .12, top: 'bare', legs: 'shorts', legCol: '#e9e6df', trim: '#b91f26', shoe: 'bare', gloves: '#131418', mma: 1, build: 1, muscle: 1.12, face: { noseLen: 1.1, cheek: .3, scowl: .35, lips: 1.1 } },
    special: { kind: 'charge', name: 'FLYING SCOUSE KNEE' }, ai: { aggro: .85, block: .5, prefer: 'kick' },
    intro: 'Scousers don\'t get knocked out, lad. We knock out. Then we get a Maccies.', win: 'I\'m the new king, lad! Now where\'s me scran?', lose: 'Yer alright you, y\'know. Goin\' for a scran?',
  },
  {
    id: 'brian', name: 'BRIAN', short: 'BRIAN', unlock: true, stats: { power: 1.12, speed: 1.06, reach: 1.16, hp: 1 },
    venue: { name: 'DALE STREET', short: 'Dale Street', pos: [194, -556], r: 7, colour: '#ffffff' },
    // 5ft 4in and not to be messed with
    look: { skin: '#dfa888', eyes: '#5b7a92', hair: 'short', hairCol: '#77706a', hat: 'flatcap', hatCol: '#7a6c54', stubble: .16, top: 'sheepskin', topCol: '#9a6436', trim: '#cdbf9f', shirtCol: '#c9d3dc', tie: '#8c1c28', legs: 'trousers', legCol: '#3c3f49', shoe: '#2a1c14', build: 1, fat: .35, scale: .905, extra: 'bat', gold: 1, swagger: 1, face: { age: .75, cheek: .8, jaw: 1.06, nose: 1.1, scowl: .15 } },
    special: { kind: 'spin', item: 'bat', name: 'ROUNDERS RULES' }, ai: { aggro: .75, block: .55, prefer: 'punch' },
    tag: 'Five foot four. Baseball bat. Any questions?',
    intro: 'Five foot four of pure class, me. The bat\'s just for the paperwork.', win: 'And stay off my street.', lose: 'Not bad, kid. Now help me find me bat.',
  },
  {
    id: 'bishop', name: 'JOHN BISHOPRIC', short: 'JOHN BISHOPRIC', stats: { power: .98, speed: 1.06, reach: 1.06, hp: 1 },
    venue: { name: 'EXCHANGE FLAGS', short: 'Exchange Flags', pos: [-33, -585], r: 8, colour: '#c78bff' },
    look: { skin: '#e0a98a', eyes: '#54707f', hair: 'short', hairCol: '#6d5f54', stubble: .3, top: 'denim', topKind: 'cotton', topCol: '#22242b', shirtCol: '#8d9298', legs: 'jeans', legCol: '#33486b', belt: '#241810', shoe: '#e9e6de', build: .98, scale: 1.03, extra: 'mic', face: { age: .55, jaw: 1.02, noseLen: 1.45, chin: 1.15, scowl: .1, wide: .97 } },
    special: { kind: 'throw', item: 'mic', name: 'MIC DROP' }, ai: { aggro: .55, block: .6, prefer: 'kick' },
    intro: 'So I says to him, I says, "you\'re about to get battered", and he goes: "who?"', win: 'Thank you, you\'ve been a lovely punchbag!', lose: 'Tough crowd. Really tough crowd.',
  },
  {
    id: 'wayne', name: 'WAYNE LOONEY', short: 'WAYNE LOONEY', stats: { power: 1.18, speed: 1.02, reach: .98, hp: 1.1 },
    venue: { name: 'DERBY SQUARE', short: 'Derby Square (blue corner)', pos: [100, -255], r: 9, colour: '#3f7bff' },
    look: { skin: '#e9b394', eyes: '#5b86a8', hair: 'crop', hairCol: '#4a3526', stubble: .62, top: 'kit', topCol: '#1746b0', trim: '#ffffff', num: '18', short2: 'LOONEY', paint: 'kit', legs: 'shorts', legCol: '#f1f0ec', shoe: '#17171a', socks: '#1746b0', build: 1.16, muscle: 1.1, fat: .42, face: { jaw: 1.15, wide: 1.06, cheek: .8, scowl: .85, nose: 1.1 } },
    special: { kind: 'charge', name: 'THE OVERHEAD' }, ai: { aggro: .82, block: .4, prefer: 'kick' },
    intro: 'Remember the name! No? Well you\'ll remember this.', win: 'Once a blue, always a bruise.', lose: 'Ref! REF! He\'s had me there!',
  },
  {
    id: 'stevie', name: 'STEVIE GERRARDED', short: 'STEVIE GERRARDED', stats: { power: 1.12, speed: 1.1, reach: 1.06, hp: 1.05 },
    venue: { name: 'PARADISE STREET', short: 'Paradise Street (red corner)', pos: [376, 68], r: 9, colour: '#ff3030' },
    look: { skin: '#e4ad8c', eyes: '#54707f', hair: 'short', hairCol: '#4a3324', stubble: .25, top: 'kit', topCol: '#b8121e', trim: '#ffffff', num: '8', short2: 'GERRARDED', paint: 'kit', legs: 'shorts', legCol: '#b8121e', shoe: '#efeeea', socks: '#b8121e', build: 1.02, muscle: 1.08, armband: 1, face: { jaw: 1.02, noseLen: 1.2, scowl: 1, brow: .151, lid: .35, age: .25 } },
    special: { kind: 'throw', item: 'football', name: 'THIRTY-YARD SCREAMER' }, ai: { aggro: .72, block: .6, prefer: 'kick' },
    intro: 'This does not slip now, lad. Listen. This does not slip.', win: 'Three-nil down? Doesn\'t matter. I always come back.', lose: 'I\'ve only gone and slipped, haven\'t I.',
  },
  {
    id: 'goblin', name: 'GUMMY THE ALLEY GOBLIN', short: 'GUMMY', stats: { power: .86, speed: 1.24, reach: .86, hp: .85 }, ambush: 'alley',
    venue: { name: 'HACKINS HEY', short: 'Any alley', pos: [90, -588], r: 3.6, colour: '#8cff3a' },
    look: { skin: '#7f9c45', eyes: '#c0461a', hair: 'wisps', hairCol: '#4f4a2a', top: 'rags', topCol: '#5a4a33', legs: 'joggers', legCol: '#5e5a50', shoe: 'bare', build: .78, muscle: .75, scale: .78, goblin: 1, face: { jaw: .9, wide: 1.06, nose: 1.1, eye: 1.35, scowl: .8, age: .5 } },
    special: { kind: 'throw', item: 'teeth', name: 'SOMEONE ELSE\'S DENTURES' }, ai: { aggro: .92, block: .15, prefer: 'punch' },
    intro: 'Lend uth twenty pee, lad. Fer the buth. Go \'ead. GO \'EAD.', win: 'Hee hee! Thucked in!', lose: 'Me gumth! Me lovely gumth!',
  },
  {
    id: 'squeezer', name: 'THE SQUEEZER', short: 'THE SQUEEZER', stats: { power: 1.24, speed: .92, reach: 1.1, hp: 1.12 }, ambush: 'night',
    venue: { name: 'CANNING GRAVING DOCKS', short: 'Lurks anywhere', pos: [-181, 34], r: 8, colour: '#a9f3ff' },
    look: { skin: '#cfe3e3', eyes: '#eaffff', hair: 'slick', hairCol: '#33474b', tache: 1, top: 'singlet', topCol: '#7fa6aa', trim: '#e9ffff', paint: 'stripes', legs: 'tights', legCol: '#b9d4d6', shoe: '#33474b', boots: 1, belt: '#33474b', build: 1.34, muscle: 1.38, scale: 1.12, ghost: 1, extra: 'tape', face: { jaw: 1.2, chin: 1.2, scowl: .7, age: .3 } },
    special: { kind: 'spin', item: 'tape', name: 'MEASURED FOR A COFFIN' }, ai: { aggro: .55, block: .5, prefer: 'punch' },
    intro: 'Good evening. Might one feel your bicep? For... my records.', win: 'Fourteen inches. Disappointing.', lose: 'Remarkable triceps. Simply remarkable.',
  },
  {
    id: 'bella', name: 'BELLA, THE LIVER BIRD', short: 'BELLA', boss: true, stats: { power: 1.22, speed: 1.12, reach: 1.1, hp: 1.25 },
    venue: { name: 'THE ROYAL LIVER BUILDING', short: 'Liver Building', pos: [-352, -335], r: 10, colour: '#4ff0c0' },
    look: { skin: '#5a9f8f', hair: 'crest', hairCol: '#7cc4b2', top: 'bird', topCol: '#4c8f81', trim: '#86cfbd', legs: 'bird', legCol: '#4a8276', shoe: 'claw', build: 1.12, scale: 1.18, bird: 1 },
    special: { kind: 'throw', item: 'feather', name: 'COPPER PLUMAGE' }, ai: { aggro: .8, block: .6, prefer: 'kick' },
    intro: 'I\'ve watched this city from up there since 1911. You\'re not even top ten.', win: 'SKRAAAA! Back to me perch.', lose: 'Go on then. The city\'s yours. Feed the gulls.',
  },
];

export const TITLE = 'LIVERPOOL\'S RONNIE PICKERING';
