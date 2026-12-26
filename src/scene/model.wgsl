// The models of the scene: what the shaders are given, their corners, and the masks of leaves and wheel arches.
struct View { m: mat4x4f };
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var sR: sampler; @group(0) @binding(2) var sC: sampler; @group(0) @binding(3) var sS: sampler_comparison;
@group(0) @binding(4) var tShadow: texture_depth_2d_array;
@group(0) @binding(5) var tA: texture_2d_array<f32>;
@group(0) @binding(6) var tB: texture_2d_array<f32>;
@group(0) @binding(7) var tSky: texture_2d<f32>;
@group(0) @binding(8) var tField: texture_2d<f32>;
@group(0) @binding(9) var tAO: texture_2d<f32>;
@group(0) @binding(10) var tRefl: texture_2d<f32>;
@group(0) @binding(11) var<storage, read> grid: array<vec4u>;
@group(0) @binding(12) var<storage, read> lights: array<vec4f>;
@group(0) @binding(13) var tDense: texture_2d<f32>;
@group(0) @binding(14) var tTwig: texture_2d<f32>;
@group(0) @binding(15) var tSign: texture_2d<f32>;
@group(0) @binding(16) var tBounce: texture_2d<f32>;
@group(0) @binding(17) var tCity: texture_2d<f32>;
@group(0) @binding(18) var tBlood: texture_2d<f32>;
@group(0) @binding(19) var<uniform> stains: array<vec4f, 16>;
// blood on the ground around the car, and on the car itself (place on the car, size)
@group(0) @binding(20) var tLand: texture_2d<f32>; // height of the ground above sea level, one point per metre: low and high byte of 1/256 m, 8 m up
var<private> gore: f32 = 0.; const BLOOD = 102.4; // how bloody this spot of a person is; metres until the blood picture repeats
@group(1) @binding(0) var<uniform> V: View;
// every placed model of the city: three rows of its matrix, colour, a random number, and 1 + its number if it moves
struct Placed {
  r0: vec4f, r1: vec4f, r2: vec4f, tint: u32, seed: f32, moving: f32,
    off: f32 /* 1: knocked over, its lamps are out */
};
@group(1) @binding(1) var<storage, read> placed: array<Placed>;
override REFL: bool = false;
// each pipeline is built only for the materials its models use: ONLY = the single material (99 = several), CAR = contains car paint or car glass
override ONLY: u32 = 99u; override CAR: bool = true;
/** how brightly the lamps of another car shine, from its state in Frame.traffic */
fn lampsOf(state: f32) -> f32 { let k = u32(state); return select(select(F.par.y, 1., (k & 4u) > 0u), 0., (k & 2u) > 0u); }
struct VI { @location(0) p: vec3f, @location(1) n: vec4f, @location(2) uv: vec2f, @location(3) c: vec4f, @location(4) e: vec4f, @location(5) at: u32 };
struct VO {
  @builtin(position) @invariant pos: vec4f, @location(0) w: vec3f, @location(1) n: vec3f, @location(2) uv: vec2f, @location(3) c: vec3f,
    @location(4) @interpolate(flat) mat: u32, @location(5) e: vec2f, @location(6) @interpolate(flat) seed: f32, @location(7) cur: vec3f,
    @location(8) prev: vec3f, @location(9) l: vec3f, @location(10) @interpolate(flat) xn: vec2f, @location(11) @interpolate(flat) scl: vec2f,
    @location(12) @interpolate(flat) mine: u32 /* 1 on the player's own car */
};
const HAND = 40u;
/** A corner of a model where it stands now: the hands of a clock (tools/laima.mjs) turn with the time of the game, everything else stays.
 *  They are modelled pointing at twelve; uv.x: height of their axis, e.x: 0 the hour hand, 1 the minute hand. */
