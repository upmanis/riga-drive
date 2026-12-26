// grass blades and fallen leaves near the camera, made up from the number of each blade; follows scene.wgsl in the same module, see grass.ts
struct Patch { at: vec2f, leaves: u32, spare: u32 }; // corner of one square metre, and how many leaves lie at each of its corners, 0 to 1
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
  let h2 = rnd(P, id + 5000u); let tall = mix(.045, .105, h.z) * mix(.7, 1.45, vnoise(g * 1.7 + 3.)) * grow; let a = h.w * 6.2832; let side = vec2f(cos(a), sin(a)); let lean = vec2f(-side.y, side.x) * (h2.x * .8 + .1) * tall; let wide = (.0035 + d * .0006) * (.7 + .6 * h2.y);
  let gust = (sin(F.cam.w * 1.7 + g.x * .8 + g.y * .5) + sin(F.cam.w * 3.1 + h.z * 6.)) * .06 * tall; let t = select(select(1., .55, k < 4u), 0., k < 2u); let s = select(select(0., .8, k < 4u), 1., k < 2u) * select(-1., 1., (k & 1u) == 0u);
  o.w = vec3f(g.x, floorAt(g, f.r) - .012 + tall * t * (1. - .25 * h2.x * t), g.y); let off = side * s * wide + (lean + vec2f(gust)) * t * t; o.w += vec3f(off.x, 0., off.y);
  o.n = normalize(vec3f(-side.y * .35 + side.x * s * .3, 1., side.x * .35 + side.y * s * .3)); let dry = step(.88, h2.z); // mostly the light of the lawn itself, so that blades and ground melt into each other
  o.c = mix(vec3f(.075, .105, .03), vec3f(.12, .12, .045), nz) * mix(.78, 1.18, vnoise(g * 2.9)) * mix(.5, 1.45, t) * mix(.8, 1.2, h2.w); if (inStrip(g)) { o.c = meadow(g, nz) * mix(.8, 1.16, vnoise(g * 2.9)) * mix(.5, 1.45, t) * mix(.8, 1.2, h2.w); if (f.a > -2. && h.w > .22) { o.on = false; return o; } } // few blades in a wood
  o.c = mix(o.c, vec3f(.2, .165, .085) * mix(.6, 1.1, t), dry * .8); o.on = true; return o; }
const LEAF = array<vec2f, 6>(vec2f(0., -.5), vec2f(.3, -.24), vec2f(.36, .1), vec2f(0., .5), vec2f(-.36, .1), vec2f(-.3, -.24));
fn leaf(v: u32, inst: u32) -> Bit {
  var o: Bit; let id = v / 6u; let P = patches[inst]; let h = rnd(P.at, id + 9000u); let h2 = rnd(P.at, id + 14000u); let g = P.at + h.xy; let d = distance(g, F.cam.xz); let q = unpack4x8unorm(P.leaves); let f = ground(g);
  let near = mix(mix(q.x, q.y, h.x), mix(q.z, q.w, h.x), h.y); let heap = sst(.25, .75, vnoise(g * 1.1 + 21.)) * 1.5 + .12; let kerb = sst(.75, .12, f.r) * step(0., f.r); // the wind and the cars leave them along the kerb, not in the middle of the road
  let some = near * heap * select(select(.55, 1., f.g > 0.), kerb * 3., f.r > 0.); if (h.z > some * sst(LEAVES, LEAVES * .6, d) || f.b > -.4 || !clearOfCar(g)) { return o; }
  let size = mix(.04, .085, h.w) * (1. + d * .012); let a = h2.x * 6.2832; let p = LEAF[v % 6u] * vec2f(mix(.7, 1.25, fract(h.w * 9.7)), 1.); let fold = mix(.25, 1., fract(h.z * 91.)); let r = vec2f(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)) * size; let tilt = (h2.yz - .5) * .55; let curl = (abs(p.x) * fold + p.y * p.y * .4) * size;
  o.w = vec3f(g.x + r.x, 0., g.y + r.y); o.w.y = floorAt(g, f.r) + .008 + size * .14 + dot(r, tilt) * .5 + curl + select(0., .022, f.g > .1); let e = -sign(p.x) * fold * .8; o.n = normalize(vec3f(-tilt.x * .7 + e * cos(a), 1., -tilt.y * .7 + e * sin(a)));
  o.c = mix(mix(vec3f(.13, .05, .016), vec3f(.2, .115, .03), h2.w), vec3f(.06, .034, .02), step(.55, fract(h2.w * 7.3))) * mix(.55, 1.1, abs(p.x) * 3.) * mix(1., .6, F.par.x); o.on = true; return o; }
fn grown(b: Bit, leafy: f32) -> VO { var o: VO; if (!b.on) { return o; } o.pos = V.m * vec4f(b.w, 1.); o.w = b.w; o.n = b.n; o.c = b.c; o.mat = 40u; o.e = vec2f(leafy, 0.); o.l = b.w; o.xn = vec2f(1., 0.); o.scl = vec2f(1.); o.cur = (F.vpNJ * vec4f(b.w, 1.)).xyw; o.prev = (F.prevVP * vec4f(b.w, 1.)).xyw; return o; }
const FAR = 26.; const LEAVES = 30.; // metres; the same in grass.ts
@vertex fn vsBlade(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> VO { return grown(blade(v, i), 0.); }
@vertex fn vsLeaf(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> VO { return grown(leaf(v, i), 1.); }
@vertex fn vsBladeDepth(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> @builtin(position) @invariant vec4f { let b = blade(v, i); return select(vec4f(0.), V.m * vec4f(b.w, 1.), b.on); }
@vertex fn vsLeafDepth(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> @builtin(position) @invariant vec4f { let b = leaf(v, i); return select(vec4f(0.), V.m * vec4f(b.w, 1.), b.on); }
