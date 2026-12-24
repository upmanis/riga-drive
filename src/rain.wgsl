// Falling drops and their splashes, drawn over the finished picture so that the temporal filter does not wipe them out. Built together with post.wgsl, whose textures and tone curve it uses.
struct RO { @builtin(position) p: vec4f, @location(0) uv: vec2f, @location(1) @interpolate(flat) c: vec3f, @location(2) @interpolate(flat) a: vec2f, @location(3) @interpolate(flat) s: vec2f };
const NONE = RO(vec4f(2., 2., 0., 1.), vec2f(0.), vec3f(0.), vec2f(0.), vec2f(0.));
fn corner(i: u32) -> vec2f { return vec2f(f32(i & 1u) * 2. - 1., f32(i >> 1u) * 2. - 1.); }
/** how large one metre looks at a distance of one metre, in half picture heights */
fn zoom() -> f32 { return length(vec3f(F.vpNJ[0].y, F.vpNJ[1].y, F.vpNJ[2].y)); }
fn wposAt(uv: vec2f, z: f32) -> vec3f { let q = F.ivp * vec4f(uv * vec2f(2., -2.) + vec2f(-1., 1.), z, 1.); return q.xyz / q.w; }
fn ahead() -> vec3f { let q = F.ivp * vec4f(0., 0., .5, 1.); return normalize(q.xyz / q.w - F.cam.xyz); }
/** water shows a small, upside-down copy of what is around it: take the blurred picture there, brighter, with some of the street lamps' light, in finished colours */
fn water(uv: vec2f) -> vec3f { var g = 0.; for (var k = 0u; k < 4u; k++) { g += log2(max(dot(textureSampleLevel(t2, s, corner(k) * .25 + .5, 0.).rgb, vec3f(.2126, .7152, .0722)), .02)); } let ev = clamp(pow(.85 / exp2(g / 4.), .5), .85, 2.); let l = textureSampleLevel(t2, s, clamp(vec2f(uv.x, uv.y - .12), vec2f(.02), vec2f(.98)), 0.).rgb; let grey = vec3f(dot(l, vec3f(.25, .6, .15))); return agx((mix(l, grey, .4) * 2.1 + F.par.y * vec3f(.075, .055, .035)) * F.par.w * ev); }
/** Drops hang in a box that is repeated without end, so they stay where they are in the city while the camera moves through them. */
@vertex fn vsDrop(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> RO {
  let far = n % 5u > 1u; let box = select(vec3f(14., 9., 14.), vec3f(40., 20., 40.), far); let id = f32(n); let h = vec3f(h22(vec2f(id * .731, id * .137 + 5.)), h21(vec2f(id * .377 + 9., id * .219))); let fall = vec3f(F.rain.y, -7.5 * (.85 + .3 * h21(vec2f(id * .53, 3.))), F.rain.z);
  let mid = F.cam.xyz + ahead() * vec3f(1., .3, 1.) * box * .33; let rel = fract(h + fract(fall * F.cam.w / box) - mid / box) - .5; let at = mid + rel * box; let d = distance(at, F.cam.xyz); if (d < .7) { return NONE; }
  let trail = (fall - F.drift.xyz) * F.rain.w; let a = F.vpNJ * vec4f(at, 1.); let b = F.vpNJ * vec4f(at - trail, 1.); if (min(a.w, b.w) < .3) { return NONE; }
  let q = corner(i); let e = select(a, b, q.y > 0.); let pa = a.xy / a.w * F.out.xy * .5; let pb = b.xy / b.w * F.out.xy * .5; let along = pb - pa; let len = max(length(along), .01); let side = vec2f(-along.y, along.x) / len;
  let real = select(.0045, .015, far) * zoom() / d * F.out.y * .5; let wide = max(real, 1.3); // never thinner than a pixel: fainter instead
  let c = e / e.w; let edge = sst(.5, .38, max(abs(rel.x), abs(rel.z))) * sst(.7, 1.6, d); let k = edge * min(1., real / wide * 1.6) * select(.62, .42, far); var o: RO; o.p = vec4f(c.xy + side * q.x * wide / F.out.xy, 0., 1.); o.uv = q; o.c = water(a.xy / a.w * vec2f(.5, -.5) + .5); o.a = vec2f(k, max(a.z / a.w, b.z / b.w)); return o; }
@fragment fn fsDrop(i: RO) -> @location(0) vec4f { if (textureLoad(td, vec2i(i.p.xy / F.out.xy * F.res.xy), 0) > i.a.y) { discard; } let a = i.a.x * (1. - i.uv.x * i.uv.x * .7) * sst(1., .5, abs(i.uv.y)); return vec4f(i.c * a, a); }
/** A splash looks for the surface that is seen above or below its place: road, car roof or umbrella. */
@vertex fn vsSplash(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> RO {
  let id = f32(n); let time = F.cam.w / .26 + h21(vec2f(id * .61, 7.)); let life = fract(time); let turn = floor(time) % 4096.; let h = h22(vec2f(id * .417 + turn * .0713, id * .093 + turn * .391)); let box = 24.; let mid = F.cam.xz + ahead().xz * box * .42; let xz = mid + (fract(h - mid / box) - .5) * box;
  var y = F.focus.y; var hit = vec3f(0.); for (var k = 0; k < 3; k++) { let c = F.vpNJ * vec4f(xz.x, y, xz.y, 1.); if (c.w < .5 || max(abs(c.x), abs(c.y)) > c.w) { return NONE; } let uv = c.xy / c.w * vec2f(.5, -.5) + .5; let z = textureLoad(td, vec2i(uv * F.res.xy), 0); if (z <= 0.) { return NONE; } hit = wposAt(uv, z); y = hit.y; }
  let d = distance(hit, F.cam.xyz); if (distance(hit.xz, xz) > .02 + d * .012) { return NONE; }
  let size = .05 + .05 * h21(vec2f(id, turn * .17)); let q = vec2f(corner(i).x, f32(i >> 1u) * 1.5 - .5); let c = F.vpNJ * vec4f(hit, 1.); let px = size / c.w * zoom(); let e = c.xy / c.w + vec2f(q.x * px * F.res.y * F.res.z, q.y * px); var o: RO; o.p = vec4f(e, 0., 1.); o.uv = q; o.c = water(c.xy / c.w * vec2f(.5, -.5) + .5); o.a = vec2f(sst(13., 6., d) * .8, life); o.s = vec2f(max((F.cam.y - hit.y) / d, .12), id + turn * .31); return o; }
/** a ring that spreads flat on the surface, and drops thrown up from its middle */
@fragment fn fsSplash(i: RO) -> @location(0) vec4f { let t = i.a.y; let r = length(vec2f(i.uv.x, i.uv.y / i.s.x)); let w = max(fwidth(r), .12); var k = sst(w, 0., abs(r - .25 - .65 * t)) * (1. - t) * .5; for (var j = 0.; j < 4.; j += 1.) { let h = h22(vec2f(i.s.y, j * 3.7)); let at = vec2f((h.x * 2. - 1.) * .8 * t, (1.4 + 2.4 * h.y) * t * (1. - t * 1.1)); k = max(k, sst(.15, .03, length(i.uv - at)) * (1. - t)); } let a = k * i.a.x; if (a < .01) { discard; } return vec4f(i.c * a, a); }
