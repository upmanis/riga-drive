// The ground of the strip to the airport, part of streetGround in street.wgsl: verges, fields and the floor of woods, gravel, and pavements of asphalt.
// What lies where comes from tools/cover.mjs, below zero in the fields of the ground: grass -1.2 is soil or gravel; setts above -2 are slabs, or on grass the floor of a wood.
/** firm: how much of it is asphalt or stone, which can crack and has manholes */
struct Strip { a: vec3f, r: f32, n: vec3f, firm: f32 };
/** the old city ends at z 2244 and begins at x -1496; everything beyond is the strip */
fn inStrip(g: vec2f) -> bool { return g.y > 2244. || g.x < -1496.; }
/** how dry the grass is, 0 to 1: patches of some metres in larger ones. Also for the blades, see grass.wgsl */
fn dryness(g: vec2f) -> f32 { return sat(vnoise(g * .019 + 70.) * .75 + vnoise(g * .13 + 90.) * .5 - .18); }
/** the colour of grass that is mown twice a year at most */
fn meadow(g: vec2f, nz: f32) -> vec3f { return mix(mix(vec3f(.066, .092, .028), vec3f(.1, .115, .04), nz), vec3f(.168, .15, .072), dryness(g) * .8); }
/** a, r, n: what streetGround has made of this spot so far, with slabs wherever there is neither road nor grass */
fn stripGround(f: vec4f, g: vec2f, gx: vec2f, gy: vec2f, px: f32, nz: f32, side: bool, kR: f32, kS: f32, a0: vec3f, r0: f32, n0: vec3f) -> Strip {
  var a = a0; var r = r0; var n = n0;
  let small = vnoise(g * 2.3 + 3.); let mid = vnoise(g * .31 + 5.);
  let asph = tx(0, g / 4., gx / 4., gy / 4.);
  let kG = band(f.g + (nz - .5) * .3, px + .08) * (1. - kR);
  let slabs = band(f.a + 2., px + .03) * (1. - kS);
  if (slabs > 0. && kR > 0.) { // a small street paved with slabs
    let t = tx(1, g / 2., gx / 2., gy / 2.);
    a = mix(a, t.a * vec3f(.235, .225, .215) * mix(.85, 1.05, nz), slabs * kR); r = mix(r, t.r, slabs * kR); n = mix(n, t.n, slabs * kR);
  }
  let plain = (1. - slabs) * (1. - kS) * (1. - kG) * (1. - kR);
  if (plain > 0.) { // pavements and paths of old asphalt, greyer than the street
    let b = asph.a * mix(vec3f(.105, .104, .102), vec3f(.15, .146, .138), sat(mid * .7 + small * .3));
    a = mix(a, b, plain); r = mix(r, .88, plain); n = mix(n, asph.n, plain);
  }
  if (kG > 0.) {
    let gr = tx(5, g / 2.5, gx / 2.5, gy / 2.5);
    var b = gr.a * meadow(g, nz) * mix(.8, 1.16, vnoise(g * 2.9));
    let litter = sst(-2.6, -1.2, f.a + (small - .5) * .8); // last year's leaves, with moss and grass between
    b = mix(b, gr.a * mix(vec3f(.092, .062, .034), vec3f(.05, .054, .024), sst(.45, .75, mid * .6 + small * .4)), litter * .65);
    a = mix(a, b, kG); r = mix(r, .96, kG); n = mix(n, gr.n, kG);
  }
  // gravel and soil, and the worn rim between grass and whatever is paved
  let loose = sst(mix(-1.95, -1.55, kR), mix(-1.4, -1.25, kR), f.g + ((small - .5) * .7 + (mid - .5) * .4) * mix(1., .4, kR)) * (1. - kG) * (1. - kS);
  if (loose > 0.) {
    let grit = asph.a * mix(.75, 1.3, vnoise(g * 9.));
    let b = grit * mix(vec3f(.15, .122, .083), vec3f(.215, .185, .14), sat(mid * .8 + (small - .5) * .5));
    a = mix(a, b, loose); r = mix(r, .95, loose); n = mix(n, vec3f(asph.n.xy * 1.3, asph.n.z), loose);
  }
  if (side) { a = mix(vec3f(.2, .16, .1) * asph.a, meadow(g, nz) * 1.7, sst(.2, .55, small)); r = .96; } // the edge of the turf beside a road: soil, with grass hanging over it
  return Strip(a, r, n, 1. - loose);
}
