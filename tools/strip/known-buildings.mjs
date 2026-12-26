// What is known by name about large buildings of the strip to the airport, for write-buildings.mjs. Sizes are measured there; the colours here are guesses
// from what such houses usually look like, unless `why` names a source. No photo with an open licence was found for any of them.

/** Belong to the terminal, which is a model of its own: no record is written for them here. */
export const TERMINAL = new Set([
  8000000020218, 1113317449, 1529650140, 1529650136, 1529650132, 1556397997, 1131516813, 8000000020430, 8000000020432, 1255051690, 8000000021008,
  1365534533, 624719369, 1546268483, 8000000020999, 8000000021037, 1493656367, 1493649428, 1493656366, 1493653556, 628393739,
]);

const showroom = (wall, trim) => ({ style: 'hall', ground: 'shops', material: 'cladding', wall, trim, cornice: 'band', windows: { glazed: 0.95 } });
const mall = (wall, trim, glazed = 0.45) => ({ style: 'hall', ground: 'shops', material: 'cladding', wall, trim, windows: { glazed } });
const store = (wall, trim, material = 'cladding') => ({ style: 'hall', ground: 'gates', material, wall, trim, cornice: 'band' });
const hangar = (wall, trim) => ({ style: 'hangar', wall, trim });

const PICHE = 'height from a description of the building: 8 m clear height under the beams and sandwich panels';

/** id: fields of the record. eave: height where nothing measured it. why: where that is from. */
export const KNOWN = {
  25867450: mall('#cfcac0', '#8c3b33'), // Spice
  35937477: mall('#b9b4aa', '#8c3b33'), // Spice Life
  88342960: mall('#a9a49a', '#4c4a47', 0.6), // Bolero
  17788986: { ...mall('#c8cac6', '#c79a2c', 0.2), levels: 1, eave: 10 }, // Depo
  1275726960: { ...mall('#d9d9d4', '#5c6268', 0.6), levels: 1 }, // Lidl
  1136984799: showroom('#b7bbbd', '#8d9294'), // Audi: the makers build their showrooms everywhere to one pattern, this one in bare aluminium
  93228494: showroom('#d6d7d4', '#9a3a34'), // Toyota
  154080853: showroom('#c5c8c8', '#4d5356'),
  154080814: showroom('#44484b', '#8f9496'), // Lexus
  113968779: showroom('#c9cbcb', '#34383b'), // Mercedes-Benz
  1482275435: { ...showroom('#d9dad8', '#3b3f42'), eave: 8 }, // Porsche
  762275633: showroom('#4a4e50', '#8a8f91'), // Land Rover
  35937479: showroom('#c6c8c6', '#3d5f86'), // Autobrava
  806896901: { ...store('#5b6165', '#6f8f4e'), eave: 10, why: PICHE },
  822262986: { ...store('#5b6165', '#6f8f4e'), eave: 10, why: PICHE },
  712350172: { ...store('#686e71', '#c2c5c3'), eave: 10 },
  978846566: { ...store('#a7adaf', '#3c5877'), eave: 10.5 },
  1378364651: { ...store('#c9ccca', '#4a5257'), eave: 10.5 },
  1479284260: { ...mall('#4b4f52', '#b8894c', 0.7), eave: 9 }, // Design Hub
  1479284261: { ...mall('#c4c5c0', '#4b4f52', 0.5), eave: 9 },
  624725322: hangar('#d3d6d6', '#3f566e'),
  110793381: hangar('#c9cdce', '#3f566e'),
  128192496: hangar('#d9dbd8', '#8fae3a'),
  90706908: hangar('#ccd0cf', '#8fae3a'),
  1249494122: { ...store('#d2d4d1', '#8fae3a'), eave: 11 },
  814549023: { ...store('#cfd0cc', '#d6b02c'), eave: 8.5 },
  191299449: store('#d2d2cd', '#5a4a78'),
  191299460: store('#bfc3c3', '#4a5c6b'),
  199991618: { style: 'hall', ground: 'windows', material: 'sheet', wall: '#d9d4c4', trim: '#4f7d72' },
  218922372: { style: 'hall', ground: 'windows', material: 'sheet', wall: '#c2cbc2', trim: '#3f6a4a' },
  712350175: { style: 'hall', ground: 'windows', material: 'sheet', wall: '#d6d1bf', trim: '#4a7a92' },
  93228495: { style: 'hall', ground: 'gates', material: 'cladding', wall: '#dcdcd6', trim: '#4c6f8c' },
  935877373: { style: 'modern', levels: 5, eave: 18, wall: '#c9c6bd', material: 'panel' }, // Hampton by Hilton
  633980113: { style: 'glass' }, // Business Garden
  1069560169: { style: 'glass' },
  154314544: { style: 'modern', wall: '#c9ccca' },
  87410112: { style: 'church', wall: '#8e4f3a', material: 'brick' }, // the church of Torņakalns, of red brick
};
