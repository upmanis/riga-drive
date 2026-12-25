// The flare of the lens when the sun is in the picture: a faint star around it and three ghosts across from it, drawn over the finished picture.
// Built together with post.wgsl, whose bindings it uses.
// The star and the ghosts follow the LensFlare component of Shaders, https://github.com/shader-effects-inc/shaders (packages/core/src/gpu/kit/shapePaints.ts),
// rewritten for this game. That code is under the MIT License:
//
// Copyright (c) 2026 Shader Effects Inc.
//
// Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
// THE SOFTWARE.
struct LO {
  @builtin(position) p: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) sun: vec2f, // where the sun is in the picture
  @location(2) @interpolate(flat) k: f32, // strength
};
const TAPS = 48;
/** How much of the sun is seen past houses, trees and cars: looks at the depth in a disc a little larger than the sun, so that it does not flicker behind twigs. */
fn sunSeen(at: vec2f, size: vec2f) -> f32 {
  var open = 0.;
  for (var i = 0; i < TAPS; i++) {
    let a = f32(i) * 2.39996;
    let q = at + vec2f(cos(a), sin(a)) * size * sqrt((f32(i) + .5) / f32(TAPS));
    let px = clamp(vec2i(q * F.res.xy), vec2i(0), vec2i(F.res.xy) - 1);
    open += select(0., 1., textureLoad(td, px, 0) <= 0.); // nothing drawn there: sky
  }
  return open / f32(TAPS);
}
/** One triangle over the whole picture, or none at all where there is no flare: then it costs nothing more. */
@vertex fn vsFlare(@builtin(vertex_index) i: u32) -> LO {
  let none = LO(vec4f(2., 2., 0., 1.), vec2f(0.), vec2f(0.), 0.);
  let c = F.vpNJ * vec4f(F.cam.xyz + F.sun.xyz * 5000., 1.);
  if (c.w <= 0.) { return none; }
  let n = c.xy / c.w;
  let edge = 1. - max(abs(n.x), abs(n.y));
  if (edge <= 0.) { return none; }
  let sun = n * vec2f(.5, -.5) + .5;
  let zoom = length(vec3f(F.vpNJ[0].y, F.vpNJ[1].y, F.vpNJ[2].y)) * .5; // one metre at a distance of one metre, in picture heights
  let seen = sunSeen(sun, vec2f(F.res.y * F.res.z, 1.) * zoom * .02);
  let low = mix(1., .45, sst(.2, .6, F.sun.y)); // a low sun shines straight into the lens
  let k = F.own.z * F.sun.w * low * seen * sst(0., .15, edge);
  if (k < .004) { return none; }
  let q = vec2f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1.);
  return LO(vec4f(q, 0., 1.), q * vec2f(.5, -.5) + .5, sun, k);
}
/** The reflection of the sun between two pieces of glass. `along`: 0 at the sun, 1 across from it; `hollow`: 0 a disc, 1 only its rim. */
fn ghost(uv: vec2f, sun: vec2f, along: f32, size: f32, hollow: f32, tint: vec3f) -> vec3f {
  let at = mix(sun, 1. - sun, along);
  let r = length((uv - at) * vec2f(F.out.x / F.out.y, 1.)) / size;
  let disc = sst(1., .8, r) * (1. - hollow * sst(1., .3, r));
  let rim = vec3f(sst(.1, 0., abs(r - .9)), sst(.1, 0., abs(r - .86)), sst(.1, 0., abs(r - .82))); // colours part at the edge of the glass
  return tint * disc + rim * .3;
}
@fragment fn fsFlare(i: LO) -> @location(0) vec4f {
  let to = (i.uv - i.sun) * vec2f(F.out.x / F.out.y, 1.);
  let d2 = dot(to, to);
  let a = atan2(to.y, to.x) + .3; // the blades of the lens do not turn
  let spikes = pow(abs(cos(a * 3.)), 24.) + pow(abs(cos(a * 3. + .75)), 48.) * .4;
  let warm = mix(vec3f(1.), F.sunCol.rgb / max(F.sunCol.r, max(F.sunCol.g, F.sunCol.b)), .6);
  var c = warm * (spikes * .55 / (1. + d2 * 90.) * sst(.55, .1, sqrt(d2)) + .16 * exp(-d2 * 9.));
  c += ghost(i.uv, i.sun, .62, .05, .3, vec3f(1., .82, .5)) * .13;
  c += ghost(i.uv, i.sun, .86, .03, 0., vec3f(.6, .85, 1.)) * .16;
  c += ghost(i.uv, i.sun, 1.18, .11, .8, vec3f(.7, 1., .75)) * .09;
  c += (h21(i.p.xy + F.cam.w * 60.) - .5) * .006; // hides steps in the soft light
  return vec4f(max(c, vec3f(0.)) * i.k, 1.);
}
