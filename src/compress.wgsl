// Prepares the photo surfaces for the graphics card, once at the start: joins their two pictures, makes the smaller versions, and packs them to a quarter of the size (BC7 for colour and roughness, BC5 for the slope).
@group(0) @binding(0) var src: texture_2d<f32>; @group(0) @binding(1) var src2: texture_2d<f32>; @group(0) @binding(2) var to: texture_storage_2d<rgba8unorm, write>; @group(0) @binding(3) var to2: texture_storage_2d<rgba8unorm, write>; @group(0) @binding(4) var<storage, read_write> blocks: array<vec4u>;
/// colour, slope with roughness -> colour with roughness, slope
@compute @workgroup_size(8, 8) fn join(@builtin(global_invocation_id) i: vec3u) { let r = textureLoad(src2, i.xy, 0); textureStore(to, i.xy, vec4f(textureLoad(src, i.xy, 0).rgb, r.b)); textureStore(to2, i.xy, vec4f(r.rg, 0., 1.)); }
@compute @workgroup_size(8, 8) fn half(@builtin(global_invocation_id) i: vec3u) { let p = i.xy * 2u; if (any(i.xy >= textureDimensions(to))) { return; } textureStore(to, i.xy, (textureLoad(src, p, 0) + textureLoad(src, p + vec2u(1u, 0u), 0) + textureLoad(src, p + vec2u(0u, 1u), 0) + textureLoad(src, p + 1u, 0)) * .25); }
/// rows of blocks start every 256 bytes at least, as copying to a texture asks for
fn place(b: vec2u) -> u32 { return b.y * max(16u, textureDimensions(src).x / 4u) + b.x; }
fn outside(b: vec2u) -> bool { return any(b * 4u >= textureDimensions(src)); }
fn put(v: ptr<function, vec4u>, at: ptr<function, u32>, x: u32, n: u32) { let w = *at / 32u; let s = *at % 32u; (*v)[w] |= x << s; if (s + n > 32u) { (*v)[w + 1u] |= x >> (32u - s); } *at += n; }
struct End { q: vec4u, p: u32, v: vec4f };
/// an end of the line: seven bits per channel and one that all four share
fn end(e: vec4f) -> End { var best = End(vec4u(0u), 0u, vec4f(0.)); var err = 1e9; for (var p = 0u; p < 2u; p++) { let q = clamp(round((e - f32(p)) * .5), vec4f(0.), vec4f(127.)); let v = q * 2. + f32(p); let d = v - e; if (dot(d, d) < err) { err = dot(d, d); best = End(vec4u(q), p, v); } } return best; }
/// BC7, mode 6: sixteen steps along one line through the colours of the block
@compute @workgroup_size(8, 8) fn color(@builtin(global_invocation_id) i: vec3u) {
  if (outside(i.xy)) { return; } var c: array<vec4f, 16>; var mid = vec4f(0.); for (var k = 0u; k < 16u; k++) { c[k] = textureLoad(src, i.xy * 4u + vec2u(k % 4u, k / 4u), 0) * 255.; mid += c[k] / 16.; }
  var m = mat4x4f(); for (var k = 0; k < 16; k++) { let d = c[k] - mid; m += mat4x4f(d * d.x, d * d.y, d * d.z, d * d.w); }
  var axis = vec4f(.53, .55, .5, .4); for (var k = 0; k < 6; k++) { let n = m * axis; let l = length(n); if (l < 1e-4) { break; } axis = n / l; } axis = normalize(axis);
  var lo = 0.; var hi = 0.; for (var k = 0; k < 16; k++) { let t = dot(c[k] - mid, axis); lo = min(lo, t); hi = max(hi, t); }
  var a = end(clamp(mid + axis * lo, vec4f(0.), vec4f(255.))); var b = end(clamp(mid + axis * hi, vec4f(0.), vec4f(255.))); let d = b.v - a.v; let dd = max(dot(d, d), 1e-6);
  var ix: array<u32, 16>; for (var k = 0; k < 16; k++) { ix[k] = u32(clamp(round(dot(c[k] - a.v, d) / dd * 15.), 0., 15.)); }
  if (ix[0] > 7u) { let s = a; a = b; b = s; for (var k = 0; k < 16; k++) { ix[k] = 15u - ix[k]; } } // the first step has one bit less
  var v = vec4u(0u); var at = 0u; put(&v, &at, 64u, 7u); for (var k = 0; k < 4; k++) { put(&v, &at, a.q[k], 7u); put(&v, &at, b.q[k], 7u); } put(&v, &at, a.p, 1u); put(&v, &at, b.p, 1u); for (var k = 0; k < 16; k++) { put(&v, &at, ix[k], select(4u, 3u, k == 0)); }
  blocks[place(i.xy)] = v; }
/// BC5: red and green apart, eight steps each
@compute @workgroup_size(8, 8) fn slope(@builtin(global_invocation_id) i: vec3u) {
  if (outside(i.xy)) { return; } var c: array<vec2f, 16>; var lo = vec2f(255.); var hi = vec2f(0.); for (var k = 0u; k < 16u; k++) { c[k] = round(textureLoad(src, i.xy * 4u + vec2u(k % 4u, k / 4u), 0).rg * 255.); lo = min(lo, c[k]); hi = max(hi, c[k]); }
  var v = vec4u(0u); var at = 0u; for (var g = 0; g < 2; g++) { put(&v, &at, u32(hi[g]), 8u); put(&v, &at, u32(lo[g]), 8u); for (var k = 0; k < 16; k++) { let s = u32(round((hi[g] - c[k][g]) / max(hi[g] - lo[g], 1.) * 7.)); put(&v, &at, select(select(s + 1u, 1u, s == 7u), 0u, s == 0u || hi[g] == lo[g]), 3u); } }
  blocks[place(i.xy)] = v; }
