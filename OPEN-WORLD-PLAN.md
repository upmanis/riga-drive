# Open 3D world: proposed approach

Status: proposal, December 2026. Nothing here is built yet.

## The idea in one paragraph

Do not store "the world". Store small, checked contributions, and let a compiler turn them into 3D tiles. OpenStreetMap gives every place on Earth a basic version from day one. Photos then raise the detail of a street, building by building. Street photos already have an open home (Panoramax), so link to it instead of copying it.

## Layers (kept separate, each with its own licence)

1. **Base map**: a dated copy of OpenStreetMap. Never edited here; fixes go back to OpenStreetMap.
2. **Photos**: links to open photos with licence, position, direction and date; own uploads only where none exist.
3. **Claims**: small facts, such as "this building has 4 floors, arched windows, ochre plaster", each with source, date and confidence.
4. **Assets**: models, materials and optional photo scans.
5. **Compiled tiles**: what the game downloads. Disposable; always rebuildable from 1-4.

Claims are never overwritten. Two may disagree; a published rule picks the winner (reviewed, then newest, then most confident). Every object gets our own permanent ID, because map IDs change.

## From photo to model

1. Blur faces and number plates before anything is public, then delete the unblurred original.
2. Work out where the camera stood (COLMAP; MapAnything's Apache version when photos are few).
3. Line the result up with map footprints and open laser-scan heights. Reject poor fits.
4. An AI model describes each facade in a fixed form. Render it, compare with the photo, correct, repeat.
5. Add colours and textures taken from the photos, with sunlight and shadows removed.
6. Optional photo scans (Gaussian splats) for showcase places only.

Meshes stay the main form because they can be driven on, relit for night or rain, and downloaded quickly. Splats do not do these well yet.

Detail grows in four levels: map only, described, textured, scanned.

## Where MCP fits

MCP is the door for AI agents, not the storage or the format. Tiles are plain files, uploads use a normal web API, and a small MCP server offers `find_objects`, `get_object`, `get_tile_urls`, `validate_contribution` and `propose_contribution`. Agents propose; people approve.

## Licences and law (needs a lawyer before launch)

- Our code: Apache-2.0. Map-derived data: ODbL (required). New photos and models: CC BY 4.0 plus explicit permission to derive map data.
- CC BY-SA photos stay in their own layer. Reject "non-commercial", "no derivatives" and unknown licences.
- Google Street View may be looked at for shapes, sizes and colours (owner's decision, 25 December 2026); its pictures are never copied, stored or used as textures. Google's terms limit such use, so have it checked before launch. Google 3D Tiles cannot be used as a source.
- Latvian copyright law, section 25, allows images of public works of architecture and art only for personal, news and non-commercial use. Modern buildings need permission or a neutral stand-in in a paid game. Similar limits exist elsewhere, so this must be a per-country switch.

## Rough cost

| | Amount |
|---|---|
| 1 million photos, storage | about $50 a month |
| Dense scan of 1 km² | about 72,000 photos and $80 of GPU time (could be 3 times more or less) |
| Copying all of Panoramax (127 million photos, 340 TB) | about $6,300 a month, so link instead |

Not priced: AI facade descriptions and human review. Photo coverage is the real limit: most of the world will stay at basic detail for years.

## Order of work

1. Define the contribution format and a checker.
2. Split today's compiler into base + claims + assets, with the same Riga as output.
3. Rewrite the finished street as ordinary contributions. If the format cannot express it, fix the format.
4. **Photo test:** rebuild one more Riga street from about 200 photos with the automatic steps above, and compare it with the hand-made one.
5. Add a second city, to prove nothing is Riga-only, and stream tiles while driving.
6. Open contributions through GitHub, add the read-only MCP server, then uploads for everyone.

Step 4 decides the project. If automatic facades are not good enough, contributors need editing tools, not only an upload button.

## Sources

Checked directly: [Latvian Copyright Law, section 25](https://likumi.lv/ta/en/en/id/5138-copyright-law) · [Panoramax size](https://api.panoramax.xyz/api/stats) and [licensing](https://api.panoramax.xyz/llms.txt) · [MapAnything, Apache version](https://huggingface.co/facebook/map-anything-apache) · [Google map tile policy](https://developers.google.com/maps/documentation/tile/policies) · [Cloudflare R2 prices](https://developers.cloudflare.com/r2/pricing/) · [OpenStreetMap on AI agents](https://wiki.openstreetmap.org/wiki/AI_agents)

Found by research agents, not checked a second time: [COLMAP](https://github.com/colmap/colmap) · [facade photos to procedural programs](https://arxiv.org/abs/2611.03143) · [photo counts for a scanned city area](https://arxiv.org/html/2406.12080) · [OpenStreetMap collective databases](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Collective_Database_Guideline_Guideline) · [why map IDs change](https://docs.overturemaps.org/gers/stability/) · [Latvian open laser-scan data](https://www.lgia.gov.lv/en/atvertie-dati) · [MCP specification](https://modelcontextprotocol.io/specification/latest)

Still open: whether a textured 3D model may be made from CC BY-SA photos and mixed with map data; Mapillary's exact terms; accuracy of automatic reconstruction on casual street photos.
