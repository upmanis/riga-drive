// The floor of the studio and two small steps after drawing; follows common.wgsl. The floor has the colour of the backdrop, so only shadows show where it is.
struct View { m: mat4x4f };
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(2) var sC: sampler;
@group(0) @binding(3) var sS: sampler_comparison;
@group(0) @binding(4) var tShadow: texture_depth_2d_array;
@group(0) @binding(9) var tAO: texture_2d<f32>;
@group(1) @binding(0) var<uniform> V: View;
struct Spot { @builtin(position) @invariant p: vec4f, @location(0) w: vec3f };
@vertex fn vsFloor(@builtin(vertex_index) k: u32) -> Spot {
  let w = vec3f(f32(k & 1u) * 400. - 200., 0., f32(k >> 1u) * 400. - 200.);
  return Spot(V.m * vec4f(w, 1.), w);
}
@fragment fn fsFloor(i: Spot) -> @location(0) vec4f {
  let q = F.shadow[0] * vec4f(i.w, 1.);
  let uv = q.xy * vec2f(.5, -.5) + .5;
  let turn = h21(i.p.xy + F.carI.w * 5.588) * 6.283;
  var lit = 0.;
  for (var k = 0; k < 8; k++) {
    let a = turn + f32(k) * 2.39996;
    lit += textureSampleCompareLevel(tShadow, sS, uv + vec2f(cos(a), sin(a)) * sqrt((f32(k) + .5) / 8.) * .004, 0, q.z - .00001) / 8.;
  }
  if (F.sunCol.a < .01 || F.sun.w < .01 || max(abs(q.x), abs(q.y)) > .98) { lit = 1.; }
  let ao = textureSampleLevel(tAO, sC, i.p.xy * F.res.zw, 0.).r;
  return vec4f(F.drift.rgb * mix(.36, 1., lit) * mix(.25, 1., ao), 1.);
}

@group(0) @binding(1) var tFrom: texture_2d<f32>;
@vertex fn vsAll(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0., 1.); }
/** Pictures are collected with their bright spots held down, and brought back afterwards: a lamp then has smooth edges too. */
@fragment fn collect(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let c = textureLoad(tFrom, vec2i(p.xy), 0).rgb;
  return vec4f(c / (1. + max(c.r, max(c.g, c.b))), 1.);
}
@fragment fn release(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let c = textureLoad(tFrom, vec2i(p.xy), 0).rgb;
  return vec4f(c / max(1. - max(c.r, max(c.g, c.b)), 1e-3), 1.);
}
