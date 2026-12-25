// The water of the fountain in front of the Riga Congress Centre: drops that rise, slow down and fall back, drawn over the finished picture like the rain.
// Built together with post.wgsl and rain.wgsl, whose bindings, corners and tone curve it uses, and with the measurements that src/fountain.ts writes in front.
// Nothing is remembered from picture to picture: where a drop is follows from its number and the time alone.
const FALL = 9.81;
struct WO {
  @builtin(position) p: vec4f,
  @location(0) q: vec2f,
  @location(1) @interpolate(flat) c: vec3f,
  @location(2) @interpolate(flat) a: vec2f, // how dense it is, and its depth
};
struct Drop { at: vec3f, v: vec3f, size: f32, k: f32 };

/** a corner of one of the eight sides, r metres from the middle */
fn edge(r: f32, side: f32, along: f32) -> vec2f {
  let a = JETS_AT.z + side * PI / 4.;
  return JETS_AT.xy + mix(vec2f(cos(a), sin(a)), vec2f(cos(a + PI / 4.), sin(a + PI / 4.)), along) * r;
}
/** One drop of a jet that rises `high` metres from `foot`. wide: how fast it spreads, in m/s; h: four random numbers. */
fn thrown(foot: vec3f, high: f32, wide: f32, id: f32, h: vec4f) -> Drop {
  let now = F.cam.w;
  let up = sqrt(2. * FALL * high * mix(.8, 1.03, sqrt(h.x)));
  let long = 2. * up / FALL;
  let turn = now / long + h.y;
  let t = fract(turn) * long;
  let s = h22(vec2f(id * .37, floor(turn) % 997.)); // spreads another way each time it rises
  let a = s.x * 2. * PI;
  let out = vec2f(cos(a), sin(a)) * wide * sqrt(s.y);
  let wind = F.rain.yz * .05; // grows with the time in the air
  let at = foot + vec3f(out.x * t + wind.x * t * t, up * t - .5 * FALL * t * t, out.y * t + wind.y * t * t);
  let v = vec3f(out.x + 2. * wind.x * t, up - FALL * t, out.y + 2. * wind.y * t);
  return Drop(at, v, mix(.6, 1.4, h.z), sst(0., .04, t));
}
/** Drops that jump up where a jet falls back onto the granite. */
fn splash(foot: vec3f, wide: f32, h: vec4f) -> Drop {
  let up = mix(.7, 1.7, h.x);
  let long = 2. * up / FALL;
  let t = fract(F.cam.w / long + h.y) * long;
  let a = h.z * 2. * PI;
  let dir = vec3f(cos(a), 0., sin(a));
  let v = dir * wide * 2. + vec3f(0., up - FALL * t, 0.);
  return Drop(foot + dir * (wide * h.w + wide * 2. * t) + vec3f(0., up * t - .5 * FALL * t * t, 0.), v, .7, .7);
}
/** Water that runs over the edge of a tier. */
fn spill(id: f32, h: vec4f) -> Drop {
  let k = min(u32(h.x * h.x * f32(TIERS)), TIERS - 1u);
  let r = TIER[k].x + .05;
  let low = select(POOL, TIER[max(k, 1u) - 1u].y, k > 0u);
  let deep = TIER[k].y - low;
  let long = sqrt(2. * deep / FALL) * 1.8; // held back by the stone
  let turn = F.cam.w / long + h.y;
  let t = fract(turn);
  let s = h22(vec2f(id * .53, floor(turn * .25) % 997.));
  let xz = edge(r, floor(h.z * 8.), s.x);
  return Drop(vec3f(xz.x, TIER[k].y - deep * t * t, xz.y), vec3f(0., -14. * deep * (.3 + t) / long, 0.), .55, .3);
}

