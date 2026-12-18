# HomeLoci

**Your home, as a memory palace.** · [homeloci.com](https://homeloci.com)

Organize everything you own by placing it in a 3D model of your home:
House › Room › Furniture › Box › Item.

Plain HTML, CSS and JavaScript. Three.js (loaded from jsDelivr via an import map) is the only library.
Furniture models come from Kenney's [Furniture Kit](https://kenney.nl/assets/furniture-kit) (CC0, no credit
required, credited anyway), in `models/kenney/`.
No build step, no backend.

## Finding your things

- **Add item** (in a space, a piece of furniture, or the Rooms panel): a name, where it is
  (a space, and optionally the piece of furniture in it), notes and a photo from the phone camera.
  Photos are shrunk to 1280 px JPEG and kept in the browser.
- The **search bar** at the top finds items, furniture and spaces by name and notes, ignoring
  accents and case (`chave` finds "Chaves"). Picking a result flies the camera there and lights
  up the piece of furniture. Press `/` to jump to it. When nothing matches, it offers to add it.
- **Move to…** on an item changes where it is without retyping it.
- **Mark the exact spot** on an item, then tap the place in 3D: a nail on the wall, a corner of
  the floor, the top of a shelf. A pin stays there, and search flies straight to it.
  Tapping a pin opens its item.

## Building your home in the app

- The start page lists your **places** as cards (home, office, family house…). **New place**
  creates another one; each place has its own spaces and furniture (`app.html?place=<id>`).
- A new home starts with the entrance. Tap a dashed **+** on the ground next to a free side
  (or **Add space**) and pick a kind of space (living room, bedroom, kitchen, leisure area…).
  It is attached to that side, with a green preview and an optional door between them.
- Open a space to add furniture, then drag it on the floor (it snaps to walls) or rotate it.
- **Move space** lets you drag a whole space; it snaps to the edges of the others.
- Everything is saved in the browser (IndexedDB). Use **Export** / **Import** (Rooms › bottom of
  the panel, under More) to back up a place or move it to another device. `data/house.json` is the sample home
  and shows the file format.

## Run locally

