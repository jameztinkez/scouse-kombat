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
    id: 'tommo', name: 'TOMMO', tag: 'Black trackie. Bigger hair than sense.', stats: { power: 1, speed: 1.08, reach: 1, hp: 1 },
    look: { skin: '#e9b896', hair: 'ketwig', hairCol: '#3a2618', top: 'jacket', topCol: '#15161a', trim: '#e8e8ea', legs: 'joggers', legCol: '#15161a', shoe: '#f2f2f2', build: .96 },
    special: { kind: 'throw', item: 'pie', name: 'HOT SCOUSE' }, win: 'Boss tha.',
  },
  {
    id: 'shaz', name: 'SHAZ', tag: 'Rollers in. Lashes on. Gloves off.', stats: { power: .94, speed: 1.16, reach: .98, hp: .97 },
    look: { skin: '#d99a6c', hair: 'rollers', hairCol: '#e8c25a', roller: '#ff5fa8', top: 'pyjama', topCol: '#ff8fc0', trim: '#fff', legs: 'joggers', legCol: '#ff8fc0', shoe: '#b98a58', build: .88, female: 1, lashes: 1, extra: 'handbag' },
    special: { kind: 'spin', item: 'bag', name: 'HANDBAG HELICOPTER' }, win: 'And I\'ve still got me rollers in.',
  },
  {
    id: 'kev', name: 'BIG KEV', tag: 'Scaffolder. Eats bricks. Tips well.', stats: { power: 1.16, speed: .9, reach: 1.03, hp: 1.1 },
    look: { skin: '#e0a07c', hair: 'crop', hairCol: '#5b4030', beard: 1, top: 'hivis', topCol: '#ff7a1a', trim: '#e9f0d0', legs: 'cargo', legCol: '#3b3f4a', shoe: '#a8793e', build: 1.18, hat: 'hard' },
    special: { kind: 'charge', name: 'SCAFFOLD SHUNT' }, win: 'Right. Butties.',
  },
];

