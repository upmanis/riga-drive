// The colour of the sky in any direction: clear air (worked out in atmosphere.ts), the clouds painted by clouds.wgsl, sun, moon, stars and the glow of the city.
// Drawn behind the city by `view`, and into a small picture of the whole sky by `all`, from which everything else takes its light, its reflections and its haze.
struct Look {
  sun: vec4f,    // direction; brightness of the disc
  light: vec4f,  // sunlight on the clouds; how closed the cover is
  high: vec4f,   // sunlight on thin high cloud; haze of the air near the ground, per metre
  above: vec4f,  // light that clouds get from the sky; strength of the glow around the sun
  below: vec4f,  // and from the ground; which picture of the clouds fades out
  grey: vec4f,   // a closed sky near the horizon; which picture fades in
  greyTop: vec4f, // and overhead; how far it has faded in
  city: vec4f,   // glow of the city; how bright the stars are
  moon: vec4f,   // direction, brightness
  moved: vec4f,  // how far the clouds have moved since each of the two pictures was painted: x, z, x, z in metres
};
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<uniform> K: Look;
@group(0) @binding(2) var tAir: texture_2d<f32>;
@group(0) @binding(3) var tCloud: texture_2d_array<f32>;
@group(0) @binding(4) var s: sampler;
override REFL: bool = false;
const EARTH = 6360000.;
const LOW = 1500.;
/// the air alone. Its picture holds one half turn from the sun in 64 points, once for the air and once for its haze
fn air(d: vec3f) -> vec3f {
  let up = max(d.y, 0.);
  let flat = normalize(d.xz + vec2f(1e-5, 0.));
  let round = normalize(K.sun.xz + vec2f(1e-5, 0.));
  let u = acos(clamp(dot(flat, round), -1., 1.)) / PI * 63. + .5;
  let q = clamp(sqrt(up), .5 / 64., 1. - .5 / 64.);
  let c = clamp(dot(d, K.sun.xyz), -1., 1.);
  let g = .76;
  let halo = (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) / (4. * PI) * .8 + .2 / (4. * PI);
  return textureSampleLevel(tAir, s, vec2f(u / 128., q), 0.).rgb + textureSampleLevel(tAir, s, vec2f((u + 64.) / 128., q), 0.).rgb * halo * K.above.w;
}
/// one picture of the clouds, looked up where the wind has carried them since
fn cloud(d: vec3f, moved: vec2f, layer: i32) -> vec4f {
  let b = EARTH * d.y;
  let e = 2. * EARTH * LOW + LOW * LOW;
  let q = d.xz * (e / (sqrt(b * b + e) + b)) + moved;
  let rise = LOW - dot(q, q) / (2. * EARTH);
  let el = atan2(rise, length(q));
  let uv = vec2f(atan2(q.x, q.y) / (2. * PI) + .5, pow(max(el, 0.) / (PI * .5), 1. / 1.5));
  let c = textureSampleLevel(tCloud, s, uv, layer, 0.);
  return vec4f(c.r * c.r * 3., c.gba);
}
fn sky(d: vec3f, all: bool) -> vec3f {
  let up = max(d.y, 0.);
  let shut = K.light.w;
  let grey = mix(K.grey.rgb, K.greyTop.rgb, 1. - exp(-up * 3.));
  let clear = air(d);
  var c = mix(clear, grey, shut * shut);
  c += K.city.rgb * (exp(-up * 5.) + .12);
  var m = vec4f(0.);
  if (d.y > .002) {
    m = mix(cloud(d, K.moved.xy, i32(K.below.w)), cloud(d, K.moved.zw, i32(K.grey.w)), K.greyTop.w);
  }
  if (!all) { c += heaven(d, up) * (1. - m.a) * (1. - m.a) * (1. - shut) * (1. - m.b); }
  c = mix(c, K.high.rgb + K.above.rgb * .6, m.b * (1. - shut));
  let body = K.light.rgb * m.r + K.above.rgb * m.g + (K.below.rgb + K.city.rgb * .9) * max(m.a - m.g, 0.);
  // distance takes the clouds into the haze above the horizon
  let clean = exp(-LOW / max(up, .02) / 42000. - pow(K.high.w * 60. / max(up, .02), 1.35));
  let veil = mix(c, K.grey.rgb, shut * (1. - clean));
  c = c * (1. - m.a) + body * clean + veil * m.a * (1. - clean);
  c = mix(c, K.grey.rgb, (1. - exp(-pow(K.high.w * 60. / max(up, .02), 1.35))) * shut);
  return c;
}
/// sun, moon and stars
fn heaven(d: vec3f, up: f32) -> vec3f {
  var c = vec3f(0.);
  let thick = exp(-.1 / (up + .04));
  let a = dot(d, K.sun.xyz);
  if (a > .9998) { c += K.sun.w * sst(.99994, .99997, a) * K.high.rgb * 9.; }
  if (K.moon.w > 0.) {
    let r = .007; // a little larger than it is
    let e = normalize(cross(K.moon.xyz, vec3f(0., 1., 0.)));
    let f = cross(e, K.moon.xyz);
    let q = vec2f(dot(d, e), dot(d, f)) / r;
    let rr = dot(q, q);
    let front = dot(d, K.moon.xyz);
    if (front > .9) {
      c += vec3f(.5, .55, .7) * K.moon.w * (.02 * exp(-rr * .02) + .006 * sst(.9, 1., front) * front) * thick;
      if (rr < 1.2) {
        let n = e * q.x + f * q.y - K.moon.xyz * sqrt(max(1. - rr, 0.));
        let seas = mix(.55, 1., sst(.35, .62, vnoise(q * 1.7 + 4.) * .65 + vnoise(q * 5. + 9.) * .35));
        c += vec3f(1., .93, .82) * K.moon.w * seas * sqrt(sat(dot(n, K.sun.xyz))) * sst(1.04, .92, rr) * mix(.4, 1., thick);
      }
    }
  }
  if (K.city.w > 0.) {
    // one star at most in each small square of a cube around us
    let b = abs(d);
    var q = vec3f(d.yz, 1. + step(0., d.x)) / vec3f(b.x, b.x, 1.);
    if (b.y > b.x && b.y > b.z) { q = vec3f(d.xz, 5.) / vec3f(b.y, b.y, 1.); } else if (b.z > b.x) { q = vec3f(d.xy, 3. + step(0., d.z)) / vec3f(b.z, b.z, 1.); }
    let g = q.xy * 46.;
    let i = floor(g) + q.z * 131.;
    let k = h22(i + 17.);
    if (k.x > .86) {
      let at = .2 + .6 * h22(i + 71.);
      let v = (g - floor(g) - at) / 46. * F.res.y / 1.6; // in about pixels
      let big = pow(k.y, 7.);
      c += mix(vec3f(1., .8, .62), vec3f(.72, .84, 1.), h21(i + 5.)) * K.city.w * (.03 + big) * exp(-dot(v, v) * 2.6) * thick * thick;
    }
  }
  return c;
}
struct VO { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> VO { let q = vec2f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1.); return VO(vec4f(q, 0., 1.), q); }
/// the whole sky, once around and from straight up to straight down
@fragment fn all(i: VO) -> @location(0) vec4f {
  let uv = i.p.xy / vec2f(2048., 1024.);
  let ph = (uv.x - .5) * 2. * PI;
  let th = uv.y * PI;
  let d = vec3f(sin(th) * sin(ph), cos(th), sin(th) * cos(ph));
  var c = sky(normalize(vec3f(d.x, max(d.y, .001), d.z)), true);
  if (d.y < 0.) { c = mix(c, F.horizon.rgb * .28, sst(-.05, -.15, d.y)); } // not at once: fog() looks close to the horizon
  return vec4f(c, 1.);
}
struct FO { @location(0) c: vec4f, @location(1) v: vec2f };
@fragment fn view(i: VO) -> FO {
  let a = F.ivp * vec4f(i.uv, .5, 1.);
  var d = normalize(a.xyz / a.w - F.cam.xyz);
  let far = F.cam.xyz + d * 5000.;
  let c = F.vpNJ * vec4f(far, 1.);
  let p = F.prevVP * vec4f(far, 1.);
  if (REFL) { d = reflect(d, F.mirror.xyz); d = normalize(vec3f(d.x, abs(d.y), d.z)); }
  var o: FO;
  let e = normalize(vec3f(d.x, max(d.y, .001), d.z));
  var seen = sky(e, false);
  if (d.y < 0. && !REFL) { // the land beyond the city: its far end is lost in the haze, so there is no edge to the world
    let far = max(F.cam.y, 2.) / max(-d.y, 1e-4);
    seen = mix(seen, F.horizon.rgb * vec3f(.3, .31, .26), exp(-far * .0006));
  }
  o.c = vec4f(seen, select(1., 0., REFL)); // in the mirror image: endlessly far, see waterLight
  o.v = (c.xy / c.w - p.xy / p.w) * vec2f(.5, -.5);
  return o;
}