ES modules and `fetch` need a web server (opening the file directly won't work):

```
python -m http.server 8080 --bind 127.0.0.1
```

Then open <http://127.0.0.1:8080>. To try it on your phone, serve on your LAN IP instead
(`--bind 0.0.0.0`) and open `http://<your-pc-ip>:8080`.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `css/landing.css`, `js/places.js` | Start page with the place cards. Forwards `/?box=…` links to the app. |
| `app.html`, `css/app.css` | The 3D app. |
| `js/house.js` | Checks a home (the JSON format below) and fills in defaults. |
| `js/store.js` | Saves places and photos in IndexedDB. The place to plug in a sync backend later. |
| `js/model.js` | Space and furniture presets, placing a space next to another, doors. |
| `js/ui.js` | Small DOM helpers for the panel forms. |
| `js/viewer.js` | Three.js scene: diorama, cut-away walls, picking, camera fly-to. |
| `js/furniture.js` | Simple furniture shapes, shown while a model loads or when chosen. |
| `js/catalog.js` | All 140 models of the kit: category, real-world size, labels in EN/PT/ES. Generated from the kit (the kit is half scale, so sizes are doubled). |
| `js/models.js` | Loads a model and fits it to the piece's width, height and depth. |
| `models/kenney/` | The kit's 140 `.glb` models, their thumbnails (`thumbs/`) and Kenney's license. |
| `js/textures.js` | Floor textures drawn in code (wood, tile, carpet). |
| `js/app.js` | Panel UI (House › Space › Furniture › Item), the editors and the search bar. |
| `js/search.js` | Search by name and notes, accent- and case-insensitive. |
| `js/photos.js` | Shrinks camera photos and reads them back from IndexedDB. |
| `data/house.json` | Sample home (Rooms › Load the sample home, on an empty home). |

## Home file format (Export / Import, `data/house.json`)

All sizes are in **meters**. The origin is the **north-west corner** of the home:
`x` grows to the east, `z` grows to the south. "North" is just the top of your floor plan.

```jsonc
{
  "id": "home",
  "name": "My home",
  "notes": "",
  "wallHeight": 2.5,        // optional, default 2.5
  "wallThickness": 0.1,     // optional, default 0.1
  "rooms": [
    {
      "id": "living",       // unique, never change it once you have boxes in it
      "name": "Living room",
      "x": 0, "z": 0,       // north-west corner of the room
      "width": 5,           // along x (west → east)
      "depth": 4,           // along z (north → south)
      "kind": "living",     // optional: entrance, living, bedroom, kitchen, bathroom, leisure… (icon and defaults)
      "outdoor": false,     // optional: true = outdoor (garden, leisure area, balcony)
      "sides": { "north": "wall", "east": "railing", "south": "wall", "west": "open" }, // optional: wall, railing or open per side; default walls indoors, open outdoors
      "floor": "wood",      // wood | tile | carpet | stone | grass | plain (default wood)
      "floorColor": "#d6ad7e",
      "doors": [
        // wall: north | south | east | west
        // offset: from the wall's west end (north/south walls) or north end (east/west walls)
        { "wall": "east", "offset": 1.0, "width": 0.9 }
      ],
      "furniture": [
        {
          "id": "bookshelf",          // unique across the whole home
          "name": "Bookshelf",
          "type": "shelf",            // box | round | table | shelf | bed | sofa | plant | rug
          "model": "bookcaseOpen",    // optional: a model from js/catalog.js, or "none" for the simple shape.
                                      // Left out, beds, sofas, plants, rugs and tables get a model by type
          "x": 0.2, "z": 0.1,         // north-west corner of its footprint, from the room's corner
          "width": 1.0, "depth": 0.35, "height": 2.0,
          "elevation": 0,             // optional, height off the floor (wall cabinets)
          "rotation": 0,              // optional, degrees clockwise seen from above (the front faces south at 0)
          "color": "#8a6f52",         // optional; on a model it recolors the main part (fabric, wood…)
          "notes": ""                 // optional
        }
      ]
    }
  ]
}
```

Tips:

- Measure each room and place it by its north-west corner. Rooms that touch share a wall line.
- A door only needs to be declared on one of the two rooms; it cuts both walls.
- For rotated furniture, `x`/`z` is still the corner of the space it takes up on the floor.
  Use `rotation` to turn the front toward the room: 90 faces west, 180 north, 270 east.
- `box` draws a cabinet: doors when taller than 1 m, drawers when lower.
- `bed` height is the top of the mattress; `sofa` height is the top of the backrest;
  `rug` needs no height.
- If something is wrong in the file, the app lists the problems instead of the 3D view.
- Items sit next to `rooms`: `"items": [{ "id": "keys", "name": "Keys", "notes": "", "photos": [],
  "where": { "room": "living", "furniture": "tv-stand" } }]` (`furniture` may be `null`).
  `where.spot` (optional) is the pinned point, `{ "x", "y", "z" }` in meters from the space's
  north-west corner (`y` = height), plus the surface direction `nx`/`ny`/`nz` and `on`
  (`wall`, `floor` or `furniture`).
  An exported file also carries the photos as data URLs under `photoData`.

## Deploy (GitHub Pages)

Settings › Pages › Deploy from branch › `main` / root. For the custom domain, add a `CNAME` file
containing `homeloci.com`. All paths are relative, so it also works from `user.github.io/homeloci/`
(except NFC links, which assume the site is at the domain root).

## Roadmap

1. ~~Landing page~~
2. ~~Rooms and furniture from JSON, in 3D~~
3. Items with photos (IndexedDB, phone camera) — done; boxes still to come
4. ~~Search that highlights where an item is~~
5. Box links for NFC stickers (`/?box=B3`)
