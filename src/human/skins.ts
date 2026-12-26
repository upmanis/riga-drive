import src from '../compress.wgsl?raw';
/** The photos people are made of: for each picture its colour (with, in the fourth channel, how much of it may be dyed, how it shines,
 *  or how solid hair is) and its
 *  relief, half as wide. They come one after another while the game already runs, and are packed as the surfaces of the city are, see materials.ts. */
const N = 1024;
export function skins(d: GPUDevice, names: string[], folder: string) {
  const packed = d.features.has('texture-compression-bc'),
    tex = (size: number, mips: number, format: GPUTextureFormat, layers: number, usage: number) =>
      d.createTexture({ size: [size, size, layers], mipLevelCount: mips, format, usage }),
    /** colour from this step of the smaller versions on, and relief */ from = packed ? [0, 1] : [1, 2],
    levels = [9, 8],
    size = from.map(m => N >> m),
    out = (['bc7-rgba-unorm', 'bc5-rg-unorm'] as const).map((f, k) => tex(size[k], levels[k], packed ? f : 'rgba8unorm', names.length, 6));

  /** Fetches the pictures in this order, and tells when each is there. */
  async function load(order: number[], there: (layer: number) => void) {
    const module = d.createShaderModule({ code: src }),
      P = {} as Record<string, GPUComputePipeline>,
      kinds = ['join', 'half', 'color', 'slope'].map(async k => {
        P[k] = await d.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: k } });
      });
    await Promise.all(kinds);
    const get = async (n: string) => {
        // a connection that drops for a moment must not leave somebody invisible for the rest of the game
        for (let tries = 3; ; tries--) {
          try {
            const r = await fetch(`${folder}${n}.avif`);
            if (!r.ok) throw new Error(`Could not load ${n} (${r.status})`);
            return await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
          } catch (e) {
            if (tries === 1) throw e;
            await new Promise(ok => setTimeout(ok, (4 - tries) * 1500));
          }
        }
      },
      up = [0, 1].map(() => tex(N, 1, 'rgba8unorm', 1, 0x16)),
      work = [0, 1].map(() => tex(N, 10, 'rgba8unorm', 1, 0x1d)),
      buf = packed ? d.createBuffer({ size: 3 << 20, usage: 0x84 }) : null,
      level = (t: GPUTexture, m: number) => t.createView({ baseMipLevel: m, mipLevelCount: 1 }),
      both = (l: number) => Promise.all(['color', 'relief'].map(k => get(`${names[l]}-${k}`))),
      coming: ReturnType<typeof both>[] = [];
    try {
      for (let n = 0; n < order.length; n++) {
        for (let k = n; k < Math.min(n + 4, order.length); k++) if (!coming[k]) (coming[k] = both(order[k])).catch(() => {});
        const l = order[n];
        const sources = await coming[n].catch(e => console.warn('people: ' + (e as Error).message));
        if (!sources) continue; // whoever needs this picture stays away, all others come
        sources.forEach((source, k) => {
          d.queue.copyExternalImageToTexture({ source }, { texture: up[k] }, [N, N]);
          source.close();
        });
        const e = d.createCommandEncoder(),
          go = (k: string, side: number, entries: GPUBindGroupEntry[]) => {
            const c = e.beginComputePass();
            c.setPipeline(P[k]);
            c.setBindGroup(0, d.createBindGroup({ layout: P[k].getBindGroupLayout(0), entries }));
            c.dispatchWorkgroups(Math.ceil(side / 8), Math.ceil(side / 8));
            c.end();
          };
        go(
          'join',
          N,
          [up[0].createView(), up[1].createView(), level(work[0], 0), level(work[1], 0)].map((resource, binding) => ({ binding, resource })),
        );
        let at = 0;
        work.forEach((t, k) => {
          for (let m = 1; m < 10; m++)
            go('half', N >> m, [
              { binding: 0, resource: level(t, m - 1) },
              { binding: 2, resource: level(t, m) },
            ]);
          for (let m = 0; m < levels[k]; m++) {
            const s = size[k] >> m,
              to = { texture: out[k], mipLevel: m, origin: [0, 0, l] };
            if (!buf) {
              e.copyTextureToTexture({ texture: t, mipLevel: m + from[k] }, to, [s, s]);
              continue;
            }
            const row = Math.max(256, s * 4),
              bytes = (row * s) / 4;
            go(k ? 'slope' : 'color', s / 4, [
              { binding: 0, resource: level(t, m + from[k]) },
              { binding: 4, resource: { buffer: buf, offset: at, size: bytes } },
            ]);
            e.copyBufferToTexture({ buffer: buf, offset: at, bytesPerRow: row }, to, [s, s]);
            at += bytes;
          }
        });
        d.queue.submit([e.finish()]);
        await d.queue.onSubmittedWorkDone();
        there(l);
      }
    } finally {
      [...up, ...work].forEach(t => t.destroy());
      buf?.destroy();
    }
  }
  return { views: out.map(t => t.createView({ dimension: '2d-array' })), load };
}
