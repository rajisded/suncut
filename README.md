# Suncut

**Will the apartment you toured in June get any direct sun in December?**

[Open Suncut](https://rajisded.github.io/suncut/) · [Try the winter comparison](https://rajisded.github.io/suncut/#date=2026-12-21&minute=720&block=9) · [Watch the 16-second demo](https://github.com/rajisded/suncut/raw/main/suncut.mp4)

![Suncut showing a furnished cutaway with direct sunlight projected through a south-facing window](preview.png)

In the [New York example](https://rajisded.github.io/suncut/#date=2026-12-21&minute=720&block=9), a south-facing room has **8 h 10 min** of potential direct sun on some part of the empty floor on December 21, 2026. Add a continuous roofline 9 m above the floor across a 12 m gap and that falls to **zero**. Click **Remove building** to compare. These are model results for an illustrative room.

## Use it at a viewing

1. Choose a city or enter a latitude, longitude and local time zone. Set the date.
2. Face straight out through the glass. Set the window direction clockwise from true north. Enter room dimensions, window width and the heights of the sill and window top from the floor.
3. Under **Building opposite**, enter the gap and roof height relative to your floor. Leave height at zero for a clear view.
4. Press play or drag the timeline. Drag the room to orbit. Select **Sun map** and tap a spot to see when it gets sun. The dashed outline marks the current patch. The chart’s orange trace is lit floor area scaled to the daily peak.
5. Switch to **Year** to spot seasonal changes. Select a day and time, then return to **3D room**. Save a PNG or share a link. Custom coordinates are included in links.

![Year view plots local time horizontally and day of year vertically](year.png)

The annual plot uses black for night, grey for daylight without sun on the floor, orange through yellow for increasing sunlit area, and violet for times the opposite roof removes all floor sun. The plot uses local clock time. Repeated times display the later occurrence. Totals include both.

## What the estimates mean

The model assumes a centred vertical window, flat floor, rectangular room with 3 m walls, clear sky and a continuous parallel obstruction. A ray counts when it lands anywhere on the empty floor. The 3D furniture casts illustrative shadows only. A few centimetres of light can count towards the daily total. Use the map for a particular desk or plant location.

SunCalc supplies apparent solar altitude and azimuth. With relative bearing δ and altitude α, a point at depth z and lateral coordinate x projects to the window at x + z tan(δ) and height z tan(α) / cos(δ). Only above-horizon rays in front of the window are considered. The roof raises the effective sill to at least its relative height minus gap × tan(α) / cos(δ). The projected patch is clipped to the floor. Areas are evaluated at the selected instant. Durations use five-minute midpoint samples and the map raster samples about every 3.6 cm.

The simulation omits clouds, glass transmission, window recesses, balconies, trees, terrain, reflected light and other obstructions. It does not measure brightness, heat, energy use or regulatory compliance. Verify conditions on site.

## Run and test

The static version works from `docs/index.html`. Download the entire docs directory to use it offline. Use a recent browser with WebGL 2 for the room. The floor and year charts can run without WebGL. No accounts, API keys, analytics or location requests. Calculations run locally.

Use Node 24 and Chrome for development.

```sh
npm ci
npm test
```

Edit the root source files, run `npm run build` and commit the generated docs directory for GitHub Pages. Tests include projection geometry, independent area sampling, local clock changes, annual totals, the winter example and browser interactions. Run `node demo.js` with Chrome and FFmpeg to regenerate the MP4.

## Credits

[Sun Day by jackjackbits](https://github.com/jackjackbits/sunday) inspired the location-based solar tracking. Suncut is an independent implementation for architecture and apartment viewings. Solar positions by [SunCalc](https://github.com/mourner/suncalc), time zones by Luxon, scene by Three.js. Fonts are Manrope and IBM Plex Mono. [Bundled licenses](docs/NOTICE.txt) · [MIT](LICENSE)
