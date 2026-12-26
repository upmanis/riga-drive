// Street lamps seen from afar: their lanterns are smaller than a pixel there, yet they are what a city at night is made of. Each is a small spot of light that
// never gets smaller than about a pixel, and dimmer instead. Drawn behind what stands in front of it, into the picture and into the mirror image, where the
// water draws it out into a streak. Close by, the lantern itself shines, see case 12u in scene.wgsl.
struct View { m: mat4x4f };
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<uniform> V: View;
@group(0) @binding(2) var<storage, read> lights: array<vec4f>;
override HALF: f32 = 1.; // how many finished points one point of this picture stands for, along a side
struct GO { @builtin(position) p: vec4f, @location(0) q: vec2f, @location(1) @interpolate(flat) c: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> GO {
  let none = GO(vec4f(2., 2., 0., 1.), vec2f(0.), vec3f(0.));
  let L = lights[n];
  if (L.w <= 0. || L.y < -100.) { return none; }
  let to = F.cam.xyz - L.xyz;
  let dist = length(to);
  let far = sst(70., 170., dist) * sst(1100., 800., dist); // nearer, the lantern itself is seen, and a ball of light under it would look wrong
  if (far <= 0.) { return none; }
  let mast = L.w > .7;
  let c = V.m * vec4f(L.xyz + to / dist * .6, 1.); // just in front of its own lantern
  if (c.w < .5) { return none; }
  let px = F.res.y * .5 * length(vec3f(F.vpNJ[0].y, F.vpNJ[1].y, F.vpNJ[2].y)) / dist / HALF; // points per metre
  let r = select(.2, .16, mast) * px;
  let size = clamp(r, .8, 1.5);
  let k = r * r / (size * size) * far * F.par.y * exp(-dist * F.horizon.a * .8);
  let q = (vec2f(f32(i & 1u), f32(i >> 1u)) * 2. - 1.) * 2.2;
  return GO(vec4f(c.xy + q * size * F.res.zw * 2. * HALF * c.w, c.zw), q, select(vec3f(1., .6, .28), vec3f(1., .74, .46), mast) * k * select(70., 130., mast));
}
@fragment fn fs(i: GO) -> @location(0) vec4f { return vec4f(i.c * exp(-dot(i.q, i.q) * 1.1), 0.); }
