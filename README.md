# HomeLoci

**Your home, as a memory palace.** · [homeloci.com](https://homeloci.com)

Organize everything you own by placing it in a 3D model of your home:
House › Room › Furniture › Box › Item.

Plain HTML, CSS and JavaScript. Three.js (loaded from jsDelivr via an import map) is the only library.
No build step, no backend.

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
| `js/store.js` | Saves the home in IndexedDB. The place to plug in a sync backend later. |
| `js/model.js` | Space and furniture presets, placing a space next to another, doors. |
| `js/ui.js` | Small DOM helpers for the panel forms. |
| `js/viewer.js` | Three.js scene: diorama, cut-away walls, picking, camera fly-to. |
| `js/furniture.js` | Furniture shapes (cabinet, bed, sofa, plant…). |
| `js/textures.js` | Floor textures drawn in code (wood, tile, carpet). |
| `js/app.js` | Panel UI (House › Space › Furniture) and the editors. |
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
      "outdoor": false,     // optional: true = no walls (garden, leisure area, balcony)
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
          "x": 0.2, "z": 0.1,         // north-west corner of its footprint, from the room's corner
          "width": 1.0, "depth": 0.35, "height": 2.0,
          "elevation": 0,             // optional, height off the floor (wall cabinets)
          "rotation": 0,              // optional, degrees clockwise seen from above (the front faces south at 0)
          "color": "#8a6f52",         // optional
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

## Deploy (GitHub Pages)

Settings › Pages › Deploy from branch › `main` / root. For the custom domain, add a `CNAME` file
containing `homeloci.com`. All paths are relative, so it also works from `user.github.io/homeloci/`
(except NFC links, which assume the site is at the domain root).

## Roadmap

1. ~~Landing page~~
2. ~~Rooms and furniture from JSON, in 3D~~
3. Boxes and items with photos (IndexedDB, phone camera)
4. Search that highlights where an item is
5. Box links for NFC stickers (`/?box=B3`)
