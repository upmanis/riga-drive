// The ground of the streets (material 11): asphalt, setts, pavements, kerbs, dirt and puddles; its close-up is in ../road.wgsl.
/** puddle: how much of this spot is standing water */
fn streetGround(s0: Sf, i: VO, N: vec3f, dpx: vec3f, dpy: vec3f, gx: vec2f, gy: vec2f, ux: vec2f, uy: vec2f, wet: f32, dist: f32, puddle0: ptr<function, f32>) -> Sf {
  var s = s0; var puddle = *puddle0;
  var f = textureSampleLevel(tField, sR, (i.w.xz - F.world.xy) / 1536., 0.) * 4.;
  if (i.e.x > .5) { f = vec4f(i.e.y * 8. - 4., -4., -4., -4.); }
  /* the street under a bridge brings its own distance to the kerb */
  let air = i.e.x > .125 && i.e.x < .5; // on the airfield, see airfield.wgsl
  let px = max(length(dpx.xz), length(dpy.xz)) * .7 + .004;
  let g = i.w.xz;
  let W = mottle(g, gx, gy, 67.);
  let turned = mat2x2f(.8, .6, -.6, .8);
  let V = mottle(turned * g, turned * gx, turned * gy, 9.3);
  let patchy = W.w;
  let nz = W.z * .6 + V.x * .4;
  let kR = band(f.r, px);
  var kG = band(f.g + (nz - .5) * .12 + (V.w - .5) * .16, px + .03); // a clean edge, frayed by a hand's breadth
  let bank = i.c.g < .995 && i.e.x < .5; // close to water, see bankSide in water.wgsl
  if (bank) { kG = max(kG, sst(4.5, 3., i.c.g * 12.) * sst(.985, .95, N.y) * (1. - kR) * sst(1.1, .6, i.c.r * 8. - i.c.g * 7.5)); } // slopes down to the water are green, also where the map says nothing; the top of a quay is not
  let kS = band(f.a, px);
  let strip = !air && i.e.x < .5 && inStrip(g); // see strip.wgsl
  let here = !air && !strip; // the city: beyond it the numbers below zero mean something else
  let kP = select(0., band(-3.5 - f.a, px) * (1. - kR), here); // paths of asphalt or gravel share a row with the cobbles, see settOrPath in tools/build-city.mjs
  let kerb = band(f.r + .17, px) * (1. - kR) * step(f.b, -2.) * select(1., step(f.g, -3.2), strip);
  let kA = kR * (1. - kS);
  let way = wayLaid(i.uv, i.xn, ux, uy, gx, gy); // which way the paving is laid
  let u = way.xy;
  let meet = line(way.z, .012, px) * .6; // two pieces of paving meet
  var a = vec3f(.2);
  var r = .8;
  var n = vec3f(0., 0., 1.);
  // read only the surfaces that show here
  let foul = sat(sst(1.1, .1, f.r) * step(0., f.r) + sst(-.8, .0, f.g) * .7 + sst(.62, .8, patchy) * .4); // what the rain washes together at kerbs and lawns
  if (kP < 1. && kS < 1. && kG < 1. && kR < 1. && kerb < 1.) {
    let k = pavers(g, u, gx, gy, foul, f.r, i.c.b < .5, W, V);
    a = k.a * (1. - meet);
    r = k.r;
    n = vec3f(k.n, 1.);
  }
  if (kP > 0. && kG < 1.) {
    let t = tx(0, g / 2.7, gx / 2.7, gy / 2.7);
    let fine = tx(9, g / .8, gx / .8, gy / .8);
    let worn = W.y * .6 + V.y * .4;
    let c = mix(t.a, fine.a, .55) * mix(vec3f(.112, .109, .104), vec3f(.146, .14, .13), worn);
    a = mix(a, mix(c, vec3f(.085, .07, .05) * fine.a, sst(-.2, -.03, f.g + (V.y - .5) * .24) * .6), kP);
    r = mix(r, .9, kP);
    n = mix(n, vec3f(fine.n.xy * .6 + t.n.xy * .4, 1.), kP);
  }
  if (kS > 0. && kG < 1.) {
    let k = setts(g, u, gx, gy, foul, step(f.r, -3.7), W, V);
    a = mix(a, k.a * (1. - meet), kS);
    r = mix(r, k.r, kS);
    n = mix(n, vec3f(k.n, 1.), kS);
  }
  var gr: Tx;
  if (kG > 0. || bank) { gr = tx(5, g / 2.5, gx / 2.5, gy / 2.5); }
  a = mix(a, gr.a * lawn(g, nz), kG);
  r = mix(r, .95, kG);
  n = mix(n, gr.n, kG);
  if (kA > 0.) {
    var t: Tx;
    if (px < .06) { t = tx(0, g / 4., gx / 4., gy / 4.); } else { t = txFar(0, g / 4., gx / 4., gy / 4.); }
    // the same picture once more, larger and turned, so that its repeats are not seen from a car
    let q = vec2f(g.x * .8 - g.y * .6, g.x * .6 + g.y * .8) / 11.;
    let wide = textureSampleLevel(tA, sR, q, 0, max(5.5, log2(px * 190.))).g * 2.; // only its larger spots
    let wheel = tracks(g, f.r); // tyres polish the road
    let tone = mix(vec3f(.078, .0785, .08), vec3f(.095, .094, .092), patchy);
    a = mix(a, mix(vec3f(1.), t.a, .62) * mix(1., wide, .34) * tone * mix(1.02, .86, wheel * mix(.4, 1., W.x)), kA);
    r = mix(r, t.r - .05 * wheel, kA);
    n = mix(n, vec3f(t.n.xy * .7, t.n.z), kA);
  }
  if (kerb > 0.) {
    let w = kerbWay(g, u);
    let fine = tx(9, g / .9, gx / .9, gy / .9);
    a = mix(a, kerbStone(dot(g - F.world.xy, w), along(w, gx, gy)) * fine.a * mix(.8, 1.08, nz), kerb);
    r = mix(r, .62, kerb);
    n = mix(n, vec3f(fine.n.xy * .4, 1.), kerb);
  }
  var firm = 1.;
  if (strip) {
    let k = stripGround(f, g, gx, gy, px, nz, N.y < .5, kR, kS, a, r, n);
    a = mix(k.a, a, kerb);
    r = k.r;
    n = k.n;
    firm = k.firm;
  }
  if (here) { // dirt and shade at the foot of houses, walls and trees: far from water its channel says how close one is, see tools/streets/foot.mjs
    let foot = sst(-3.3, -3.9, f.b + (V.y - .5) * .16) * step(i.e.x, .5);
    a *= mix(vec3f(1.), vec3f(.6, .575, .53), foot * mix(.75, 1., nz));
    r = mix(r, .95, foot * .6);
  }
  if (bank && kR < .5) { bankSide(&a, &r, &n, i, N, dpx, dpy, gr.a); }
  if (air) {
    let k = airGround(f, g, gx, gy, px, dist);
    a = k.a;
    r = k.r;
    n = k.n;
  } else if (!REFL && kR > 0. && dist < 80.) {
    let k = roadWear(g, gx, gy, kA * firm, kR * firm, f.r, a, r, n.xy);
    let far = sst(80., 55., dist);
    a = mix(a, k.a, far);
    r = mix(r, k.r, far);
    s.m = k.m * far;
    n = vec3f(mix(n.xy, k.n, far), n.z);
  } // see road.wgsl
  let gut = select(kR * sst(.6, .0, f.r + (nz - .5) * .35), 0., air);
  a = mix(a, vec3f(.062, .053, .042) * mix(.7, 1.3, vnoise(g * 9.)), gut * .62); // sand and dust along the kerb
  r = mix(r, .95, gut * .8);
  let w = wet * (1. - kG * .75);
  puddle = 0.;
  s.a = a;
  s.r = r;
  if (wet > 0.) { // stone soaks up water and turns dark; water stands only in low spots, and first of all in the joints
    let joint = min(length(n.xy), .6) * .16 * (1. - kA);
    let low = nz + gut * .16 + joint + (vnoise(g * 2.3) - .5) * .1;
    puddle = sat(sst(.67, .78, low) * (1. - kG)) * wet * (1. - .45 * kS); // rounded setts stand out of the water
    s.a = a * mix(1., .54, w);
    s.r = mix(r, mix(.5, .4, kA), w);
  }
  s.r = mix(s.r, .04, puddle);
  n = normalize(vec3f(n.xy * mix(1., .75, w) * (1. - puddle * .97) * mix(1., .4, sat(dist / 70.)), n.z));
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
