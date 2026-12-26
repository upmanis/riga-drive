// Pavers, setts, kerb stones and paths, worked out stone by stone along the street instead of being a picture that repeats. u: which way the paving is laid, from tools/streets/laid.mjs.
// What is thinner than a pixel fades into its average, so that nothing flickers in motion.
struct Laid { a: vec3f, r: f32, n: vec2f /* slope in x and z of the map */ };
/// how far detail of a size shows, for a pixel p wide
fn seen(size: f32, p: f32) -> f32 { return sat(1.7 - p / size * 2.2); }
/// slope of an edge that is rounded off: d metres from the edge, w wide
fn rounded(d: f32, w: f32) -> f32 { let t = sat(1. - d / w); return t * t; }

/// concrete pavers, 20 x 10 cm in courses along the street; some streets have the ones with a wavy edge
fn pavers(g: vec2f, u: vec2f, gx: vec2f, gy: vec2f, dirt: f32) -> Laid {
  let v = vec2f(-u.y, u.x);
  let o = g - F.world.xy;
  var p = vec2f(dot(o, u), dot(o, v));
  let px = vec2f(along(u, gx, gy), along(v, gx, gy));
  let wide = max(px.x, px.y);
  let big = vnoise(o * .13 + 3.) * .6 + vnoise(o * .7) * .4;
  let plain = vec3f(.18, .156, .136) * mix(.84, 1.12, big) * (1. - dirt * .3);
  if ((px.x > .2 && px.y > .1) || wide > .6) { return Laid(plain, .78, vec2f(0.)); }
  let near = seen(.05, wide);
  let wavy = step(.62, h21(floor(u * 256. + .5) + floor(o / 512.)));
  if (wavy > 0.) { p.y += (abs(fract(p.x / .1) - .5) - .25) * .05 * seen(.03, wide); }
  let row = floor(p.y / .1);
  let cell = vec2f(floor(p.x / .2 + .5 * (row % 2.)), row);
  let f = vec2f(fract(p.x / .2 + .5 * (row % 2.)), fract(p.y / .1));
  let d = min(f, 1. - f) * vec2f(.2, .1);
  let k = h22(cell);
  let tone = seen(.2, px.x) * seen(.1, px.y);
  let stone = mix(1., mix(.82, 1.14, k.x), tone);
  let warm = mix(vec3f(1.), mix(vec3f(.98, 1., 1.03), vec3f(1.05, .985, .95), k.y), tone);
  let grain = tx(9, g / 1.1, gx / 1.1, gy / 1.1);
  var a = vec3f(.192, .167, .146) * grain.a * stone * warm * mix(.84, 1.12, big);
  // joints, filled with sand here and with dirt or moss there
  // the joints along the street are seen much farther along it than those across, so each way fades by itself
  let j = max(mix(.04, line(d.x, .008, px.x), seen(.26, px.x)), mix(.08, line(d.y, .008, px.y), seen(.13, px.y)));
  let sand = vnoise(o * 1.3 + 40.);
  let fill = mix(mix(vec3f(.05, .044, .036), vec3f(.052, .062, .026), sst(.55, .8, vnoise(o * .37 + 8.) + dirt * .3)), vec3f(.115, .1, .082), sst(.45, .75, sand));
  a = mix(a, fill, j * .85);
  let gum = h22(floor(o / .55) + 17.);
  let spot = distance(fract(o / .55), .15 + .7 * gum) * .55;
  a *= 1. - .42 * sat((.012 + .012 * gum.y - spot) / (wide + .004) + .5) * step(.45, h21(floor(o / .55))) * seen(.03, wide);
  a *= 1. - dirt * .3;
  let e = vec2f(select(1., -1., f.x < .5) * rounded(d.x, .012), select(1., -1., f.y < .5) * rounded(d.y, .012));
  let tilt = (k - .5) * .05;
  let s = (e * .5 * seen(.02, wide) + tilt * tone);
  return Laid(a, mix(.82, .74, stone - .5), u * s.x + v * s.y + grain.n.xy * .45 * near);
}