@vertex fn vsJet(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> WO {
  let none = WO(vec4f(2., 2., 0., 1.), vec2f(0.), vec3f(0.), vec2f(0.));
  let id = f32(n);
  let h = vec4f(h22(vec2f(id * .731, id * .0137 + 5.)), h22(vec2f(id * .0377 + 9., id * .619)));
  var d: Drop;
  if (n < TALL_DROPS) {
    let foot = vec3f(JETS_AT.x, TIER[TIERS - 1u].y + .1, JETS_AT.y);
    if (n % 9u == 0u) { d = splash(foot, .5, h); } else {
      // a dense core, and a veil that the air tears off it
      d = thrown(foot, TALL, select(.1, .6, n % 3u > 0u), id, h);
      d.size *= select(1.9, .95, n % 3u > 0u);
      d.v *= select(2.8, 1., n % 3u > 0u || d.v.y < 0.); // the core is one white column
    }
  } else if (n < TALL_DROPS + JETS * JET_DROPS) {
    var j = (n - TALL_DROPS) / JET_DROPS;
    var k = 0u;
    loop { // which tier it is on
      let on = u32(TIER[k].z) * 8u;
      if (j < on || k + 1u >= TIERS) { break; }
      j -= on;
      k += 1u;
    }
    let per = u32(TIER[k].z);
    let xz = edge(TIER[k].x - INSET, f32(j / per), (f32(j % per) + .5) / f32(per));
    let foot = vec3f(xz.x, TIER[k].y + .04, xz.y);
    let own = h21(vec2f(f32(j) * 3.7, f32(k) + 2.));
    let high = TIER[k].w * mix(.88, 1.08, own) * (1. + .05 * sin(F.cam.w * (1.3 + own) + own * 40.)); // the pressure is never quite even
    if (n % 6u == 0u) { d = splash(foot, .16, h); } else { d = thrown(foot, high, .09, id, h); }
  } else { d = spill(id, h); }

  let dist = distance(d.at, F.cam.xyz);
  if (dist < .4) { return none; }
  let a = F.vpNJ * vec4f(d.at, 1.);
  let b = F.vpNJ * vec4f(d.at - d.v * .016, 1.); // as long as the picture is exposed
  if (min(a.w, b.w) < .3) { return none; }
  let pa = a.xy / a.w * F.out.xy * .5;
  let pb = b.xy / b.w * F.out.xy * .5;
  let real = .034 * d.size * zoom() / dist * F.out.y * .5;
  let wide = max(real, 1.1); // never thinner than a pixel: fainter instead
  let run = pa - pb;
  let len = length(run);
  let along = select(vec2f(0., 1.), run / max(len, .001), len > .01);
  let q = corner(i);
  let mid = (pa + pb) * .5 + along * q.y * (len * .5 + wide) + vec2f(-along.y, along.x) * q.x * wide;
  // white water: lit by the sky from all sides, by the sun mostly from behind
  let look = (d.at - F.cam.xyz) / dist;
  let sun = F.sunCol.rgb * F.sun.w * (.16 + .5 * pow(sat(dot(look, F.sun.xyz)), 6.)) * sat(F.sun.y * 6.);
  let sky = mix(F.horizon.rgb, F.zenith.rgb, .45);
  let lit = (sun + sky * .75 + F.par.y * vec3f(.05, .043, .034)) * mix(.75, 1.3, h.w);
  var o: WO;
  o.p = vec4f(mid / (F.out.xy * .5), 0., 1.);
  o.q = q;
  o.c = agx(lit * F.par.w);
  let clear = exp(-pow(dist * F.horizon.a, 1.35)); // it fades into haze as everything does, see fog in scene/light.wgsl
  o.a = vec2f(d.k * min(1., real * real / (wide * wide) * 1.5) * .9 * clear, max(a.z / a.w, b.z / b.w));
  return o;
}
@fragment fn fsJet(i: WO) -> @location(0) vec4f {
  if (textureLoad(td, vec2i(i.p.xy / F.out.xy * F.res.xy), 0) > i.a.y) { discard; }
  let a = i.a.x * sst(1., .25, length(i.q));
  return vec4f(i.c * a, a);
}
