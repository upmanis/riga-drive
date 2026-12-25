// Walls seen from close by: the grain of plaster, brick and stone, small chips and hairline cracks. Added to the code of scene.wgsl; the grain is drawn once at the start, see wallMap in texgen.wgsl.
const NEAR = 24.; // metres from the camera to which it is drawn
/// how much of it shows: none far away, nor where the pattern is stretched, as inside arches
fn wallShows(dist: f32, ux: vec2f, uy: vec2f, px: vec3f, py: vec3f) -> f32 { return sst(NEAR, NEAR * .5, dist) * sst(.25, .7, abs(ux.x * uy.y - ux.y * uy.x) / (length(cross(px, py)) + 1e-9)); }
/// uv: metres along the wall, y: metres above the pavement. Sharpness follows from the usual gradients, so farther away the grain melts into the coarser pattern by itself
fn wallNear(mat: u32, uv: vec2f, ux: vec2f, uy: vec2f, y: f32, near: f32, a0: vec3f, r0: f32, n0: vec3f, T: vec3f, B: vec3f) -> Sf {
  var s = Sf(a0, r0, 0., n0, vec3f(0.), 1., 0.); let k = near; let fine = F.res.x / F.out.x; let g = textureSampleGrad(tA, sR, uv / 1.5, 11, ux / 1.5 * fine, uy / 1.5 * fine); let b = textureSampleGrad(tB, sR, uv / 1.5, 11, ux / 1.5 * fine, uy / 1.5 * fine).xy * 2. - 1.;
  let soft = mat == 0u || mat == 30u || mat == 33u; let px = sqrt(length(ux) * length(uy)) + .0004; let foot = sst(1.7, .15, y); // splashes, frost and bumps wear the lowest metre and a half most
  s.a *= mix(1., g.r * 2., k * select(select(.75, 1.1, mat == 9u), .6, soft)); var bump = b * k * select(select(.4, .12, mat == 9u), .24, soft);
  if (mat != 9u) { let worn = vnoise(uv * .43 + 5.) * .6 + vnoise(uv * 1.7 + 31.) * .4;
    let edge = 1.12 - .3 * foot * sst(.4, .75, worn) - .1 * sst(.6, .8, worn); let peak = g.b + (vnoise(uv * 4.3 + 3.) - .5) * .34 + (vnoise(uv * 23.) - .5) * .1; // the second noise hides that the picture repeats
    let w = px * 1.6 + .03; let chip = sst(edge - w * .5, edge + w * .5, peak) * k; // chips: the pale or dark ground under the surface
    if (soft) { s.a = mix(s.a, s.a * .62 + vec3f(.075, .07, .062) * g.r * 2., chip * .75); } else { s.a = mix(s.a, s.a * select(1.22, .72, mat == 1u && worn > .5), chip * .8); } s.r = mix(s.r, .93, chip); s.ao *= 1. - .14 * chip;
    let old = sst(.5, .72, vnoise(uv * .19 + 77.) + foot * .1) * select(.45, 1., soft); if (old > 0. && mat != 1u) { let d = textureSampleGrad(tB, sR, uv / 5., 10, ux / 10., uy / 10.).r * .25 * 5. / 16.; let h = line(d, .0014 + .0022 * old, px) * old * k; s.a *= 1. - .62 * h; s.ao *= 1. - .3 * h; } } // hairlines
  s.n = normalize(n0 + T * bump.x + B * bump.y); return s; }
