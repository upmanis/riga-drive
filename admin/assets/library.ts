// The models of the built city, fetched one asset at a time. The files are written by tools/cloudflare-assets.mjs.
import type { Door, Spec } from '../../src/traffic';
import type { TramInfo } from '../../src/trams';

interface MeshRef {
  /** place of the corners and of the indices in the file, and how many there are */ v: number;
  nv: number;
  i: number;
  ni: number;
  /** indices are kept as differences */ d?: number;
}
export interface Listed {
  meshes: Record<string, { pack: string; lods: MeshRef[] }>;
  traffic: { cars: Spec[]; doors: Record<string, Door>; tram: { spec: Spec } & TramInfo };
  /** how many stand in the city, by model */ count: Record<string, number>;
  /** the same by colour, '#rrggbb' as the bytes are in the city file */ paints: Record<string, Record<string, number>>;
}
export interface RawMesh {
  v: Uint8Array;
  i: Uint8Array;
  steps: boolean;
}

export class Library {
  private packs = new Map<string, Promise<ArrayBuffer>>();
  constructor(readonly list: Listed) {}
  static async open(): Promise<Library> {
    const r = await fetch('/assets/assets.json');
    if (!r.ok) throw new Error(`The list of models is not there (${r.status})`);
    return new Library(await r.json());
  }
  async mesh(name: string, lod: number): Promise<RawMesh> {
    const m = this.list.meshes[name];
    if (!m) throw new Error(`There is no model called ${name}`);
    const file = await this.pack(m.pack);
    const { v, nv, i, ni, d } = m.lods[lod];
    return { v: new Uint8Array(file, v, nv * 32), i: new Uint8Array(file, i, ni * 4), steps: !!d };
  }
  private pack(name: string) {
    let p = this.packs.get(name);
    if (!p) {
      p = this.load(name);
      this.packs.set(name, p);
      p.catch(() => this.packs.delete(name)); // the next try asks again
    }
    return p;
  }
  private async load(name: string) {
    const r = await fetch(`/assets/${name}.pack`);
    if (!r.ok || !r.body) throw new Error(`The model could not be loaded (${r.status})`);
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
}
