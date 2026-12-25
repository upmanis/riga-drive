// The glow of the blue and red lamps on a police car, drawn over the finished picture so that it can be seen from far away, by day too.
// Built together with post.wgsl, whose bindings it uses. The lamps themselves are in scene.wgsl (case 35u), their light on the surroundings in
// scene/light.wgsl.
struct BO {
  @builtin(position) p: vec4f,
  @location(0) q: vec2f, // from the lamp, 1 at the edge
  @location(1) @interpolate(flat) c: vec3f,
};
const LOOKS = 12;
/** How much of a lamp is seen past houses and cars. `near`: depth just in front of it; nearer things have a larger depth. */
fn lampSeen(at: vec2f, size: vec2f, near: f32) -> f32 {
  var open = 0.;
  for (var i = 0; i < LOOKS; i++) {
    let a = f32(i) * 2.39996;
    let q = at + vec2f(cos(a), sin(a)) * size * sqrt((f32(i) + .5) / f32(LOOKS));
    if (any(q < vec2f(0.)) || any(q > vec2f(1.))) { continue; }
    open += select(0., 1., textureLoad(td, vec2i(min(q, vec2f(.9999)) * F.res.xy), 0) <= near);
  }
  return open / f32(LOOKS);
}
/** One square for each lamp, four to a car: blue and red on the roof, then two blue ones in the grille. */
@vertex fn vsBeacon(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> BO {
  let none = BO(vec4f(2., 2., 0., 1.), vec2f(0.), vec3f(0.));
  let car = F.beacons[n / 4u];
  let k = n % 4u;
  let grille = k > 1u;
  let side = select(1., -1., (k & 1u) == 1u);
  let on = beacon(F.cam.w, select(0., .5, grille || k == 1u));
  if (on < .01) { return none; }
  let fw = vec3f(sin(car.w), 0., cos(car.w));
  let left = vec3f(fw.z, 0., -fw.x);
  let lamp = car.xyz + select(left * side * .405 + vec3f(0., 1.547, 0.) + fw * .02, left * side * .305 + vec3f(0., .653, 0.) + fw * 2.33, grille);
  let to = F.cam.xyz - lamp;
  let dist = length(to);
  if (dist > 600.) { return none; }
  let facing = select(1., sst(.05, .4, dot(to / dist, fw)), grille);
  let clip = F.vpNJ * vec4f(lamp, 1.);
  let front = F.vpNJ * vec4f(lamp + to / dist * min(.4, dist * .5), 1.);
  if (clip.w <= .1 || front.w <= .05 || facing < .01) { return none; }
  let zoom = length(vec3f(F.vpNJ[0].y, F.vpNJ[1].y, F.vpNJ[2].y)); // one metre at a distance of one metre, in half picture heights
  let flat = vec2f(F.res.y * F.res.z, 1.);
  let at = clip.xy / clip.w;
  let seen = lampSeen(at * vec2f(.5, -.5) + .5, flat * zoom * .5 * select(.1, .05, grille) / clip.w, front.z / front.w);
  let k0 = on * seen * facing * mix(.8, 1., sat(F.par.y)) * exp(-dist * .0018);
  if (k0 < .004) { return none; }
  let size = max(mix(.85, 1.15, sat(F.par.y)), dist * mix(.14, .11, sat(F.par.y))) * select(1., .45, grille); // never smaller than this share of the view
  let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.;
  return BO(vec4f(at + q * flat * zoom * size / clip.w * vec2f(1.6, 1.), 0., 1.), q * vec2f(1.6, 1.), select(BEACON_BLUE, BEACON_RED, k == 1u) * k0);
}
@fragment fn fsBeacon(i: BO) -> @location(0) vec4f {
  let d2 = dot(i.q, i.q);
  let edge = sst(1.6, 1., abs(i.q.x)) * sst(1., .7, abs(i.q.y));
  let halo = (exp(-7. * d2) * .8 + exp(-2.6 * d2) * .25) * edge;
  let streak = exp(-abs(i.q.y) * 34.) * exp(-abs(i.q.x) * 2.6) * .5 * edge;
  let core = exp(-130. * d2);
  let k = max(i.c.r, i.c.b);
  let c = i.c * (halo + streak) + mix(i.c, vec3f(k), .8) * core + (h21(i.p.xy + F.cam.w * 60.) - .5) * .006 * k * edge;
  return vec4f(max(c, vec3f(0.)), 1.);
}
