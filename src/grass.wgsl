// grass blades and flowers near the camera, made up from the number of each; follows scene.wgsl in the same module, see grass.ts
struct Patch { at: vec2f }; // corner of one square metre
@group(1) @binding(5) var gField: texture_2d<f32>; @group(1) @binding(6) var gLand: texture_2d<f32>; @group(1) @binding(7) var gS: sampler; @group(1) @binding(8) var<storage, read> patches: array<Patch>;
fn rnd(p: vec2f, k: u32) -> vec4f { var v = vec4u(bitcast<vec2u>(vec2i(p)), k, k * 7u + 13u) * 1664525u + 1013904223u; v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; v ^= v >> vec4u(16u); v.x += v.y * v.w; v.y += v.z * v.x; v.z += v.x * v.y; v.w += v.y * v.z; return vec4f(v >> vec4u(8u)) / 16777216.; }
fn ground(p: vec2f) -> vec4f { return textureSampleLevel(gField, gS, (p - F.world.xy) / 1536., 0.) * 4.; }
fn floorAt(p: vec2f, road: f32) -> f32 { let t = textureSampleLevel(gLand, gS, (p - F.world.xy + .5) / 1536., 0.).rg; return (t.r + t.g * 256.) * 255. / 256. - 8. + .12 * (1. - sst(-.12, .12, road)); }
/** outside the player's car */
fn clearOfCar(p: vec2f) -> bool { let q = p - F.car.xz; let c = cos(F.car.w); let s = sin(F.car.w); return any(abs(vec2f(q.x * c - q.y * s, q.x * s + q.y * c)) > vec2f(.86, 2.2)); }
struct Bit { w: vec3f, n: vec3f, c: vec3f, on: bool };
fn blade(v: u32, inst: u32) -> Bit {
  var o: Bit; let id = v / 5u; let k = v % 5u; let P = patches[inst].at; let h = rnd(P, id); let g = P + h.xy; let d = distance(g, F.cam.xz); let f = ground(g); let nz = vnoise(g * .23) * .6 + vnoise(g * .9 + 7.) * .4;
  let many = 520. * exp(-d / 11.) * sst(FAR, FAR * .6, d); let grow = sat((many - f32(id)) / (many * .25 + 1.)) * sst(.02, .22, min(f.g + (nz - .5) * .3, max(-f.r, f.r - 1.))); if (grow <= .02 || f.b > -.4 || !clearOfCar(g)) { return o; }
  let h2 = rnd(P, id + 5000u);
  let tall = mix(.04, .085, h.z) * mix(.75, 1.4, vnoise(g * 1.7 + 3.)) * grow;
  let a = h.w * 6.2832;
  let side = vec2f(cos(a), sin(a));
  let lean = vec2f(-side.y, side.x) * (h2.x * .9 + .15) * tall;
  let wide = (.0032 + d * .0007) * (.7 + .6 * h2.y);
  let gust = (sin(F.cam.w * 1.7 + g.x * .8 + g.y * .5) + sin(F.cam.w * 3.1 + h.z * 6.)) * .06 * tall;
  let t = select(select(1., .55, k < 4u), 0., k < 2u);
  let s = select(select(0., .8, k < 4u), 1., k < 2u) * select(-1., 1., (k & 1u) == 0u);
  o.w = vec3f(g.x, floorAt(g, f.r) - .012 + tall * t * (1. - .25 * h2.x * t), g.y);
  let off = side * s * wide + (lean + vec2f(gust)) * t * t;
  o.w += vec3f(off.x, 0., off.y);
  let bent = mix(.12, 1., sst(.05, .45, F.sun.y)); // in low light the smallest tilt would make a blade black or bright
  let low = floorAt(g, f.r); // the slope they stand on, whose light they share
  let hill = (vec2f(floorAt(g + vec2f(1.5, 0.), f.r), floorAt(g + vec2f(0., 1.5), f.r)) - low) / 1.5;
  o.n = normalize(vec3f((-side.y * .35 + side.x * s * .3) * bent - hill.x, 1., (side.x * .35 + side.y * s * .3) * bent - hill.y)); // mostly the light of the lawn itself, so that blades and ground melt into each other
  o.c = lawn(g, nz) * mix(.72, mix(1.3, 1.12, sat(d / 12.)), t) * mix(.82, 1.18, h2.w) * mix(vec3f(1.), vec3f(1.18, 1.04, .8), h2.z);
  if (inStrip(g)) {
    o.c = meadow(g, nz) * mix(.72, mix(1.3, 1.12, sat(d / 12.)), t) * mix(.82, 1.18, h2.w) * mix(vec3f(1.), vec3f(1.18, 1.04, .8), h2.z);
    if (f.a > -2. && h.w > .22) { return o; } // few blades in a wood
  }
  o.on = true;
  return o;
}
const PETAL = array<vec2f, 6>(vec2f(0., -1.), vec2f(.87, -.5), vec2f(.87, .5), vec2f(0., 1.), vec2f(-.87, .5), vec2f(-.87, -.5));
/** dandelions in May, some already white with seeds, and a few daisies: a small disc above the grass */
fn flower(v: u32, inst: u32) -> Bit {
  var o: Bit;
  let id = v / 6u;
  let P = patches[inst].at;
  let h = rnd(P, id + 9000u);
  let h2 = rnd(P, id + 14000u);
  let g = P + h.xy;
  let d = distance(g, F.cam.xz);
  let f = ground(g);
  let many = sst(.55, .8, vnoise(g * .11 + 21.) * .55 + vnoise(g * .7 + 5.) * .45) * .75 + .006; // in drifts
  if (h.z > many * sst(FLOWERS, FLOWERS * .6, d) || f.g < .3 || f.r > -.3 || f.b > -.4 || !clearOfCar(g)) { return o; }
  let daisy = step(.8, h2.w);
  let seed = step(.86, h2.z) * (1. - daisy);
  let size = mix(mix(.009, .016, h.w), .007, daisy) * (1. + seed * .2) * (1. + d * .045);
  let tilt = (h2.xy - .5) * .9;
  let p = PETAL[v % 6u] * size;
  let sway = sin(F.cam.w * 1.7 + g.x * .8 + g.y * .5) * .004;
  o.w = vec3f(g.x + p.x + sway, floorAt(g, f.r) + mix(.055, .1, h2.x) + seed * .05 - daisy * .02 + dot(p, tilt), g.y + p.y);
  o.n = normalize(vec3f(-tilt.x, 1., -tilt.y));
  o.c = mix(mix(vec3f(.5, .33, .014), vec3f(.26, .27, .24), seed), vec3f(.46, .46, .43), daisy) * mix(.8, 1.1, h.w);
  o.on = true;
  return o;
}
fn grown(b: Bit, flowery: f32) -> VO { var o: VO; if (!b.on) { return o; } o.pos = V.m * vec4f(b.w, 1.); o.w = b.w; o.n = b.n; o.c = b.c; o.mat = 40u; o.e = vec2f(flowery, 0.); o.l = b.w; o.xn = vec2f(1., 0.); o.scl = vec2f(1.); o.cur = (F.vpNJ * vec4f(b.w, 1.)).xyw; o.prev = (F.prevVP * vec4f(b.w, 1.)).xyw; return o; }
const FAR = 26.; const FLOWERS = 22.; // metres; the same in grass.ts
@vertex fn vsBlade(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> VO { return grown(blade(v, i), 0.); }
@vertex fn vsFlower(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> VO { return grown(flower(v, i), 1.); }
@vertex fn vsBladeDepth(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> @builtin(position) @invariant vec4f { let b = blade(v, i); return select(vec4f(0.), V.m * vec4f(b.w, 1.), b.on); }
@vertex fn vsFlowerDepth(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> @builtin(position) @invariant vec4f { let b = flower(v, i); return select(vec4f(0.), V.m * vec4f(b.w, 1.), b.on); }