/// granite setts in rows across the street, every stone of its own length and colour
fn setts(g: vec2f, u: vec2f, gx: vec2f, gy: vec2f, dirt: f32) -> Laid {
  let v = vec2f(-u.y, u.x);
  let o = g - F.world.xy;
  let px = vec2f(along(u, gx, gy), along(v, gx, gy));
  let wide = max(px.x, px.y);
  let big = vnoise(o * .11 + 40.) * .6 + vnoise(o * .53 + 3.) * .4;
  if (wide > .15) { return Laid(vec3f(.119, .112, .104) * mix(.82, 1.14, big) * (1. - dirt * .3), .7, vec2f(0.)); }
  let near = seen(.05, wide);
  var p = vec2f(dot(o, u), dot(o, v));
  // rows are never quite straight, and no stone is quite square
  p += vec2f(vnoise(p.yx * vec2f(1.1, .7) + 5.) - .5, 0.) * .09;
  let rough = (vec2f(vnoise(p * 9.), vnoise(p * 9. + 31.)) - .5) * .03 * near;
  let y = (p.x + rough.x) / .145;
  let row = floor(y);
  let k0 = h21(vec2f(row, 7.));
  let x0 = (p.y + rough.y) / .195 + k0 * 9.;
  let x = x0 + (vnoise(vec2f(x0 * .9, row * 3.7)) - .5) * .9;
  let cell = vec2f(floor(x), row);
  let f = vec2f(fract(y), fract(x));
  let d = min(f, 1. - f) * vec2f(.145, .185);
  let k = h22(cell + 3.);
  let tone = seen(.12, wide);
  let grain = tx(9, g / .9 + k * tone, gx / .9, gy / .9);
  // grey, reddish, greenish and nearly black granite
  var c = vec3f(.133, .126, .118);
  c = mix(c, vec3f(.146, .117, .103), sst(.45, .75, k.x) * tone);
  c = mix(c, vec3f(.119, .121, .108), sst(.8, .84, k.x) * tone);
  c = mix(c, vec3f(.083, .08, .08), sst(.9, .93, k.x) * tone);
  var a = c * grain.a * mix(1., mix(.8, 1.22, k.y), tone) * mix(.82, 1.14, big) * mix(1., mix(.66, 1.05, sst(.0, .036, min(d.x, d.y))), near);
  let corner = length(max(vec2f(.034) - d, vec2f(0.)));
  let j = mix(.2, 1. - sat((min(d.x, d.y) - .009 - corner * corner * 7.) / max(wide, .008) + .5), seen(.17, wide)); // far away only their share is left
  let moss = sst(.5, .78, vnoise(o * .31 + 60.) + dirt * .35);
  let fill = mix(vec3f(.05, .043, .034), vec3f(.04, .049, .019), moss) * mix(.7, 1.2, vnoise(o * 37.));
  a = mix(a, fill, j * mix(.75, .95, near));
  a *= 1. - dirt * .3;
  let e = vec2f(select(1., -1., f.x < .5) * rounded(d.x, .062), select(1., -1., f.y < .5) * rounded(d.y, .062));
  let s = (e * .95 * (1. - j) * seen(.05, wide) + (k - .5) * .13 * tone * (1. - j));
  return Laid(a, mix(mix(.56, .68, k.y), .95, j), u * s.x + v * s.y + grain.n.xy * .8 * near);
}

/// stones of the kerb, a metre long: grey or reddish granite. at: metres along the kerb, p: size of a pixel that way
fn kerbStone(at: f32, p: f32) -> vec3f {
  let k = h21(vec2f(floor(at), 5.));
  let c = mix(vec3f(.215, .205, .195), vec3f(.225, .18, .16), step(.66, k)) * mix(.86, 1.1, fract(k * 7.3));
  let d = min(fract(at), 1. - fract(at));
  return mix(vec3f(.21, .195, .18), c, seen(.6, p)) * (1. - .72 * line(d, .012, p));
}
/// the direction of the kerb at g, one of the two of the paving
fn kerbWay(g: vec2f, u: vec2f) -> vec2f {
  let G = vec2f(kerbAt(g + vec2f(.4, 0.)) - kerbAt(g - vec2f(.4, 0.)), kerbAt(g + vec2f(0., .4)) - kerbAt(g - vec2f(0., .4)));
  return select(vec2f(-u.y, u.x), u, abs(dot(G, u)) < .7071 * length(G));
}
