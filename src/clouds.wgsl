// Clouds as bodies of vapour in the sky. A small block of noise is made once (`noise`); `paint` follows a ray through the clouds for every point of a picture of
// the sky above the horizon. That is far too slow for every frame, so the picture is painted in strips over many frames, see sky.ts, and sky.wgsl moves and
// colours it. Stored: light of the sun (square root of a third), light of the sky, thin high cloud, and how much is covered.
struct Paint {
  sun: vec4f,   // direction the light comes from; how closed the cover is, 0 to 1
  wind: vec4f,  // how far the clouds have moved, x, z, in metres; cover, 0 to 1; how much the sun clears the sky around itself
  size: vec4f,  // size of the picture in points; size of a point in radians
};
@group(0) @binding(0) var<uniform> U: Paint;
@group(0) @binding(1) var tN: texture_3d<f32>;
@group(0) @binding(2) var sN: sampler;
@group(0) @binding(3) var toN: texture_storage_3d<rgba8unorm, write>;
const SIDE = 64.;
fn h33(p: vec3f) -> vec3f {
  var q = fract(p * vec3f(.1031, .1030, .0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}
fn wrap3(p: vec3f, n: f32) -> vec3f { return p - n * floor(p / n); }
/// round cells: 1 in their middle, 0 between them; repeats every n
fn cells(p: vec3f, n: f32) -> f32 {
  let i = floor(p);
  let f = p - i;
  var d = 1.;
  for (var k = 0; k < 27; k++) {
    let o = vec3f(f32(k % 3), f32(k / 3 % 3), f32(k / 9)) - 1.;
    let v = o + h33(wrap3(i + o, n) + n * 1.7) - f;
    d = min(d, dot(v, v));
  }
  return 1. - sqrt(d);
}
fn slope3(p: vec3f, f: vec3f, n: f32) -> f32 { return dot(h33(wrap3(p, n) + n * 3.1) * 2. - 1., f); }
fn perlin(p: vec3f, n: f32) -> f32 {
  let i = floor(p);
  let f = p - i;
  let u = f * f * f * (f * (f * 6. - 15.) + 10.);
  let e = vec2f(0., 1.);
  let a = mix(slope3(i, f, n), slope3(i + e.yxx, f - e.yxx, n), u.x);
  let b = mix(slope3(i + e.xyx, f - e.xyx, n), slope3(i + e.yyx, f - e.yyx, n), u.x);
  let c = mix(slope3(i + e.xxy, f - e.xxy, n), slope3(i + e.yxy, f - e.yxy, n), u.x);
  let d = mix(slope3(i + e.xyy, f - e.xyy, n), slope3(i + e.yyy, f - e.yyy, n), u.x);
  return mix(mix(a, b, u.y), mix(c, d, u.y), u.z);
}
/// red: billows of three sizes on soft noise; green: finer billows; blue: finest; alpha: soft noise alone
@compute @workgroup_size(4, 4, 4) fn noise(@builtin(global_invocation_id) id: vec3u) {
  let p = (vec3f(id) + .5) / SIDE;
  var soft = 0.;
  var a = .55;
  var n = 4.;
  for (var k = 0; k < 4; k++) {
    soft += a * perlin(p * n, n);
    n *= 2.;
    a *= .5;
  }
  soft = clamp(soft * .8 + .5, 0., 1.);
  let w1 = cells(p * 4., 4.);
  let w2 = cells(p * 8., 8.);
  let w3 = cells(p * 16., 16.);
  let billow = w1 * .6 + w2 * .28 + w3 * .12;
  textureStore(toN, id, vec4f(clamp(mix(billow, 1., soft) * soft * .35 + billow * .65, 0., 1.), w2 * .65 + w3 * .35, w3, soft));
}

const THICK = .055; // share of light lost per metre in the densest vapour
const EARTH = 6360000.;
fn grain(p: vec3f, size: f32) -> vec4f { return textureSampleLevel(tN, sN, p / size, 0.); }
fn lift(x: f32, a: f32, b: f32) -> f32 { return clamp((x - a) / (b - a), 0., 1.); }
/// lower and upper edge of the clouds, metres
fn floorOf() -> f32 { return mix(1250., 900., U.sun.w); }
fn deep() -> f32 { return mix(1150., 650., U.sun.w); }
/// how much cloud there may be over a spot: heaps with open sky between them, closing up with the cover
fn heap(q: vec2f) -> f32 {
  let big = grain(vec3f(q.x, 7000., q.y), 46000.).a;
  let mid = grain(vec3f(q.x, 2300., q.y), 12500.).r;
  let n = (big - .5) * 1.1 + (mid - .42) * 1.25 + .5;
  let c = U.wind.z;
  return clamp((n - (1. - c)) / .34 + U.sun.w * U.sun.w * .75, 0., 1.);
}
/// x: density; y: height within the cloud, 0 to 1. rough: without the fine edge
fn vapour(p: vec3f, h0: f32, rough: bool) -> f32 {
  let q = p + vec3f(U.wind.x, 0., U.wind.y);
  let c = heap(q.xz);
  if (c <= 0.) { return 0.; }
  // the base is not a plane: it hangs down in lumps, and rags of it are torn off
  let sag = (1. - grain(q * vec3f(1., .4, 1.), 1900.).g) * .15 + (1. - grain(q * vec3f(1., .4, 1.) + 500., 640.).g) * .075;
  let h = h0 - sag * sst(.45, .0, h0);
  if (h <= 0.) { return 0.; }
  let top = mix(.22 + .78 * c, .55 + .45 * grain(q * vec3f(1., 0., 1.), 9000.).r, U.sun.w);
  let y = h / top;
  if (y >= 1.) { return 0.; }
  let shape = sst(0., .1, h) * (1. - y * y * mix(1., .6, U.sun.w)); // flat below, round above
  let body = grain(q, 3000.).r * .62 + grain(q + 900., 1500.).r * .38;
  let edge = 1. - c * shape * .9;
  var d = lift(body * .95 + .05, edge, 1.) ;
  if (d <= 0.) { return 0.; }
  if (!rough) {
    let g = grain(q, 760.).g * .62 + grain(q + 300., 330.).g * .38;
    let f = mix(1. - g, g, sst(.12, .02, h)); // billows, and wisps at the base
    d = lift(d, f * .55 * (1. - sst(.0, .75, d)), 1.) * mix(1., .35 + 1.5 * f, .8 * sst(.5, .1, h));
  }
  return d * mix(1., 1.5, h) * mix(1., .75, U.sun.w);
}
fn heightAt(up: f32, t: f32) -> f32 { return t * up + t * t * (1. - up * up) / (2. * EARTH); }
/// distance to a shell above the ground
fn shell(up: f32, h: f32) -> f32 {
  let b = EARTH * up;
  let e = 2. * EARTH * h + h * h;
  return e / (sqrt(b * b + e) + b);
}
fn lobe(c: f32, g: f32) -> f32 { return (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5); }
struct PO { @builtin(position) p: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> PO { return PO(vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0., 1.)); }
@fragment fn paint(i: PO) -> @location(0) vec4f {
  let uv = i.p.xy / U.size.xy;
  let az = (uv.x - .5) * 2. * PI;
  let el = pow(uv.y, 1.5) * PI * .5;
  let d = vec3f(cos(el) * sin(az), sin(el), cos(el) * cos(az));
  let low = floorOf();
  let thick = deep();
  let sun = U.sun.xyz;
  let near = dot(d, sun);
  let t0 = shell(d.y, low);
  let t1 = min(shell(d.y, low + thick), t0 + 30000.);
  let far = 62000.;
  var t = t0;
  var through = 1.;
  var lit = 0.;
  var sky = 0.;
  if (t0 < far) {
    let fine = clamp(t0 * .011, 42., 260.);
    var open = true;
    var done = t0; // up to here nothing was missed
    // close to the sun the sky is clear, so that the ground may be sunny
    let hole = U.wind.w * sst(.955, .996, near);
    // light thrown on by the vapour: forward around the sun, and evened out by being scattered again and again
    var w = vec3f(0.);
    w.x = mix(lobe(near, -.15), lobe(near, .78), .55) ;
    w.y = mix(lobe(near, -.08), lobe(near, .45), .55) ;
    w.z = 1.;
    for (var k = 0; k < 110; k++) {
      if (t > t1 || through < .015) { break; }
      let p = d * t;
      let h = (heightAt(d.y, t) - low) / thick;
      if (open) {
        if (vapour(p, h, true) <= 0.) { t += fine * 2.2; continue; }
        open = false;
        t = max(done, t - fine * 1.6);
        continue;
      }
      var v = vapour(p, h, t > 24000.) * (1. - hole);
      if (v <= 0.) {
        if (vapour(p, h, true) <= 0.) { open = true; }
        t += fine;
        done = t;
        continue;
      }
      let k0 = v * THICK;
      // vapour between here and the sun
      var on = 0.;
      var s = 28.;
      var at = 0.;
      for (var j = 0; j < 5; j++) {
        let q = p + sun * (at + s * .5);
        let hq = h + sun.y * (at + s * .5) / thick;
        if (hq < 1. && hq > 0.) { on += vapour(q, hq, j > 1) * s; }
        at += s;
        s *= 2.1;
      }
      let depth = on * THICK;
      let light = w.x * exp(-depth) * .5 + w.y * exp(-depth * .35) * .34 + w.z * exp(-depth * mix(.09, .2, U.sun.w)) * mix(.34, .46, U.sun.w);
      let go = exp(-k0 * fine);
      let part = through * (1. - go);
      let hollow = mix(1., 1. - exp(-depth * 1.4 - .35), .55); // edges are thin and scatter little back
      lit += part * light * hollow;
      sky += part * (.22 + .78 * h) * mix(1., exp(-on * mix(.004, .02, U.sun.w)), mix(.5, .8, U.sun.w));
      through *= go;
      t += fine;
      done = t;
    }
  }
  let fade = 1. - sst(far * .6, far, t0);
  let cover = (1. - through) * fade;
  // thin high cloud: combed by the wind
  let hi = shell(d.y, 8500.);
  let q = (d * hi).xz + U.wind.xy * 1.5;
  let r = vec2f(q.x * .83 + q.y * .56, -q.x * .56 + q.y * .83);
  let comb = grain(vec3f(r.x * .3, 100., r.y) + grain(vec3f(r * .5, 3000.).xzy, 21000.).a * 5000., 17000.).a * .6 + grain(vec3f(r.x * .4, 900., r.y), 5200.).a * .4;
  let veil = sst(.5, .78, comb) * sst(.42, .68, grain(vec3f(q.x, 5000., q.y), 90000.).a + .06) * .3 * (1. - U.sun.w) * exp(-hi / 90000.);
  let grit = (h21(i.p.xy) - .5) / 255.;
  return vec4f(sqrt(lit * fade / 3.), sky * fade, veil, cover) + grit;
}