export const OPPONENTS = [
  {
    id: 'tony', name: 'TONY "THE BOMBER" BELLOW', short: 'TONY BELLOW', stats: { power: 1.14, speed: .98, reach: 1.02, hp: 1.05 },
    venue: { name: 'THE ECHO ARENA', short: 'Echo Arena', pos: [-67, 483], r: 9, colour: '#38b6ff' },
    look: { skin: '#e2ab88', hair: 'crop', hairCol: '#2b1d14', beard: 1, top: 'bare', legs: 'shorts', legCol: '#1c47b8', trim: '#ffffff', shoe: '#f4f4f4', gloves: '#1c47b8', build: 1.14 },
    special: { kind: 'charge', name: 'THE BIG BOMB' }, ai: { aggro: .72, block: .5, prefer: 'punch' },
    intro: 'I\'ve headlined this gaff, lad. You couldn\'t headline a karaoke.', win: 'That\'s for the whole city, that!', lose: 'Fair play. That was a proper dig.',
  },
  {
    id: 'molly', name: 'MOLLY "MEATBOMB" McSCRAP', short: 'MOLLY McSCRAP', stats: { power: 1.04, speed: 1.14, reach: .95, hp: 1 },
    venue: { name: 'ROYAL ALBERT DOCK', short: 'Albert Dock', pos: [-54, 95], r: 8, colour: '#ff5a36' },
    look: { skin: '#e8b492', hair: 'braids', hairCol: '#c99a4b', top: 'crop', topCol: '#d42a2a', trim: '#111', legs: 'shorts', legCol: '#111216', shoe: 'bare', gloves: '#16171b', mma: 1, build: .95, female: 1 },
    special: { kind: 'throw', item: 'meatball', name: 'SPICY MEATBALL' }, ai: { aggro: .85, block: .35, prefer: 'punch' },
    intro: 'Come \'ed then! I\'ve got tea on in ten minutes!', win: 'MEATBOMB, BABY! WOOO!', lose: 'Aw, that was boss. Go again?',
  },
  {
    id: 'moptop', name: 'MICKEY MOP-TOP', short: 'MICKEY MOP-TOP', stats: { power: .92, speed: 1.1, reach: 1.06, hp: .95 },
    venue: { name: 'PIER HEAD', short: 'Pier Head', pos: [-300, -168], r: 9, colour: '#ffd23e' },
    look: { skin: '#f0c4a4', hair: 'moptop', hairCol: '#20140d', top: 'suit', topCol: '#2a2d36', trim: '#e9e9ea', tie: '#0c0c0e', legs: 'trousers', legCol: '#2a2d36', shoe: '#0c0c0e', build: .92, extra: 'guitar' },
    special: { kind: 'spin', item: 'guitar', name: 'TWIST AND CLOUT' }, ai: { aggro: .5, block: .5, prefer: 'kick' },
    intro: 'I was nearly in the band, y\'know. Fifth. Maybe ninth.', win: 'Yeah, yeah, and indeed, yeah.', lose: 'It\'s been a hard day\'s... ow.',
  },
  {
    id: 'cilla', name: 'SURPRISE CILLA', short: 'SURPRISE CILLA', stats: { power: .98, speed: 1.02, reach: 1.02, hp: 1 },
    venue: { name: 'MATHEW STREET', short: 'Mathew Street', pos: [283, -427], r: 5.5, colour: '#ff4fa3' },
    look: { skin: '#f1c5a8', hair: 'bouffant', hairCol: '#c2401c', top: 'dress', topCol: '#e6278a', trim: '#ffd9ee', legs: 'tights', legCol: '#e8b898', shoe: '#e6278a', build: .9, female: 1, lashes: 1, sparkle: 1 },
    special: { kind: 'throw', item: 'heart', name: 'BLIND DATE' }, ai: { aggro: .55, block: .55, prefer: 'kick' },
    intro: 'What\'s yer name and where d\'ya come from? Actually, don\'t care, chuck.', win: 'Lorra lorra bruises there, chuck!', lose: 'Well. That was a surprise, surprise.',
  },
  {
    id: 'joe', name: 'BIG MAYOR JOE', short: 'BIG MAYOR JOE', stats: { power: 1.22, speed: .84, reach: 1.02, hp: 1.15 },
    venue: { name: 'THE TOWN HALL', short: 'Town Hall', pos: [28, -505], r: 7, colour: '#ffb01f' },
    look: { skin: '#e6b190', hair: 'balding', hairCol: '#b9b4ac', top: 'robe', topCol: '#a3121f', trim: '#f4efe2', tie: '#c41f2c', legs: 'trousers', legCol: '#22242c', shoe: '#101012', build: 1.26, chain: 1 },
    special: { kind: 'throw', item: 'bill', name: 'COUNCIL TAX BILL' }, ai: { aggro: .5, block: .6, prefer: 'punch' },
    intro: 'This battering has been approved by full council.', win: 'Motion carried!', lose: 'I\'d like that struck from the minutes.',
  },
  {
    id: 'steve', name: 'METRO STEVE', short: 'METRO STEVE', stats: { power: 1.04, speed: 1.05, reach: 1, hp: 1.05 },
    venue: { name: 'JAMES STREET STATION', short: 'James Street', pos: [-59, -190], r: 9, colour: '#ffe600' },
    look: { skin: '#e8b795', hair: 'short', hairCol: '#8b857d', glasses: 1, top: 'suit', topCol: '#23407c', trim: '#ffffff', tie: '#f3c613', legs: 'trousers', legCol: '#23407c', shoe: '#1a120c', build: 1.02, extra: 'lanyard' },
    special: { kind: 'charge', name: 'THE 17:42 TO ORMSKIRK' }, ai: { aggro: .62, block: .6, prefer: 'kick' },
    intro: 'Mind the gap, lad. The one where yer teeth were.', win: 'Fully integrated. Like me buses.', lose: 'We apologise for the delay to this mayor.',
  },
  {
    id: 'paddy', name: 'PADDY "THE BADLAD" PIMBLE', short: 'PADDY PIMBLE', stats: { power: 1.08, speed: 1.14, reach: 1.03, hp: 1.05 },
    venue: { name: 'LIVERPOOL ONE', short: 'Liverpool ONE', pos: [186, -85], r: 9, colour: '#43e27a' },
    look: { skin: '#f0c3a3', hair: 'blondmop', hairCol: '#e3c069', top: 'bare', legs: 'shorts', legCol: '#e9e6df', trim: '#c62828', shoe: 'bare', gloves: '#131418', mma: 1, build: 1 },
    special: { kind: 'charge', name: 'FLYING SCOUSE KNEE' }, ai: { aggro: .85, block: .5, prefer: 'kick' },
    intro: 'Scousers don\'t get knocked out, lad. We knock out. Then we get a Maccies.', win: 'I\'m the new king, lad! Now where\'s me scran?', lose: 'Yer alright you, y\'know. Goin\' for a scran?',
  },
  {
    id: 'brian', name: 'BRIAN', short: 'BRIAN', unlock: true, stats: { power: 1.12, speed: 1.06, reach: 1.16, hp: 1 },
    venue: { name: 'DALE STREET', short: 'Dale Street', pos: [194, -556], r: 7, colour: '#ffffff' },
    // 5ft 4in and not to be messed with
    look: { skin: '#e8b898', hair: 'short', hairCol: '#c9c6c0', hat: 'flatcap', top: 'sheepskin', topCol: '#a87440', trim: '#efe3c8', legs: 'trousers', legCol: '#3a3d46', gold: 1, swagger: 1, shoe: '#2a1c14', build: .98, scale: .905, extra: 'bat' },
    special: { kind: 'spin', item: 'bat', name: 'ROUNDERS RULES' }, ai: { aggro: .75, block: .55, prefer: 'punch' },
    tag: 'Five foot four. Baseball bat. Any questions?',
    intro: 'Five foot four of pure class, me. The bat\'s just for the paperwork.', win: 'And stay off my street.', lose: 'Not bad, kid. Now help me find me bat.',
  },
  {
    id: 'bishop', name: 'JOHN BISHOPRIC', short: 'JOHN BISHOPRIC', stats: { power: .98, speed: 1.06, reach: 1.06, hp: 1 },
    venue: { name: 'EXCHANGE FLAGS', short: 'Exchange Flags', pos: [-33, -585], r: 8, colour: '#c78bff' },
    look: { skin: '#e6b392', hair: 'short', hairCol: '#6d625a', top: 'jacket', topCol: '#1c1d22', trim: '#1c1d22', legs: 'joggers', legCol: '#27364f', shoe: '#efece4', build: .98, extra: 'mic' },
    special: { kind: 'throw', item: 'mic', name: 'MIC DROP' }, ai: { aggro: .55, block: .6, prefer: 'kick' },
    intro: 'So I says to him, I says, "you\'re about to get battered", and he goes: "who?"', win: 'Thank you, you\'ve been a lovely punchbag!', lose: 'Tough crowd. Really tough crowd.',
  },
  {
    id: 'wayne', name: 'WAYNE LOONEY', short: 'WAYNE LOONEY', stats: { power: 1.18, speed: 1.02, reach: .98, hp: 1.1 },
    venue: { name: 'DERBY SQUARE', short: 'Derby Square (blue corner)', pos: [100, -255], r: 9, colour: '#3f7bff' },
    look: { skin: '#eebd9e', hair: 'crop', hairCol: '#4a3526', beard: 1, top: 'kit', topCol: '#1746b0', trim: '#ffffff', num: '18', legs: 'shorts', legCol: '#f4f4f4', shoe: '#101010', socks: '#1746b0', build: 1.16 },
    special: { kind: 'charge', name: 'THE OVERHEAD' }, ai: { aggro: .82, block: .4, prefer: 'kick' },
    intro: 'Remember the name! No? Well you\'ll remember this.', win: 'Once a blue, always a bruise.', lose: 'Ref! REF! He\'s had me there!',
  },
  {
    id: 'stevie', name: 'STEVIE GERRARDED', short: 'STEVIE GERRARDED', stats: { power: 1.12, speed: 1.1, reach: 1.06, hp: 1.05 },
    venue: { name: 'PARADISE STREET', short: 'Paradise Street (red corner)', pos: [376, 68], r: 9, colour: '#ff3030' },
    look: { skin: '#e9b795', hair: 'short', hairCol: '#4a3324', top: 'kit', topCol: '#c4121f', trim: '#ffffff', num: '8', legs: 'shorts', legCol: '#c4121f', shoe: '#f2f2f2', socks: '#c4121f', build: 1.02, armband: 1 },
    special: { kind: 'throw', item: 'football', name: 'THIRTY-YARD SCREAMER' }, ai: { aggro: .72, block: .6, prefer: 'kick' },
    intro: 'This does not slip now, lad. Listen. This does not slip.', win: 'Three-nil down? Doesn\'t matter. I always come back.', lose: 'I\'ve only gone and slipped, haven\'t I.',
  },
  {
    id: 'goblin', name: 'GUMMY THE ALLEY GOBLIN', short: 'GUMMY', stats: { power: .86, speed: 1.24, reach: .86, hp: .85 }, ambush: 'alley',
    venue: { name: 'HACKINS HEY', short: 'Any alley', pos: [90, -588], r: 3.6, colour: '#8cff3a' },
    look: { skin: '#7da33f', hair: 'wisps', hairCol: '#5a5a32', top: 'rags', topCol: '#5a4a33', trim: '#3d3122', legs: 'joggers', legCol: '#6b675e', shoe: 'bare', build: .78, scale: .78, goblin: 1 },
    special: { kind: 'throw', item: 'teeth', name: 'SOMEONE ELSE\'S DENTURES' }, ai: { aggro: .92, block: .15, prefer: 'punch' },
    intro: 'Lend uth twenty pee, lad. Fer the buth. Go \'ead. GO \'EAD.', win: 'Hee hee! Thucked in!', lose: 'Me gumth! Me lovely gumth!',
  },
  {
    id: 'squeezer', name: 'THE SQUEEZER', short: 'THE SQUEEZER', stats: { power: 1.24, speed: .92, reach: 1.1, hp: 1.12 }, ambush: 'night',
    venue: { name: 'CANNING GRAVING DOCKS', short: 'Lurks anywhere', pos: [-181, 34], r: 8, colour: '#a9f3ff' },
    look: { skin: '#cfe6e6', hair: 'slick', hairCol: '#3b4a4d', tache: 1, top: 'singlet', topCol: '#8fb4b8', trim: '#e9ffff', legs: 'tights', legCol: '#cfe6e6', shoe: '#40565a', build: 1.36, scale: 1.12, ghost: 1, extra: 'tape' },
    special: { kind: 'spin', item: 'tape', name: 'MEASURED FOR A COFFIN' }, ai: { aggro: .55, block: .5, prefer: 'punch' },
    intro: 'Good evening. Might one feel your bicep? For... my records.', win: 'Fourteen inches. Disappointing.', lose: 'Remarkable triceps. Simply remarkable.',
  },
  {
    id: 'bella', name: 'BELLA, THE LIVER BIRD', short: 'BELLA', boss: true, stats: { power: 1.22, speed: 1.12, reach: 1.1, hp: 1.25 },
    venue: { name: 'THE ROYAL LIVER BUILDING', short: 'Liver Building', pos: [-352, -335], r: 10, colour: '#4ff0c0' },
    look: { skin: '#5fa394', hair: 'crest', hairCol: '#7cc4b2', top: 'bird', topCol: '#4f8f82', trim: '#8fd8c6', legs: 'bird', legCol: '#4a8276', shoe: '#c9a24a', build: 1.12, scale: 1.18, bird: 1, metal: 1 },
    special: { kind: 'throw', item: 'feather', name: 'COPPER PLUMAGE' }, ai: { aggro: .8, block: .6, prefer: 'kick' },
    intro: 'I\'ve watched this city from up there since 1911. You\'re not even top ten.', win: 'SKRAAAA! Back to me perch.', lose: 'Go on then. The city\'s yours. Feed the gulls.',
  },
];

export const TITLE = 'LIVERPOOL\'S RONNIE PICKERING';
