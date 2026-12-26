struct Frame {
  vp: mat4x4f, ivp: mat4x4f, vpNJ: mat4x4f, prevVP: mat4x4f, shadow: array<mat4x4f, 3>, dynPrev: array<mat4x4f, 631>,
  cam: vec4f,      // xyz, time
  sun: vec4f,      // direction to sun, intensity
  sunCol: vec4f,   // rgb, shadow strength
  zenith: vec4f, horizon: vec4f, glow: vec4f, // rgb + cloud cover, haze, star amount
  par: vec4f,      // wetness, lamps on, window-lit fraction, exposure
  res: vec4f,      // w, h, 1/w, 1/h
  world: vec4f,    // origin xz, size xz
  car: vec4f,      // x, y, z, yaw
  carI: vec4f,     // headlights, brake, reverse, frame index
  splits: vec4f,   // monument x, z, picture contrast, colour strength
  out: vec4f,      // finished picture w, h, and this frame's sub-pixel shift in drawn pixels
  traffic: array<vec4f, 16>, // the other cars nearest to the camera, two rows each: x, y, z, yaw; half width, front, rear, state (width 0 = none): 1 braking, plus 2 lights off, 4 lights on by day too
  lights: array<vec4f, 2>, // traffic lights: lit lamps of each phase, 1 green, 2 amber, 4 red
  mirror: vec4f,   // plane of the mirror image, laid along the road in front of the camera: normal, minus its distance from the origin
  rain: vec4f,     // how hard it rains, wind x, z, and how long a drop is seen as a streak, in seconds
  drift: vec4f,    // speed of the camera; how much the light of the sky is raised, see fill in daytime.ts
  focus: vec4f,    // where the player is, driving or on foot; 1 if one of the other cars has its headlights on by day
  own: vec4f,      // 1 if somebody sits in the E36: without a driver its tail lamps are out; how much a covered sky is shaded, see dome in bounce.wgsl; how much the lens flares, see flare.wgsl; how many of the beacons are used
  beacons: array<vec4f, 4>, // police cars with their blue and red lamps on: x, y, z, yaw
  mirrorVP: mat4x4f, // vpNJ of the frame in which the mirror image was drawn, some frames ago at most
  clock: vec4f,    // the hour of the day that clocks show
};
const PI = 3.14159265;
fn sat(x: f32) -> f32 { return clamp(x, 0., 1.); }
fn sst(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); } // like smoothstep, but edges may run downwards on every browser
/** The flash of a police lamp at time t, 0 to 1. phase: 0 or .5, so that two lamps take turns; both together stay under three flashes a second. */
fn beacon(t: f32, phase: f32) -> f32 { let p = fract(t * 1.4 + phase); return sst(0., .05, p) * (1. - sst(.32, .5, p)); }
const BEACON_BLUE = vec3f(.1, .28, 1.);
const BEACON_RED = vec3f(1., .05, .04);
fn h21(p: vec2f) -> f32 { var q = fract(vec3f(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn h22(p: vec2f) -> vec2f { var q = fract(vec3f(p.xyx) * vec3f(.1031, .103, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
fn vnoise(p: vec2f) -> f32 { let i = floor(p); let f = fract(p); let u = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2f(1, 0)), u.x), mix(h21(i + vec2f(0, 1)), h21(i + vec2f(1, 1)), u.x), u.y); }
fn fbm(p0: vec2f) -> f32 { var p = p0; var s = 0.; var a = .5; for (var i = 0; i < 5; i++) { s += a * vnoise(p); p = mat2x2f(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
fn dirUV(d: vec3f) -> vec2f { return vec2f(atan2(d.x, d.z) / (2. * PI) + .5, acos(clamp(d.y, -1., 1.)) / PI); }
