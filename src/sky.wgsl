@group(0) @binding(0) var<uniform> F: Frame;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4. - 1., f32(i >> 1u) * 4. - 1., 0, 1); }
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f { // equirectangular sky, re-rendered when the time of day changes
  let uv = p.xy / vec2f(2048., 1024.); let ph = (uv.x - .5) * 2. * PI; let th = uv.y * PI; let d = vec3f(sin(th) * sin(ph), cos(th), sin(th) * cos(ph));
  let y = max(d.y, 0.); let sd = max(dot(d, normalize(vec3f(F.sun.x, max(F.sun.y, .02), F.sun.z))), 0.); let az = max(dot(normalize(d.xz + 1e-4), normalize(F.sun.xz)), 0.);
  var c = mix(F.horizon.rgb, F.zenith.rgb, 1. - exp(-y * 3.4)); c += F.glow.rgb * (pow(az, 3.) * exp(-y * 7.) * .8 + pow(sd, 8.) * .35 + pow(sd, 90.) * 1.5);
  if (d.y > 0.) { let q = d.xz / (d.y + .16); let n = fbm(q * 1.1 + 3.); let n2 = fbm(q * 2.7 + n * 1.6 + 9.) * .8 + fbm(q * 9. + n * 2.) * .2; let cov = F.zenith.a; let m = sst(1. - cov, mix(1.12, 1.28, sst(.42, .44, cov)) - cov * .8, n * .62 + n2 * .5 + .08); let grey = sst(.85, 1., cov); /* a closed cover: rolls of cloud with darker undersides */ let thick = sst(mix(.35, .28, grey), mix(mix(1.15, .95, sst(.42, .44, cov)), .7, grey), n2);
    let lit = F.horizon.rgb * 1.05 + F.glow.rgb * (pow(sd, 3.) * 1.1 + pow(az, 2.) * exp(-y * 3.) * .8); let dark = mix(F.zenith.rgb, F.horizon.rgb, .45) * mix(.62, .56, grey); c = mix(c, mix(lit, dark, thick), m * sst(.0, .12, d.y) * .92);
    let s = h22(floor(uv * vec2f(1400., 700.))); c += vec3f(step(.9985, s.x) * s.y * F.glow.a * (1. - m)); }
  c += F.sunCol.rgb * F.sun.w * sst(.99985, .99995, sd) * 12. * step(.0, F.sun.y);
  if (d.y < 0.) { c = mix(c, F.horizon.rgb * .28, sst(0., -.08, d.y)); }
  return vec4f(c, 1.); }
