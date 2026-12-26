// The ground of the streets (material 11): asphalt, setts, pavements, kerbs, dirt and puddles; its close-up is in ../road.wgsl.
/** puddle: how much of this spot is standing water */
fn streetGround(s0: Sf, i: VO, N: vec3f, dpx: vec3f, dpy: vec3f, gx: vec2f, gy: vec2f, wet: f32, dist: f32, puddle0: ptr<function, f32>) -> Sf {
  var s = s0; var puddle = *puddle0;
  var f = textureSampleLevel(tField, sR, (i.w.xz - F.world.xy) / 1536., 0.) * 4.;
  if (i.e.x > .5) { f = vec4f(i.e.y * 8. - 4., -4., -4., -4.); }
  /* the street under a bridge brings its own distance to the kerb */
  let air = i.e.x > .125 && i.e.x < .5; // on the airfield, see airfield.wgsl
  let px = max(length(dpx.xz), length(dpy.xz)) * .7 + .004;
  let g = i.w.xz;
  let patchy = vnoise(g * .11 + 40.);
  let nz = vnoise(g * .23) * .6 + vnoise(g * .9 + 7.) * .4;
  let kR = band(f.r, px);
  let kG = band(f.g + (nz - .5) * .3, px + .08);
  let kS = band(f.a, px);
  let strip = !air && i.e.x < .5 && inStrip(g); // see strip.wgsl
  let kerb = band(f.r + .17, px) * (1. - kR) * step(f.b, -2.) * select(1., step(f.g, -3.2), strip);
  let ew = band(f.b + 2.9, .3);
  var asph: Tx; var slab: Tx; var sett: Tx; var gr: Tx; let kA = kR * (1. - kS); // read only the surfaces that show here
  if (kA > 0. || kerb > 0.) { asph = tx(0, g / 4., gx / 4., gy / 4.); }
  if (kS < 1. && kG < 1. && kA < 1.) { slab = tx(1, g / 2., gx / 2., gy / 2.); }
  if (kS > 0. && kG < 1.) { sett = tx(2, g / 1.55, gx / 1.55, gy / 1.55); }
  if (kG > 0. || ew * (1. - kR) > 0.) { gr = tx(5, g / 2.5, gx / 2.5, gy / 2.5); }
  var a = slab.a * vec3f(.285, .275, .26) * mix(.9, 1.07, nz);
  var r = slab.r;
  var n = slab.n;
  a = mix(a, sett.a * vec3f(.27, .255, .24) * mix(.86, 1.1, nz) * mix(1.04, .9, patchy), kS);
  r = mix(r, sett.r, kS);
  n = mix(n, sett.n, kS);
  a = mix(a, gr.a * mix(vec3f(.075, .105, .03), vec3f(.12, .12, .045), nz) * mix(.78, 1.18, vnoise(g * 2.9)), kG);
  r = mix(r, .95, kG);
  n = mix(n, gr.n, kG);
  let track = sst(.35, .65, vnoise(vec2f(f.r * 1.3, patchy * 3.)));
  a = mix(a, asph.a * mix(vec3f(.062, .063, .066), vec3f(.092, .092, .093), patchy) * mix(1., .85, track), kR * (1. - kS));
  r = mix(r, asph.r, kR * (1. - kS));
  n = mix(n, asph.n, kR * (1. - kS));
  a = mix(a, vec3f(.3, .285, .27) * asph.a, kerb);
  var firm = 1.;
  if (strip) {
    let k = stripGround(f, g, gx, gy, px, nz, N.y < .5, kR, kS, a, r, n);
    a = mix(k.a, a, kerb);
    r = k.r;
    n = k.n;
    firm = k.firm;
  }
  let quay = step(.5, i.e.y) * step(i.e.x, .5);
  let course = abs(fract(i.w.y / .42) - .5);
  a = mix(a, mix(vec3f(.075, .07, .05) * gr.a, vec3f(.25, .24, .225) * (.75 + .35 * nz) * mix(1., .55, sst(.44, .5, course)) *
    mix(.55, 1., sst(.45, 1.1, i.w.y)), quay) /* the river has walls of stone, darker where it is wet */, ew * (1. - kR)); // bank
  if (air) {
    let k = airGround(f, g, gx, gy, px, dist);
    a = k.a;
    r = k.r;
    n = k.n;
  } else if (!REFL && kR > 0. && dist < 110.) {
    let k = roadWear(g, gx, gy, kA * firm, kR * firm, f.r, a, r, n.xy);
    let far = sst(110., 80., dist);
    a = mix(a, k.a, far);
    r = mix(r, k.r, far);
    s.m = k.m * far;
    n = vec3f(mix(n.xy, k.n, far), n.z);
  } // see road.wgsl
  let gut = select(kR * sst(.55, .0, f.r), 0., air);
  a *= 1. - gut * .35;
  puddle = sat(sst(.56, .72, nz + gut * .22 + (vnoise(g * 2.3) - .5) * .12) * (1. - kG) * (1. - ew)) * wet;
  let w = wet * (1. - kG * .75);
  s.a = a * mix(1., .52, w * .9);
  s.r = mix(r, mix(.36, .24, kR), w);
  s.r = mix(s.r, .04, puddle);
  n = normalize(vec3f(n.xy * mix(1., .55, w) * (1. - puddle * .97) * mix(1., .4, sat(dist / 70.)), n.z));
  if (!REFL && F.rain.x > 0. && dist < 26. && puddle > 0.) { n = normalize(n + vec3f(rings(g) * .25 * puddle * w * sst(26., 8., dist), 0.)); }
  s.n = normalize(vec3f(n.x + N.x, N.y, n.y + N.z));
  let q = i.w.xz - F.car.xz;
  let cs = cos(F.car.w);
  let sn = sin(F.car.w);
  let lc = abs(vec2f(q.x * cs - q.y * sn, q.x * sn + q.y * cs));
  let bx = length(max(lc - vec2f(.62, 1.95), vec2f(0.)));
  let lift = sst(.12, .9, F.car.y - i.w.y); // the dark under the car goes when it flies
  s.ao = select(mix(mix(.12, 1., sst(.0, .75, bx)), 1., lift), 1., abs(i.w.y - F.car.y) > 2.);
  for (var k = 0; k < 16; k += 2) {
    let A = F.traffic[k];
    let S = F.traffic[k + 1];
    let d = i.w.xz - A.xz;
    if (S.x > 0. && dot(d, d) < 72. && abs(i.w.y - A.y) < 2.) {
      let c = cos(A.w);
      let n = sin(A.w);
      let l = vec2f(d.x * c - d.y * n, d.x * n + d.y * c - (S.y - S.z) * .5);
      s.ao = min(s.ao, mix(.12, 1., sst(0., .75, length(max(abs(l) - vec2f(S.x - .23, (S.y + S.z) * .5 - .27), vec2f(0.))))));
    }
  }
  *puddle0 = puddle;
  return s;
}
