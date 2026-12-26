import src from './compress.wgsl?raw';
/** The photo surfaces, in the order of the layers in texgen.wgsl; grass stays painted; made by tools/fetch-materials.mjs. */
const NAMES = ['asphalt', 'slabs', 'setts', 'plaster', 'brick', '', 'metal', 'ashlar', 'tiles', 'granite'], N = 2048;
/** Loads the photos and returns the two pictures the shaders read, with the same layers as the painted ones they take the place of. `paint` draws the layers after the photos, which stay painted.
 *  Packed (BC) where the graphics card can, else half as wide and high, so that they need no more memory. */
export async function photos(d: GPUDevice, paint: (layer: number, size: number, to: GPUTextureView[]) => void, layers: number) {
  const packed = d.features.has('texture-compression-bc'), get = async (n: string) => { const r = await fetch(`materials/${n}.avif`); if (!r.ok) throw new Error(`Could not load ${n} (${r.status})`); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); };
  const module = d.createShaderModule({ code: src }), P = Object.fromEntries(await Promise.all(['join', 'half', 'color', 'slope'].map(async k => [k, await d.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: k } })]))) as Record<string, GPUComputePipeline>;
  const tex = (usage: number, size = N, mips = 1, format: GPUTextureFormat = 'rgba8unorm', n = 1) => d.createTexture({ size: [size, size, n], mipLevelCount: mips, format, usage }), size = packed ? N : N / 2, levels = packed ? 10 : 9;
  const out = (['bc7-rgba-unorm', 'bc5-rg-unorm'] as const).map(f => tex(6, size, levels, packed ? f : 'rgba8unorm', layers)), up = [0, 1].map(() => tex(0x16)), work = [0, 1].map(() => tex(0x1d, N, 10)), buf = packed ? d.createBuffer({ size: 6 << 20, usage: 0x84 }) : null, level = (t: GPUTexture, m: number) => t.createView({ baseMipLevel: m, mipLevelCount: 1 });
  const free = () => { [...up, ...work].forEach(t => t.destroy()); buf?.destroy(); };
  const maps = (l: number) => Promise.all(['color', 'relief'].map(k => get(`${NAMES[l]}-${k}`))), coming: ReturnType<typeof maps>[] = [], ahead = (l: number) => { for (let k = l; k < Math.min(l + 4, NAMES.length); k++) if (!coming[k] && NAMES[k]) (coming[k] = maps(k)).catch(() => {}); }; // four surfaces at a time
  try {
    for (let l = 0; l < layers; l++) { // packed one after another, so that the game does not stop for them
      ahead(l); if (NAMES[l]) { (await coming[l]).forEach((source, k) => { d.queue.copyExternalImageToTexture({ source }, { texture: up[k] }, [N, N]); source.close(); }); } else paint(l, N, work.map(t => level(t, 0)));
      const e = d.createCommandEncoder(), go = (k: string, side: number, entries: GPUBindGroupEntry[]) => { const c = e.beginComputePass(); c.setPipeline(P[k]); c.setBindGroup(0, d.createBindGroup({ layout: P[k].getBindGroupLayout(0), entries })); c.dispatchWorkgroups(Math.ceil(side / 8), Math.ceil(side / 8)); c.end(); };
      if (NAMES[l]) go('join', N, [{ binding: 0, resource: up[0].createView() }, { binding: 1, resource: up[1].createView() }, { binding: 2, resource: level(work[0], 0) }, { binding: 3, resource: level(work[1], 0) }]);
      work.forEach((t, k) => { for (let m = 1; m < 10; m++) go('half', N >> m, [{ binding: 0, resource: level(t, m - 1) }, { binding: 2, resource: level(t, m) }]);
        let at = 0; for (let m = 0; m < levels; m++) { const s = size >> m; if (!buf) { e.copyTextureToTexture({ texture: t, mipLevel: m + 1 }, { texture: out[k], mipLevel: m, origin: [0, 0, l] }, [s, s]); continue; }
          const row = Math.max(256, s * 4), bytes = row * s / 4; go(k ? 'slope' : 'color', s / 4, [{ binding: 0, resource: level(t, m) }, { binding: 4, resource: { buffer: buf, offset: at, size: bytes } }]); e.copyBufferToTexture({ buffer: buf, offset: at, bytesPerRow: row }, { texture: out[k], mipLevel: m, origin: [0, 0, l] }, [s, s]); at += bytes; } });
      d.queue.submit([e.finish()]); await d.queue.onSubmittedWorkDone();
    }
  } catch (e) { out.forEach(t => t.destroy()); throw e; } finally { free(); }
  return { A: out[0], B: out[1] };
}
