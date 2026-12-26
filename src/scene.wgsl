// The colour of every pixel of the scene. shade: first what the material is, then dirt, blood and rain, then its light. The parts are in scene/.
@fragment fn fs(i: VO, @builtin(front_facing) ff: bool) -> FO { return shade(i, ff); }
fn shade(i: VO, ff: bool) -> FO {
  let dpx = dpdx(i.w);
  let dpy = dpdy(i.w);
  let ux = dpdx(i.uv);
  let uy = dpdy(i.uv);
  let gx = dpx.xz;
  let gy = dpy.xz;
  let cg = vec2f(i.l.x * i.scl.x, i.w.y);
  let cgx = dpdx(cg);
  let cgy = dpdy(cg);
  var hy = i.w.y - land(i.w.xz); if (hy < -1.) { hy = 3.; } // metres above the ground; what is under a bridge does not know
  let mat = select(i.mat, ONLY, ONLY != 99u);
  if (REFL) { if (CAR && arch(mat, i.l, i.e.x)) { discard; } }
  var spray = vec4f(0.);
  if (mat == 19u) { spray = textureSampleGrad(tTwig, sR, i.uv, ux, uy); }
  let rim = fwidth(spray.a);
  if (REFL && mat == 19u && gap(spray.a, rim, .5, i.pos.xy)) { discard; }
  let v = normalize(F.cam.xyz - i.w);
  let dist = distance(F.cam.xyz, i.w);
  var N = normalize(i.n);
  let wet = F.par.x;
  var T = vec3f(1, 0, 0);
  if (abs(N.y) < .95) { T = normalize(cross(vec3f(0, 1, 0), N)); }
  let B = cross(N, T);
  var s = Sf(i.c, .8, 0., N, vec3f(0.), 1., 0.); var ground = false; var glass = false; var puddle = 0.; var t: Tx;
  if (mat == 16u) { // see scene/water.wgsl
    var o: FO;
    o.c = vec4f(max(fog(waterLight(i, v, dist, gx, gy), i.w, -v, dist), vec3f(0.)), select(1., 1. / dist, REFL));
    o.v = (i.cur.xy / i.cur.z - i.prev.xy / i.prev.z) * vec2f(.5, -.5);
    return o;
  }
  switch mat {
    case 11u: { ground = true; s = streetGround(s, i, N, dpx, dpy, gx, gy, ux, uy, wet, dist, &puddle); }
    case 40u: { s.r = select(.95, .8, i.e.x > .5); } // grass blades and flowers, see grass.wgsl
    case 23u: {
      t = tx(9, i.uv / .9, ux / .9, uy / .9);
      let worn = vnoise(i.w.xz * 1.1) * .6 + vnoise(i.w.xz * 5.) * .4;
      s.a = kerbStone(i.uv.x, abs(ux.x) + abs(uy.x) + .002) * t.a * mix(1., .55, wet) * mix(.6, 1., sst(.0, .06, i.uv.y + (worn - .5) * .05));
      s.r = mix(.7, .4, wet);
      s.n = normalize(T * t.n.x * .4 + B * t.n.y * .4 + N + vec3f(0., rounded(.12 - i.uv.y, .02), 0.));
    } // the stones of the kerb, dirty at the foot
    case 0u: {
      t = tx(3, i.uv / 3., ux / 3., uy / 3.);
      s.a *= t.a * weather(i.uv, hy, wet) * drips(i.uv, i.e.y, i.w.xz);
      s.r = t.r;
      s.n = normalize(T * t.n.x * .8 + B * t.n.y * .8 + N * t.n.z);
    }
    case 1u: {
      t = tx(4, i.uv / 1.4, ux / 1.4, uy / 1.4);
      let age = vnoise(i.uv * .37 + 3.) * .55 + vnoise(i.uv * 1.6 + 9.) * .45;
      let lime = sst(.5, .95, vnoise(i.uv * vec2f(.9, .22) + 30.) * .6 + vnoise(i.uv * vec2f(3.1, .9)) * .4) * .16;
      s.a = mix(vec3f(dot(s.a, vec3f(.3, .55, .15))), s.a, .74) * t.a * .9 * weather(i.uv, hy, wet) * mix(.78, 1.14, age);
      s.a = mix(s.a, vec3f(.3, .26, .22) * t.a.g, lime) * drips(i.uv, i.e.y, i.w.xz); // lime washed out of the joints
      s.r = .85;
      s.n = normalize(T * t.n.x + B * t.n.y + N * t.n.z);
    }
    case 2u: {
      t = tx(7, i.uv / 3., ux / 3., uy / 3.);
      s.a *= t.a;
      s.r = .75;
      s.n = normalize(T * t.n.x * .7 + B * t.n.y * .7 + N * t.n.z);
      s.a *= weather(i.uv, hy, wet) * drips(i.uv, i.e.y, i.w.xz);
    }
    case 9u: { t = tx(9, i.uv / 2., ux / 2., uy / 2.); s.a *= t.a; s.r = mix(.5, .3, wet); s.n = normalize(T * t.n.x * .4 + B * t.n.y * .4 + N * t.n.z); }
    case 3u, 22u: {
      t = tx(6, i.uv / 2.4, ux / 2.4, uy / 2.4);
      s.a *= t.a;
      if (mat == 22u) { s.a = mix(s.a, vec3f(.25, .42, .35), .5) * t.a; }
      s.r = mix(t.r, .3, wet * .6);
      s.m = select(.5, .15, mat == 22u || i.e.y > .5); // e.y = 1: painted sheet on a wall
      s.n = normalize(T * t.n.x * .8 + B * t.n.y * .8 + N * t.n.z);
    }
    case 4u: { t = tx(8, i.uv / 2., ux / 2., uy / 2.); s.a *= t.a; s.r = mix(.8, .45, wet); s.n = normalize(T * t.n.x + B * t.n.y + N * t.n.z); }
    case 5u: { t = tx(0, i.w.xz / 4., gx / 4., gy / 4.); s.a *= t.a; s.r = .8; }
    case 28u: {
      let g = vec2f(i.uv.x / 1.6, i.uv.y / 3.55);
      let gf = fract(g);
      let aa = vec2f(length(vec2f(ux.x, uy.x)) / 1.6, length(vec2f(ux.y, uy.y)) / 3.55) + .004;
      let inw = band(gf.x - .1, aa.x) * band(.9 - gf.x, aa.x) * band(gf.y - .3, aa.y) * band(.92 - gf.y, aa.y);
      let id = floor(g);
      let fade = sat(1.4 - max(aa.x, aa.y) * 2.);
      let on = step(h21(id + floor(i.w.xz / 40.) * 7.), F.par.z * .8);
      s.a = mix(s.a * .8, vec3f(.03), inw * fade);
      s.r = mix(.7, .08, inw * fade);
      s.em = vec3f(1., .72, .42) * on * inw * .5 * fade * F.par.z;
    }
    case 39u: {
      let g = i.uv / vec2f(2.9, 3.7);
      let aa = vec2f(length(vec2f(ux.x, uy.x)) / 2.9, length(vec2f(ux.y, uy.y)) / 3.7) + .004;
      let inw = band(gfr(g.x) - .29, aa.x) * band(.71 - gfr(g.x), aa.x) * band(gfr(g.y) - .28, aa.y) * band(.8 - gfr(g.y), aa.y);
      let far = sat(1.4 - max(aa.x, aa.y) * 2.);
      let on = step(h21(floor(g) + floor(i.w.xz / 40.) * 7.), F.par.z * .8);
      s.a = i.c * mix(.82, mix(1., .18, inw), far);
      s.r = .8;
      s.em = vec3f(1., .72, .42) * F.par.z * mix(.05 * F.par.z, on * inw * .5, far);
    } // house walls in the distance: windows are only painted on
    case 7u: {
      glass = true;
      s.a = vec3f(.02);
      s.r = .05;
      s.em = window(i, vec2f(1.15, 2.) * i.scl, i.seed, i.e.y > .5, T, vec3f(0, 1, 0), N, v, F.par.z * select(1., 1.5, i.e.y > .5));
      let wob = vec2f(vnoise(i.uv * 2.3 + i.seed * 50.), vnoise(i.uv * 2.3 + i.seed * 70. + 9.)) - .5;
      s.n = normalize(N + (T * wob.x + B * wob.y) * .007);
      if (i.e.y < .5) {
        let aw = vec2f(length(vec2f(ux.x, uy.x)), length(vec2f(ux.y, uy.y))) + .002;
        let e = min(i.uv, 1. - i.uv);
        let fr = max(max(1. - band(e.x - .055, aw.x), 1. - band(e.y - .035, aw.y)), max(1. - band(abs(i.uv.x - .5) - .03, aw.x), 1. -
          band(abs(i.uv.y - .71) - .016, aw.y)));
        if (fr > .5) {
          glass = false;
          s.a = vec3f(.62, .6, .55);
          s.r = .5;
          s.em = vec3f(0.);
          s.n = N;
        }
      }
    }
    case 33u: {
      let g = cg + vec2f(i.seed * 9., 0.);
      t = tx(3, g / 1.7, cgx / 1.7, cgy / 1.7);
      let k = i.e.y;
      s.a = i.c * mix(vec3f(1.), t.a, .7) * mix(vec3f(.62, .58, .52), vec3f(1.03), sst(.1, .75, k)) * weather(g, hy, wet);
      s.r = .8;
      s.ao = mix(.22, 1., k);
      s.n = normalize(T * t.n.x * .35 + B * t.n.y * .35 + N * t.n.z);
      if (i.e.x < .9) { // the Freedom Monument, see tools/monument.mjs: 1/4 travertine, 1/2 granite, 3/4 patinated copper
        var q = vec2f((i.l.x + i.l.z * .62) * i.scl.x, i.l.y * i.scl.y);
        if (abs(N.y) > .9) { q = i.l.xz * i.scl; }
        let fw = max(length(dpx), length(dpy));
        let dirt = mix(vec3f(.5, .47, .43), vec3f(1.04), sst(.1, .75, k)) * weather(g, hy, wet);
        if (i.e.x < .375) {
          let y = q.y + (vnoise(q * vec2f(.6, 1.3)) - .5) * .07;
          let lay = vnoise(vec2f(q.x * .3, y * 13.)) * .6 + vnoise(vec2f(q.x * .9, y * 41.)) * .4 * sat(1.4 - fw * 41.);
          let row = sst(.5, .72, vnoise(vec2f(q.x * .7 + 5., y * 17.)));
          let pit = row * sst(.62, .78, vnoise(vec2f(q.x * 62., y * 120.))) * sat(1.5 - fw * 80.);
          s.a = i.c * mix(vec3f(.84, .8, .73), vec3f(1.07, 1.06, 1.04), lay) * (1. - pit * .45) * (1. - row * .07) * dirt;
          s.ao *= 1. - pit * .4;
          s.r = mix(.72, .5, wet);
        } else if (i.e.x < .625) {
          let near = sat(1.5 - fw * 90.);
          let grain = mix(.5, vnoise(q * 120.) * .55 + vnoise(q * 57. + 3.) * .45, near);
          let mica = sst(.68, .8, vnoise(q * 140. + 17.)) * near;
          s.a = i.c * mix(.8, 1.2, grain) * mix(.92, 1.06, vnoise(q * 1.7)) * (1. - mica * .35) * dirt;
          s.r = mix(.6, .36, wet);
        } else {
          let run = vnoise(vec2f(q.x * 9., q.y * .9)) * .6 + vnoise(q * 5.) * .4;
          s.a = i.c * mix(vec3f(.62, .6, .55), vec3f(1.15, 1.12, 1.1), run) * mix(vec3f(.4, .36, .32), vec3f(1.), sst(.1, .8, k));
          s.r = .62;
          s.m = .15;
        }
      }
    } // carved stone: e.y = open sky baked per point, dirt stays in the hollows
    case 31u: {
      glass = true;
      s.a = vec3f(.02);
      s.r = .05;
      let shop = i.c.b > .4;
      s.em = window(i, max(i.c.rg * 8., vec2f(.2)) * i.scl, i.e.y + i.seed + floor(i.w.x * .02) * .13, shop, T, vec3f(0, 1, 0), N, v, F.par.z *
        select(1., 1.7, shop));
      if (i.c.b > .7) { s.em = vec3f(.004); }
      let wob = vec2f(vnoise(i.w.xy * 1.7 + i.w.z), vnoise(i.w.zy * 1.7 + 9.)) - .5;
      let tilt = h22(vec2f((i.e.y + i.seed + floor(i.w.x * .02) * .13) * 91., 7. + floor(i.w.y * .31))) - .5;
      s.n = normalize(N + T * (wob.x * .01 + tilt.x * .045) + B * (wob.y * .01 + tilt.y * .05));
      s.ao = mix(.62, 1.12, h21(tilt * 37. + 3.)); // how clean the pane is: this much of the street is mirrored in it
    }
    case 30u: { // rusticated stucco: flat blocks with sunk joints, courses .38 m high; e.y = 1 draws courses only
      t = tx(3, i.uv / 3., ux / 3., uy / 3.);
      let q = vec2f(i.uv.x / 1.15 + .5 * (floor(i.uv.y / .38) % 2.), i.uv.y / .38);
      let f = fract(q);
      let a = vec2f(length(vec2f(ux.x, uy.x)), length(vec2f(ux.y, uy.y))) + .002;
      let d = min(f, 1. - f) * vec2f(1.15, .38);
      let g = vec2f(1. - sst(.012, .032 + a.x, d.x), 1. - sst(.012, .032 + a.y, d.y)) * vec2f(step(i.e.y, .5), 1.) * vec2f(sat(.05 / a.x), sat(.05 / a.y));
      let sl = vec2f(select(1., -1., f.x > .5), select(1., -1., f.y > .5)) * g * (1. - g * .5);
      s.a *= t.a * weather(i.uv, hy, wet) * mix(.95, 1.04, h21(floor(q) + 4.)) * (1. - .26 * max(g.x, g.y));
      s.r = t.r;
      s.n = normalize(T * (t.n.x * .4 - sl.x * .4) + B * (t.n.y * .4 - sl.y * .4) + N);
      s.ao *= 1. - .2 * max(g.x, g.y);
    }
    case 32u: {
      if (i.e.x > .02 && i.e.x < .1) { s.coat = 1.; }
      if (i.e.x > .1 && i.e.x < .5) {
        let on = leds(i.uv * 2048., ux * 2048., uy * 2048.);
        s.a = vec3f(.006);
        s.r = .3;
        s.em = vec3f(1., .36, .035) * on * mix(1.5, 1.1, F.par.y) + vec3f(.004);
        break;
      }
      var p: vec3f;
      if (i.e.x > .5) {
        let q = 256. / vec2f(textureDimensions(tCity));
        let px = length(vec4f(ux, uy)) * 181.;
        let k = u32(i.c.g * 255. + .5);
        if (i.c.b > .5) { p = posters(i.uv * q, ux * q, uy * q, px, posterInks(k)); } else { p = letters(i.uv * q, ux * q, uy * q, px, inks(k)); }
      } else {
        p = textureSampleGrad(tSign, sR, i.uv * vec2f(1., .25), ux * vec2f(1., .25), uy * vec2f(1., .25)).rgb;
        if (i.c.r < .5) {
          p = layered(i.uv * vec2f(1., .25), ux * vec2f(1., .25), uy * vec2f(1., .25), length(vec4f(ux, uy)) * 1448., layerInks(u32(i.c.g * 255. + .5)));
        }
      } // e.x: the generated atlas, in units of 256 texels
      if (i.e.x > .07 && i.e.x < .1) { s.a = pow(p, vec3f(2.2)) * .45; s.r = .32; break; } // lettering on a car: its ground is the paint around it, see MAT.paint in tools/traffic/kit.mjs
      s.a = pow(p, vec3f(2.2)) * .85; s.r = .42; s.em = s.a * i.e.y * (F.par.y * 1.5 + .12); }
    case 29u: {
      if (i.e.y > .5 || i.e.x > .5) {
        let hue = h21(vec2f(i.seed * 311., 4.));
        let bg = mix(vec3f(.03, .035, .04), .5 + .5 * cos(6.283 * (hue + vec3f(0., .33, .67))), step(.6, hue) * .35);
        let lt = step(.5, h21(vec2f(i.seed * 87., 1.)));
        let u = i.uv / vec2f(1.8, .5);
        let cell = floor(u * vec2f(16., 1.));
        let gl = step(.32, u.y) * step(u.y, .7) * step(.18, u.x) * step(u.x, .82) * step(.4, h21(cell + floor(u.y * 9.) * 3.1 + i.seed * 40.)) *
          step(.2, fract(u.x * 16.)) * 0.;
        /* a shop without a known business keeps a plain board: names come from tools/signage.mjs */
        s.a = mix(bg, vec3f(.8, .76, .66), gl);
        s.em = s.a * (.08 + gl * 1.3) * lt * F.par.y * .8;
        if (i.e.y > .5) { s.a = i.c; s.em = i.c * F.par.y * .55; }
      }
    }
    case 6u: { s.r = mix(.5, .32, wet); s.m = .4; }
    case 8u: { s.m = 1.; s.r = .22; }
    case 25u: { s.m = 1.; s.r = .22; }
    case 18u: { s.m = .9; s.r = .24; }
    case 17u: {
      t = tx(0, i.w.xz / 4., gx / 4., gy / 4.);
      let q = i.w.xz;
      var wear = .8;
      if (!REFL) { wear = paintLeft(q, gx, gy, t.a.x, min(i.uv.y, .5 - i.uv.y), dist); } // see road.wgsl
      if (i.e.x > .1) { wear = max(wear, .7); } // markings of the airfield are less worn than those of streets
      s.a = mix(t.a * .085, i.c * mix(.66, .8, wear) * mix(.9, 1.05, t.a.x), wear) * mix(1., .72, wet);
      s.r = mix(.7, .2, wet);
      ground = true;
    }
    case 10u: { s = bark(s, i.uv, N, T, max(length(dpx), length(dpy)), wet); }
    case 19u: { s = foliage(s, i, N, T, spray, wet); }
    case 20u: { s = hedge(s, i.uv, ux, uy, N, T, B, wet); } // these three in scene/leaves.wgsl
    case 21u: { t = tx(9, i.uv * vec2f(.6, 4.), ux * .6, uy * 4.); s.a *= mix(vec3f(1.), t.a, .4); s.r = .5; }
    case 12u: { s.em = i.c * F.par.y * 9. + i.c * .1; }
    case 14u: { s.a = i.c * .6; s.r = .75; }
    case 13u: { if (CAR) { s = carBody(s, i, v, dpx, dpy); } }
    case 15u: { if (CAR) { glass = true; s = carGlass(s, i, v, dpx, dpy); } }
    case 37u: {
      let p = u32(i.uv.x + .5);
      let on = (u32(F.lights[p / 4u][p % 4u] + .5) >> u32(i.uv.y + .5)) & 1u;
      s.a = i.c * .05;
      s.r = .3;
      s.em = i.c * 3.2 * f32(on);
    } // traffic lights
    case 34u: { glass = true; s.a = vec3f(.008); s.r = .05; s.em = F.horizon.rgb * mix(.012, .04, sat(N.y)); } // tinted windows of other cars
    case 35u: {
      s.r = .08;
      s.coat = 1.;
      let k = u32(i.e.y * 10. + .5);
      if (k == 8u) {
        /* window of a tram */ glass = true;
        s.a = vec3f(.008);
        s.coat = 0.;
        let ax = normalize(i.xn);
        let d = -v;
        s.em = aboard(i.l, vec3f(dot(d.xz, ax), d.y, dot(d.xz, vec2f(-ax.y, ax.x))), i.seed) * .62;
        break;
      }
      let on = u32(i.seed + .5);
      let night = select(select(F.par.y, 1., (on & 32u) > 0u), 0., (on & 16u) > 0u);
      // lamps of other cars, by kind (tools/traffic/kit.mjs); seed holds which are lit
      var g = 0.;
      if (k == 1u) { g = .12 + night * 24.; } else if (k == 2u) { g = 2.2 + night * 5.; } else if (k == 3u) { g = .25 + night * 5. + f32(on & 1u) * 8.;
        } else if (k == 4u) {
        g = f32(on & 1u) * 16.;
      } else if (k == 5u) { g = 4.5 * f32(select(on >> 2u, on >> 1u, i.l.x > 0.) & 1u); } else if (k == 6u) { g = 5. * f32((on >> 3u) & 1u);
        } else if (k == 7u) {
        g = .35 + night * 2.2;
      }
      if (k > 8u) { /* police: 9 blue, 10 red; the lamps in the grille take turns with the blue one on the roof. Diodes are stored brighter than the lens */
        let flash = f32((on >> 6u) & 1u) * beacon(F.cam.w, select(0., .5, k == 10u || i.l.y < 1.));
        let diode = sst(.3, .4, max(i.c.r, i.c.b));
        s.em = mix(select(BEACON_BLUE, BEACON_RED, k == 10u), vec3f(1.), .3 * diode) * flash * mix(7., 34., diode);
        break;
      }
      s.em = i.c * g;
    }
    case 27u: { s.em = i.c * 3.2; }
    case 38u: { // far away. A crown there is a plain body: here it gets clumps of leaves, and light between them, to match the trees close by
      if (N.y < .97 && i.c.g > i.c.r * 1.25 && i.c.g > i.c.b * 1.6) {
        let k = vnoise(i.w.xz * .9 + i.w.y * vec2f(.7, -.8)) * .6 + vnoise(i.w.xz * 2.1 - i.w.y * vec2f(1.7, 1.3)) * .4;
        s.a = i.c * mix(vec3f(1.1, 1.05, 1.2), vec3f(2.9, 2.6, 2.), sst(.25, .75, k));
        s.n = normalize(N + vec3f(k - .5, .45, .5 - k));
        s.r = .95;
      }
    }
    case 36u: { if (dot(N, v) < 0. && !REFL) { s.n = -N; } s = person(s, i, N, T, B, wet, max(length(dpx), length(dpy))); } // see people.wgsl
    case 41u: { s = plumage(s, i, N, v, wet, max(length(dpx), length(dpy))); } // see birds.wgsl
    default: {}
  }
  if (hy < 1.9 && hy > -.6 && abs(N.y) < .7 && (mat < 3u || mat == 9u || mat == 30u)) { s.a *= footing(i.uv, hy); }
  if (hy < .45 && (mat == 6u || mat == 10u || mat == 21u || mat == 14u)) { // posts, bins, benches and trunks stand in dust and in their own shade
    let foot = sst(-.03, .4, hy);
    s.a *= mix(.5, 1., foot);
    s.ao *= mix(.45, 1., foot);
  }
  if (!REFL && dist < NEAR && (mat < 3u || mat == 9u || mat == 30u || mat == 33u) && abs(N.y) < .7) {
    let own = mat == 33u;
    let u = select(ux, cgx, own);
    let w = select(uy, cgy, own);
    let near = wallShows(dist, u, w, dpx, dpy);
    if (near > 0.) {
      let k = wallNear(mat, select(i.uv, cg, own), u, w, hy, near, s.a, s.r, s.n, T, B);
      s.a = k.a;
      s.r = k.r;
      s.n = k.n;
      s.ao *= k.ao;
    }
  } // see wall.wgsl
  if (!REFL && (mat == 11u || mat == 17u || mat == 18u || mat == 23u)) {
    let g = i.w.xz;
    let d = abs(g - F.focus.xz);
    if (max(d.x, d.y) < 47.) {
      let b = textureSampleLevel(tBlood, sR, g / BLOOD, 0.).r;
      if (b > .02) { // blood on the ground: a coarse picture, given fine edges here
        let n = vnoise(g * 21.) * .5 + vnoise(g * 57.) * .3 + vnoise(g * 140.) * .2;
        let k = sst(.27, .36, b + (n - .5) * .5);
        let deep = sst(.45, .85, b + (n - .5) * .2);
        s.a = mix(s.a, mix(vec3f(.075, .0035, .003) * (.6 + .8 * n), vec3f(.032, .0012, .0012), deep), k * mix(.8, .97, deep));
        s.r = mix(s.r, mix(.45, .09, deep), k);
        s.n = normalize(mix(s.n, N, k * deep));
        s.m *= 1. - k;
      }
    }
  }
  if (CAR && i.mine == 1u && (mat == 13u || mat == 15u)) {
    let n = vnoise(i.l.xz * 24. + i.l.y * 31.) * .55 + vnoise(i.l.xz * 71. - i.l.y * 63.) * .45;
    var k = 0.;
    for (var j = 0; j < 16; j++) {
      let q = stains[j];
      if (q.w == 0.) { break; }
      k = max(k, sst(1., .8, length((i.l - q.xyz) * vec3f(1., 1., .62)) / q.w + (n - .5) * 1.7));
    }
    if (k > .0) {
      s.a = mix(s.a, vec3f(.07, .003, .003), k);
      s.r = mix(s.r, .25, k);
      s.m *= 1. - k;
      s.em *= 1. - k * .8;
      if (mat == 15u && k > .5) { glass = false; s.em = vec3f(0.); }
    }
  }
  let nv = select(sat(dot(s.n, v)), .8, mat == 19u) /* the light of a crown is that of a ball, but no single leaf lies along the view */;
  let f0 = mix(vec3f(.04), s.a, s.m);
  let da = s.a * (1. - s.m);
  let R0 = reflect(-v, s.n);
  let R = normalize(vec3f(R0.x, max(R0.y, -.2), R0.z));
  let den = dense(i.w, hy);
  let uv = i.pos.xy * F.res.zw;
  var ao = s.ao; if (!REFL && mat != 19u) { ao *= textureSampleLevel(tAO, sC, uv, 0.).r; }
  let up = s.n.y * .5 + .5;
  let vis = mix(1., .38, den);
  let top = textureSampleLevel(tSky, sR, vec2f(.5, .06), 7.).rgb;
  var amb = mix(skySoft(vec3f(s.n.x, .25, s.n.z), 7.) * .55, top, up) * vis * mix(.5, 1., up) * F.drift.w;
  amb += F.par.y * vec3f(1., .7, .46) * .11 * exp(-hy * .12) * (1.2 - .5 * up) * (1.3 + .1 * den); // light bounced from lamps
  var gi = vec3f(0.);
  if (REFL) { gi = F.sunCol.rgb * F.sun.w * F.sunCol.a * .035 * vis; } else {
    gi = textureSampleLevel(tBounce, sC, uv, 0.).rgb;
    if (F.sun.w == 0.) { // no sun: how much of the sky is seen from here
      amb *= mix(1., select(mix(.22, 1., gi.r) * select(1., .72, mat == 10u), .85, mat ==
        19u) /* branches are seen from their shaded side; leaves are too fine for a value of their own */, F.own.y * select(sst(200., 150., dist), 1., mat ==
        19u));
      gi = vec3f(0.);
    }
  }
  let sunny = sat(F.sun.w * 4.) * F.sunCol.a * sst(.8, .2, F.par.x);
  // in the sun the blue of the sky counts two thirds, in the evening half, as eyes get used to it, and shade is lighter;
  // bounced sunlight fills it with the colour of what is around
  let blue = mix(1., .65, sunny) * mix(1., .5, sat((F.drift.w - 1.1) * 1.6) * (1. - F.par.y));
  amb = mix(vec3f(dot(amb, vec3f(.25, .6, .15))) * vec3f(1.02, 1., .97), amb, blue) * mix(1., 1.65, sunny);
  amb += gi * 1.15;
  // late in the day the side of the sky where the sun is gives most of the light: without that, columns and cornices in the shade have no form
  let late = sat((F.drift.w - 1.15) * 1.6) * (1. - F.par.y * .5);
  let bright = dot(s.n, normalize(vec3f(F.sun.x, .35, F.sun.z))) * .5 + .5;
  amb *= mix(1., .62 + .62 * bright, late * step(abs(N.y), .7));
  let aoc = max(vec3f(ao), ao * ((ao * (s.a * 2.04 - .33) - s.a * 4.79 + .64) * ao + s.a * 2.76 + .69));
  var c = da * amb * aoc; // sky light and bounced sunlight; light also bounces inside corners
  let nl = sat(dot(s.n, F.sun.xyz));
  var sh = 0.;
  if (F.sun.w > 0. && (nl > 0. || (flesh + fluff + comb.w > 0. && nl == 0. && dot(s.n, F.sun.xyz) > -.36) || mat == 19u ||
    (s.coat > 0. && dot(N, F.sun.xyz) > 0.))) {
    let lift = select(vec3f(0.), vec3f(0., .05, 0.) + F.sun.xyz * .05, mat == 40u); // the lawn would shade the feet of its own blades
    sh = shadow(select(i.w + lift, i.w + F.sun.xyz * .3, mat == 19u) /* a leaf is not in the shade of the one beside it */, N, i.pos.xy); }
  if (mat == 19u) { sh *= mix(.45, 1., i.e.y); }
  let sunL = F.sunCol.rgb * F.sun.w * sh;
  c += sunL * da * nl / PI * 3.14;
  if (nl > 0. && sh * F.sun.w > 0.) {
    if (s.m > .0 || !glass) { c += sunL * ggx(s.n, v, F.sun.xyz, max(s.r, .12), f0); } else { c += sunL * ggx(s.n, v, F.sun.xyz, .1, vec3f(.05)) * .4; }
  }
  if (mat == 19u) { c += leafGlow(s, v, F.sunCol.rgb * F.sun.w, sh); }
  if (mat == 36u) { c += fleshLight(s, F.sun.xyz, v, sunL, 1.); } // see people.wgsl
  c = lampLight(c, i, s, mat, v, da, f0, hy, ao, glass, ground);
  // reflections: planar for the ground, sky plus an assumed skyline elsewhere
  let fr = f0 + (max(vec3f(1. - s.r), f0) - f0) * pow(1. - nv, 5.);
  let town = mix(F.horizon.rgb * .16, F.horizon.rgb * .1 + vec3f(.05, .032, .018) * F.par.y, .5);
  let hz = mix(.06, .5, sat(den * 1.6)) * exp(-max(hy - 6., 0.) * .04);
  let sk = mix(town, sky(R, s.r * 7.5), sst(hz * .45, hz + .06, R.y + s.r * .15));
  var env = sk;
  if (glass && !ground && mat != 15u && mat != 34u) {
    var dn = sat(den * 1.6);
    if (mat == 31u && i.e.x > 0.) { dn = min(dn, sat(dense(i.w + N * 70., 0.) * 1.6)); } // coated glass over an open field, as at the airport: no street opposite
    let gap = mix(60., 17., dn);
    let t = gap / max(dot(R, N), .02);
    let hit = i.w + R * t;
    let hh = hy + R.y * t;
    let house = h22(vec2f(floor((hit.x * T.x + hit.z * T.z) / 21.), 3.)); // each house opposite has its own colour and height
    let top = 16.5 + 6. * house.x;
    var paint = mix(vec3f(.52, .46, .37), vec3f(.47, .45, .42), sst(.35, .4, house.y));
    paint = mix(paint, vec3f(.5, .4, .22), sst(.68, .72, house.y));
    paint = mix(paint, vec3f(.33, .2, .15), sst(.86, .9, house.y));
    let f = fract(vec2f((hit.x * T.x + hit.z * T.z) / 2.7, hh / 3.9));
    let pane = sst(.24, .36, f.x) * sst(.76, .64, f.x) * sst(.2, .3, f.y) * sst(.85, .75, f.y);
    let sn = sat(dot(-N, F.sun.xyz));
    let wall = paint * (F.sunCol.rgb * F.sun.w * F.sunCol.a * sn * sst(2., 9., hh) * .8 + sky(vec3f(-N.x, .5, -N.z), 7.) * .42 + gi * .5) *
      mix(1., .5, pane * sat(2. - t * .02));
    let gl = mix(wall, vec3f(.2) * (F.horizon.rgb * .35 + F.sunCol.rgb * F.sunCol.a * F.sun.w * .3), sst(1., -1., hh));
    env = mix(sk, gl, sst(top + .6, top - .6, hh) * sst(.15, .5, dn));
  }
  if (ground && !REFL) {
    let lod = clamp(s.r * 9. - .3, 0., 5.);
    let ru = mirrored(i.w, N, v, uv) + vec2f(dot(s.n - N, normalize(cross(vec3f(0, 1, 0), v))), (s.n - N).x + (s.n - N).z) * vec2f(.12, .1) *
      sat(6. / dist + .15);
    var P: vec3f;
    if (wet > .02 && puddle < .98) { // uneven wet stone draws what it mirrors out into streaks: a stretch of the picture, up and down
      let tall = .3 * s.r * (1. - puddle);
      P = textureSampleGrad(tRefl, sR, vec2f(ru.x, clamp(ru.y, tall, 1. - tall)), vec2f(tall * .16, 0.), vec2f(0., tall * 1.2)).rgb;
      P = mix(vec3f(dot(P, vec3f(.3, .55, .15))), P, .4 + .3 * puddle);
    } else { P = textureSampleLevel(tRefl, sC, ru, lod).rgb; }
    env = mix(P, sk, sst(5., 10., abs(dot(F.mirror.xyz, i.w) + F.mirror.w)) * step(dist, 400.));
  }
  var spec = env * fr * mix(1., ao, .8);
  if (s.r > .5) { spec *= 1. - (s.r - .5) * 1.3; }
  if (ground && puddle > 0.) { spec *= 1. - .35 * puddle * sst(.25, .05, nv); } // seen flat, a puddle is as bright as the sky and would look like paint
  if (ground) { spec *= mix(.35, 1., max(puddle, step(15.5, f32(mat)) * (1. - wet * .76))); }
  c += spec;
  if (s.coat > 0.) {
    let paint = CAR && mat == 13u;
    let fc = (select(.04, .06, paint) + .94 * pow(1. - sat(dot(N, v)), 5.)) * s.coat;
    let rc = reflect(-v, N);
    let k2 = sst(hz * .5, hz + .05, rc.y);
    var e2 = mix(town * 1.6, sky(normalize(vec3f(rc.x, max(rc.y, .01), rc.z)), .8), k2);
    if (rc.y < 0.) { e2 = mix(town, F.horizon.rgb * .1, .5); }
    if (paint) {
      let road = .13 * (F.sunCol.rgb * F.sun.w * max(F.sun.y, 0.) * mix(.35, 1., sh) + skySoft(vec3f(0., 1., 0.), 7.));
      e2 = mix(e2, vec3f(dot(road, vec3f(.3, .5, .2))) * (1.15 + .9 * rc.y) + F.par.y * vec3f(.02, .013, .007), sst(.02, -.1, rc.y));
      /* sunlit road mirrored in the lower panels */ e2 = mix(vec3f(dot(e2, vec3f(.25, .6, .15))), e2, .35);
    }
    c = c * (1. - fc) + e2 * fc * 1.1 * ao + sunL * ggx(N, v, F.sun.xyz, .12, vec3f(.04));
  }
  if (glass) {
    let fg = .05 + .95 * pow(1. - sat(dot(N, v)), 5.);
    let clean = select(1., s.ao, mat == 31u);
    c = s.em * (1. - fg) + env * clean * (fg + select(mix(.1, .17, step(1.01, F.splits.z)), 0., mat == 15u || mat == 34u || mat == 35u) +
      select(0., i.e.x * .5, mat == 31u) /* e.x: coated office glass mirrors more */) + sunL * ggx(s.n, v, F.sun.xyz, .08, vec3f(.05));
  } else { c += s.em; }
  c = fog(c, i.w, -v, dist);
  var o: FO;
  o.c = vec4f(max(c, vec3f(0.)), select(select(1., 0., mat == 19u), 1. / dist, REFL)); // the mirror image says how far off things are, for the water
  o.v = (i.cur.xy / i.cur.z - i.prev.xy / i.prev.z) * vec2f(.5, -.5);
  return o;
}
