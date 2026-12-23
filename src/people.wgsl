// people and blood; follows scene.wgsl in the same module
struct Bone { r0: vec4f, r1: vec4f, r2: vec4f };
struct Person { col: array<vec4f, 6>, wound: array<vec4f, 4> }; // wound: place on the body in its rest pose, and size
const FOLK = 256u; const BONES = 14u;
@group(1) @binding(2) var<storage, read> bones: array<Bone>; // this frame's, then the last frame's
@group(1) @binding(3) var<storage, read> folk: array<Person>;
@group(1) @binding(4) var<storage, read> drops: array<vec4f>; // place and size, then speed
fn bent(i: VI, first: u32) -> mat3x4f { let e = vec4u(i.e * 255. + .5); let k = first + i.at * BONES; let a = bones[k + e.x]; let b = bones[k + e.y]; let w = i.e.z; return mat3x4f(mix(a.r0, b.r0, w), mix(a.r1, b.r1, w), mix(a.r2, b.r2, w)); }
@vertex fn vsP(i: VI) -> VO {
  var o: VO; let p = vec4f(i.p, 1.); let m = bent(i, 0u); let w = p * m; o.pos = V.m * vec4f(w, 1.); o.w = w; o.n = normalize(vec4f(i.n.xyz, 0.) * m); let slot = u32(i.e.w * 255. + .5);
  o.c = folk[i.at].col[slot].rgb * i.c.r * 1.275; o.mat = 36u; o.e = vec2f(f32(slot), 0.); o.seed = f32(i.at) * .37; o.l = i.p; o.xn = vec2f(f32(i.at), 0.); o.scl = vec2f(1.);
  o.cur = (F.vpNJ * vec4f(w, 1.)).xyw; o.prev = (F.prevVP * vec4f(p * bent(i, FOLK * BONES), 1.)).xyw; return o; }
@vertex fn vsPDepth(i: VI) -> @builtin(position) @invariant vec4f { return V.m * vec4f(vec4f(i.p, 1.) * bent(i, 0u), 1.); }
// a flying drop: an eight-sided bead, drawn out along its way
fn bead(k: u32, d: u32) -> vec3f { let a = drops[d * 2u]; let v = drops[d * 2u + 1u].xyz; let f = k / 3u; let s = vec3f(select(-1., 1., (f & 1u) == 0u), select(-1., 1., (f & 2u) == 0u), select(-1., 1., (f & 4u) == 0u)); let c = k % 3u; let q = vec3f(f32(c == 0u), f32(c == 1u), f32(c == 2u)) * s;
  let L = length(v); let z = select(vec3f(0., 1., 0.), v / max(L, 1e-4), L > .1); let x = normalize(cross(z, select(vec3f(0., 1., 0.), vec3f(1., 0., 0.), abs(z.y) > .9))); let r = min(a.w, .0035 * distance(a.xyz, F.cam.xyz)); /* right before the lens a drop would look like a boulder */ return a.xyz + (x * q.x + cross(z, x) * q.y) * r + z * q.z * (r + min(L * .006, .06) * min(1., r / a.w)); }
@vertex fn vsDrop(@builtin(vertex_index) k: u32, @builtin(instance_index) d: u32) -> VO { var o: VO; let w = bead(k, d); let v = drops[d * 2u + 1u].xyz; o.pos = V.m * vec4f(w, 1.); o.w = w; o.n = normalize(w - drops[d * 2u].xyz + vec3f(0., 1e-5, 0.)); o.c = vec3f(.2, .008, .008); o.mat = 36u; o.l = w; o.xn = vec2f(-1.); o.scl = vec2f(1.); o.cur = (F.vpNJ * vec4f(w, 1.)).xyw; o.prev = (F.prevVP * vec4f(w - v / 60., 1.)).xyw; return o; }
@vertex fn vsDropDepth(@builtin(vertex_index) k: u32, @builtin(instance_index) d: u32) -> @builtin(position) @invariant vec4f { return V.m * vec4f(bead(k, d), 1.); }
@fragment fn fsP(i: VO, @builtin(front_facing) ff: bool) -> FO {
  if (i.xn.x < 0.) { gore = 1.; } else { let n = vnoise(vec2f(i.l.x * 31. + i.l.z * 23., i.l.y * 27.)) * .65 + vnoise(vec2f(i.l.x * 90. - i.l.z * 70., i.l.y * 60.)) * .35; for (var k = 0; k < 4; k++) { let w = folk[u32(i.xn.x + .5)].wound[k]; if (w.w > 0.) { gore = max(gore, sst(1., .78, distance(i.l * vec3f(1., .75, 1.), w.xyz * vec3f(1., .75, 1.)) / w.w + (n - .5) * 1.1)); } } }
  return shade(i, ff); }
