// Every place the compiler can build. Coordinates: metres east (x) and south (z) of lat/lon.
export const PLACES = {
  centrs: { osm: 'osm.json', out: 'city.pack', lat: 56.9515, lon: 24.1133, x0: -528, z0: -460, w: 1056, h: 920, monument: [-1.2, 4.2], hill: [-178, -45, 24, 6.5], handmade: true },
  alberta: { osm: 'alberta.osm.json', out: 'alberta.pack', lat: 56.95975, lon: 24.1085, x0: -240, z0: -160, w: 480, h: 320, monument: [9e3, 9e3], hill: [9e3, 9e3, 1, 0], facades: 'alberta', treeScale: .5 /* street trees here are clipped to about 6 m in the photos */, street: 'Alberta iela' }
};