fn turned(i: VI) -> vec3f {
  if (u32(i.c.a * 255. + .5) != HAND) { return i.p; }
  let a = 2. * PI * fract(select(F.clock.x / 12., F.clock.x, i.e.x > .5));
  let right = cross(vec3f(0., 1., 0.), normalize(i.n.xyz)); // of somebody who looks at the dial
  let x = dot(i.p, right);
  let y = i.p.y - i.uv.x;
  return i.p + right * (x * cos(a) + y * sin(a) - x) + vec3f(0., y * cos(a) - x * sin(a) - y, 0.);
}
@vertex fn vs(i: VI) -> VO {
  var o: VO; let s = placed[i.at]; let p = vec4f(turned(i), 1.); var w = vec3f(dot(s.r0, p), dot(s.r1, p), dot(s.r2, p));
  if (u32(i.c.a * 255. + .5) == 19u) { w = sway(w, vec3f(s.r0.w, s.r1.w, s.r2.w)); }
  o.pos = V.m * vec4f(w, 1.); o.w = w;
  let q2 = s.r0.xyz * s.r0.xyz + s.r1.xyz * s.r1.xyz + s.r2.xyz * s.r2.xyz;
  let ln = i.n.xyz / q2;
  o.n = normalize(vec3f(dot(s.r0.xyz, ln), dot(s.r1.xyz, ln), dot(s.r2.xyz, ln))); // dividing by the squared scale keeps normals right on stretched models
  o.uv = i.uv;
  o.mat = u32(i.c.a * 255. + .5);
  if (o.mat == HAND) { o.mat = 6u; } // metal
  o.c = mix(i.c.rgb, i.c.rgb * unpack4x8unorm(s.tint).rgb, select(i.e.x, 0., o.mat == 31u || o.mat == 32u));
  /* glass keeps its size in the colour, and a painted sign how it is drawn */
  if (o.mat == 13u && i.e.y < .5 /* paint that a tram's film leaves free, see tram.mjs */ && (s.moving > 6.5 || s.moving == 0.) && s.tint !=
    0u /* a tile has no tint: its paint keeps the model's colour */ && (s.tint & 0xffffffu) != 0xffffffu) {
    o.c = pow(unpack4x8unorm(s.tint).rgb, vec3f(2.2)) * mix(.45, .85, sat(i.e.y * 4.)) /* a film is as bright as the picture on it */;
  }
  /* another car, driving or parked, in another colour, see MAT.paint in tools/traffic/kit.mjs */
  if (s.off > .5 && (o.mat == 12u || o.mat == 37u)) { o.c *= .03; }
  o.e = i.e.xy;
  o.seed = s.seed;
  o.l = i.p;
  o.mine = u32(s.moving > .5 && s.moving < 6.5);
  o.xn = select(vec2f(s.r0.x, s.r2.x), i.uv, o.mat == 11u) /* the ground: which way its paving is laid */; o.scl = vec2f(length(vec3f(s.r0.x, s.r1.x, s.r2.x)), length(vec3f(s.r0.y, s.r1.y, s.r2.y)));
  let c = F.vpNJ * vec4f(w, 1.);
  var wp = vec4f(w, 1.);
  if (s.moving > .5) { wp = F.dynPrev[u32(s.moving - .5)] * p; }
  let q = F.prevVP * wp;
  o.cur = c.xyw;
  o.prev = q.xyw;
  return o;
}
// depth and shadow passes need far less per corner
fn place(i: VI) -> vec4f { let s = placed[i.at]; let p = vec4f(turned(i), 1.); let w = vec3f(dot(s.r0, p), dot(s.r1, p), dot(s.r2, p)); return V.m * vec4f(w, 1.); }
// box around one square of the city, to ask whether anything of it can be seen
@vertex fn vsBox(@builtin(vertex_index) k: u32, @location(0) a: vec3f, @location(1) b: vec3f) -> @builtin(position) vec4f {
  return V.m * vec4f(select(a, b, ((vec3u(0x287au, 0x02afu, 0x31e3u) >> vec3u(k)) & vec3u(1u)) == vec3u(1u)), 1.);
}
@vertex fn vsDepth(i: VI) -> @builtin(position) @invariant vec4f { return place(i); }
struct MO {
  @builtin(position) @invariant pos: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) mat: u32, @location(2) e: f32, @location(3) l: vec3f
};
@vertex fn vsMask(i: VI) -> MO { return MO(place(i), i.uv, u32(i.c.a * 255. + .5), i.e.x, i.p); }
fn ign(p: vec2f) -> f32 { return .06 + .9 * fract(52.9829189 * fract(dot(p + 5.588238 * (F.carI.w % 64.), vec2f(.06711056, .00583715)))); }
fn arch(mat: u32, l: vec3f, e: f32) -> bool { return mat == 13u && e > .5 && abs(l.x) > .5 && l.y < .8 && length(vec2f(abs(l.z) - 1.35, l.y - .316)) < .364; }
// leaves of trees; BOOST: how much larger the leaves are drawn, where half of the sprays stand in for all, or below 0 how much smaller, so that shadows are dappled
override BOOST: f32 = 0.; struct Twig { @builtin(position) @invariant pos: vec4f, @location(0) uv: vec2f, @location(1) edge: f32, @location(2) @interpolate(flat) part: vec2f };
// metres between which this detail of a tree is shown; over the last BLEND metres before each it passes point by point into the next one, see `choose` in render/passes.ts
override FROM: f32 = -99.; override TO: f32 = 1e5; override BLEND: f32 = 7.;
override EDGES: bool = false; // leave out the sprays that the camera sees from their edge, where they look like blades
@vertex fn vsTwig(i: VI) -> Twig {
  let s = placed[i.at]; let p = vec4f(i.p, 1.); let w = sway(vec3f(dot(s.r0, p), dot(s.r1, p), dot(s.r2, p)), vec3f(s.r0.w, s.r1.w, s.r2.w));
  var edge = 1.;
  if (EDGES) {
    let f = i.e.zw * 2. - 1.;
    let l = vec3f(f.x, sqrt(max(0., 1. - dot(f, f))), f.y);
    edge = sst(.2, .62, abs(dot(normalize(vec3f(dot(s.r0.xyz, l), dot(s.r1.xyz, l), dot(s.r2.xyz, l))), normalize(F.cam.xyz - w))));
  }
  let far = distance(vec2f(s.r0.w, s.r2.w), F.cam.xz) + BLEND - 1.; // all is done a metre before the lists change
  return Twig(V.m * vec4f(w, 1.), i.uv, edge, clamp(vec2f(far - FROM, far - TO) / (BLEND - 2.), vec2f(0.), vec2f(1.)));
}
@fragment fn fsTwig(i: Twig) { let turn = fract(ign(i.pos.yx + 17.) * 7.); if (turn > i.part.x || turn < i.part.y) { discard; } let a = textureSample(tTwig, sR, i.uv).a; if (gap(a, fwidth(a), .5 - BOOST * .4 + (1. - i.edge) * .5, i.pos.xy)) { discard; } }
@fragment fn fsMask(i: MO) {
  let lens = i.mat == 15u && i.l.z < -1.1 && abs(i.l.x) < .12 && abs(i.l.y - 1.082) < .01; // the brake lamp behind the E36's back window, see carGlass
  if ((i.mat == 34u || i.mat == 15u) && i.e > 0. && ign(i.pos.xy) > i.e && !lens) { discard; } // clear windows: only this share of their points is drawn, and the temporal filter blends them
  if (arch(i.mat, i.l, i.e)) { discard; }
}
