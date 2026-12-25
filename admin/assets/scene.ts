// What a card shows: models of the city with their places, or a person, or a bird. The studio draws it, the catalogue makes it.
import type { M4, V3 } from '../../src/math';
import type { Person } from '../../src/crowd';
import type { Look } from '../../src/body';

/** the same model once or several times */
export interface Part {
  mesh: string;
  lod?: number;
  mats: M4[];
  /** 0 to 255 each, or none for the colours of the model */ paint?: number[] | null;
  /** lit lamps, as in TrafficView of src/traffic.ts */ lamps?: number;
  /** the paint takes the colour as it does on a car in traffic; if not, the colour darkens what is there */ moves?: boolean;
}
export interface Scene {
  parts?: Part[];
  person?: {
    pose: Partial<Person>;
    /** the player's own shape */ me?: Look;
    /** nine colours of four numbers, see people.wgsl */ colours: Float32Array;
    lod: number;
  };
  bird?: { kind: number; lod: number; /** a row of Bird in birds.wgsl; the way it looks is added */ row: number[] };
  /** lamps of the E36, which has a model of its own */ e36?: { lights: number; brake: number; reverse: number };
  /** lowest and highest corner; worked out from the parts if missing */ box?: [V3, V3];
  /** the picture is as large as if the first part stood like this */ fit?: M4[];
}
