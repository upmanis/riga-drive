// Writing: street plates, signs, posters and the displays of trams.
/** Street plates, house numbers and business signs, see outline() and inks() in citysigns.ts. px: size of a pixel in texels. Near: edges drawn from the distance to them, always one pixel wide; far away: the painted lettering. */
fn letters(uv: vec2f, x: vec2f, y: vec2f, px: f32, ink: mat2x3f) -> vec3f {
  let t = textureSampleGrad(tCity, sR, uv, x * .7, y * .7);
  let near = sat((t.g - .5) * 8. / max(px, .001) + .5);
  return mix(ink[0], ink[1], mix(near, t.r, sst(1., 2.2, px)));
}
/** Posters, see parts() in citysigns.ts: the distances to the edges of three colours that lie side by side, so each takes its share of the pixel and the ground the rest. */
fn posters(uv: vec2f, x: vec2f, y: vec2f, px: f32, ink: mat4x3f) -> vec3f {
  let t = clamp((textureSampleGrad(tCity, sR, uv, x * .7, y * .7).rgb - .5) * max(8. / max(px, .001), 1.) + .5, vec3f(0.), vec3f(1.));
  let sum = t.r + t.g + t.b;
  return (ink[0] * max(0., 1. - sum) + ink[1] * t.r + ink[2] * t.g + ink[3] * t.b) / max(1., sum);
}
/** Road signs, bus stops and shop signs, see inLayers() in signs.ts: a ground colour and three layers over it, each known by the distance to its edge. Far away the edges widen until they are the layer's share of the pixel. */
fn layered(uv: vec2f, x: vec2f, y: vec2f, px: f32, ink: mat4x3f) -> vec3f {
  let t = clamp((textureSampleGrad(tSign, sR, uv, x * .7, y * .7).rgb - .5) * max(8. / max(px, .001), 1.) + .5, vec3f(0.), vec3f(1.));
  return mix(mix(mix(ink[0], ink[1], t.r), ink[2], t.g), ink[3], t.b);
}
/** The display of a tram: a lamp for each texel, as round and sharp as the screen allows; from afar only their light. uv in texels of the sign picture. */
fn leds(uv: vec2f, x: vec2f, y: vec2f) -> f32 {
  let px = length(vec4f(x, y)) * .7071;
  let lamp = sst(.4 + px * .7, .4 - px * .7, length(fract(uv) - .5)) * step(.5, textureLoad(tSign, vec2i(floor(uv)), 0).r);
  let size = vec2f(textureDimensions(tSign));
  return mix(lamp, textureSampleGrad(tSign, sR, uv / size, x / size, y / size).r * .62, sst(.45, 1., px));
}
