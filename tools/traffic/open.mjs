// Which streets traffic uses. A file of its own: whoever only asks this does not have to be worked out again when the lanes change.
const OPEN = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street']);
/** can cars drive here at all: the only streets this file looks at */ export const forCars = t => OPEN.has(t.highway) && !t.tunnel && ![t.access, t.motor_vehicle, t.vehicle].some(v => ['no', 'private', 'destination'].includes(v));
