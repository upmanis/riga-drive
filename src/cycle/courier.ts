// The joints of a bicycle courier who stands, for his falls: he is drawn from his own pieces, whose lengths are in `SPEC.cycle` of tools/traffic/courier.mjs.
const UPPER = 0.3;
const FORE = 0.275;
const THIGH = 0.415;
const SHIN = 0.39;
const TRUNK = 0.49;
const HIP = 0.088;
const SHOULDER = 0.175;
const ANKLE = 0.085;

const knee = ANKLE + SHIN;
const hip = knee + THIGH;
const shoulder = hip + TRUNK;
const elbow = shoulder - UPPER;
const wrist = elbow - FORE;
const both = (x: number, y: number, z: number) => [x, y, z, -x, y, z];
/** in the order of body.ts, the last two are not his */
export const COURIER = Float32Array.from([
  ...[0, shoulder + 0.19, 0.02],
  ...both(SHOULDER, shoulder, 0),
  ...both(SHOULDER, elbow, 0),
  ...both(SHOULDER, wrist, 0),
  ...both(HIP, hip, 0),
  ...both(HIP, knee, 0),
  ...both(HIP, ANKLE, 0),
  ...[0, 1, 0.4, 0, 1.75, 0.4],
]);
