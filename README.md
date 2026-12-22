# HF Propagation for GNOME Shell

A live HF propagation dashboard in your GNOME top bar, for radio amateurs.
It brings together solar and geomagnetic indices, ionosonde measurements and a
local propagation model. From that it shows **which bands are open now**, **how
they will develop over the next 24 hours** and **when the best operating window
on each band is**. A second page lists the **CW contests** of the day with the
bands to use hour by hour and the exchange to send. Point at any value to see
what it means.

![Dark style](docs/screenshot-dark.png)

![Contests page](docs/screenshot-contests.png)

![Explanation of a value](docs/screenshot-tooltip.png)

<details>
<summary>Light style</summary>

![Light style](docs/screenshot-light.png)

</details>

## What it shows

| Section | Contents |
| --- | --- |
| **Top bar** | Antenna icon, overall condition dot, SFI and K index. MUF and the best band can be added in settings |
| **Summary** | Overall HF index (0–100) gauge, a plain-language headline (including radio blackouts, geomagnetic storms and proton events) and the best bands right now |
| **Solar & geomagnetic** | Solar flux, sunspot number (and effective SSN), Kp with a 24 h history and forecast chart, A index, GOES X-ray class with a 6 h sparkline, solar wind speed, Bz and proton flux, plus the NOAA R/S/G space-weather scales |
| **Ionosphere** | Local MUF (calibrated with nearby ionosondes), foF2/NVIS limit, D-layer absorption level, noise floor in S-units and the usable frequency window (LUF–MUF) across the HF spectrum |
| **Sun & grey line** | Dot-matrix world map with day/night, twilight shading, the grey line, the sub-solar point, your station and the ionosondes in use. Also sunrise, sunset, sun elevation and azimuth, and the next grey-line window with a countdown |
| **Band outlook** | 160 m – 6 m: the condition now, a 24-hour heat strip with day/night bar, the **best time window** per band and the expected noise floor |
| **N0NBH band groups** | N0NBH's day/night conditions and VHF phenomena (aurora, sporadic-E) for reference |
| **Contests** | The CW contest on the air now and the next one: what to send, what to call, the condition of each contest band, the best band hour by hour and a link to the rules. Below that every contest of the next 24 hours, and the bigger contests coming up with an estimate of their bands. A one-line summary is shown on the propagation page |
| **Explanations** | Point at a value in the top bar or the dashboard, or move to it with the Tab key: what it is, what its levels mean for the bands and which level applies now |

## How conditions are calculated

The band outlook combines several inputs:

* **MUF / foF2:** an empirical F2 model driven by the effective sunspot number
  (derived from SFI). It accounts for solar zenith angle, the slow post-sunset
  decay, season (winter anomaly), latitude and geomagnetic storms. It is
  calibrated in real time against the nearest ionosondes (KC2G/GIRO) within
  2500 km.
* **Absorption:** D-layer absorption from zenith angle and solar activity, plus
  X-ray flare absorption (NOAA D-RAP relation), polar cap absorption during
  proton events and auroral absorption during storms.
* **Noise:** ITU-R P.372 man-made noise for your chosen environment, plus
  galactic, atmospheric and geomagnetic noise.
* **Sporadic-E and aurora:** seasonal and diurnal Es climatology, boosted by
  N0NBH's live VHF reports.
* **N0NBH band groups:** blended in as a reference.

Each band receives a score for each hour. The *best window* is the
highest-scoring contiguous block of hours in the next 24 hours.

It is a forecast tool, not a ray tracer. Use it to decide *when* and *where* to
listen, then trust your receiver.

## Contests

The extension has a built-in list of 23 CW contests, from the weekly CWT, SST,
MST and AWT to CQ WW, with their schedule and exchange. It works without a
connection.

**Settings → Contests → Load the calendar** adds the
[WA7BNM Contest Calendar](https://www.contestcalendar.com/). It is off by
default. When it is on, your computer loads the calendar's public iCalendar feed
every two days, for your personal use as its
[terms](https://www.contestcalendar.com/terms.php) allow. The calendar corrects
the dates of the built-in contests. It also adds other contests, but only those
with a name that says they are for CW, because the feed has no modes, bands or
exchanges. For these the page says "see rules".

**Bands.** For every hour of a contest the page takes the contest band with the
highest score in the band outlook. It suggests a change of band only when that
is worth it over the following hours, so you get a plan such as *15m 11–17, 20m
17–23* and not a new band every hour. For contests of more than a day the plan
covers the first 24 hours. For contests after the next 24 hours it is an
estimate: it uses today's solar flux, and quiet conditions after the end of
NOAA's Kp forecast.

**Exchange.** It is filled in from the settings. Values that are still missing
are shown in brackets, such as `599 [CQ ZONE]`. Always check the rules before a
contest: sponsors change dates and exchanges.

## Installation

Requires GNOME Shell 46 – 51 (tested on 46, 50 and 51).

```bash
git clone https://github.com/mashu/hf-propagation.git
cd hf-propagation
./install.sh
```

This is a GNOME Shell extension, not an application, so there is nothing to
launch: it appears as an antenna icon in the top bar. GNOME Shell only discovers
new extensions at login, so after the first install **log out and back in**. The
extension then starts by itself.

If the icon is missing, run `./install.sh --status` to see why. You can also
switch the extension on in the Extensions app or with
`gnome-extensions enable hf-propagation@mashu.github.io`.

To build a zip for `gnome-extensions install` run `./install.sh --pack`. To
remove the extension run `./install.sh --uninstall`.

### Publishing on extensions.gnome.org

Upload the zip created by `./install.sh --pack`, never a zip of the
repository folder. The packed zip contains only the files GNOME Shell loads
(`extension.js`, `prefs.js`, `metadata.json`, the stylesheets, `lib/`,
`icons/` and the schema XML), as the review guidelines require. It leaves out
the install script, README, screenshots and compiled schemas.

## Settings

Open the settings from the gear button in the dashboard, or with
`gnome-extensions prefs hf-propagation@mashu.github.io`:

* **Your station:** enter your callsign and press the check mark. The prefix
  gives the country and the CQ and ITU zone. HamDB (licence data, mainly of the
  United States) and PSK Reporter (stations heard in the last week) can give the
  grid locator, name and state. What you have typed yourself stays as it is,
  except that a new callsign replaces the country and the zones.
* **Station location:** automatic (from the time zone), a Maidenhead locator
  or latitude/longitude. Set your locator for accurate local MUF, sun and grey
  line results.
* **Noise environment:** quiet rural, rural, residential or city.
* **Top bar:** position and which values to show.
* **Data:** refresh interval, ionosonde calibration and UTC/local time.
* **Contests:** show or hide the contests, load the WA7BNM Contest Calendar, and
  the name, zones and other values used in exchanges.

**Privacy.** The settings are stored on your computer. Only your callsign is
sent anywhere: to HamDB and PSK Reporter, when you apply it or press *Look Up*.

## Data sources

* [N0NBH / HamQSL](https://www.hamqsl.com/solar.html): solar indices,
  band group conditions and VHF phenomena
* [NOAA SWPC](https://www.swpc.noaa.gov/): Kp (now, history and forecast),
  GOES X-ray flux and the space weather scales
* [KC2G](https://prop.kc2g.com/): real-time ionosonde MUF and foF2
* [WA7BNM Contest Calendar](https://www.contestcalendar.com/): dates of
  contests, only if you turn it on
* [HamDB](https://hamdb.org/) and [PSK Reporter](https://pskreporter.info/):
  grid locator, name and state for your callsign, only when you look it up
* [AD1C Country Files](https://www.country-files.com/): countries and zones of
  callsign prefixes (`lib/prefixdata.js`, MIT licence)
* [Natural Earth](https://www.naturalearthdata.com/): coastlines for the
  world map (public domain)

Data is refreshed every 15 minutes by default, the contest calendar every two
days. The last good data is cached so the dashboard is filled straight away
after login.

## Troubleshooting

```bash
./install.sh --status                                      # what GNOME Shell has loaded
gnome-extensions info hf-propagation@mashu.github.io      # State should be ACTIVE, Version 2.2 (4)
journalctl -f -o cat /usr/bin/gnome-shell | grep 'HF Propagation'
```

* **"Incompatible with the current version of GNOME" / OUT OF DATE:** GNOME
  Shell is still running an older copy, read at your last login. Run
  `./install.sh`, then log out and back in. Note that the version that matters
  is the `gnome-shell` package (`gnome-shell --version`), not `gnome-session`.
  During distribution upgrades these can differ (e.g. session 51 with shell 50).
* **Nothing changes after updating:** log out and back in, because GNOME Shell
  caches loaded extension code.

## Development

The code that does not need GNOME Shell has tests:

```bash
gjs -m tests/contests.js
gjs -m tests/station.js
```

The contests are listed in `lib/contestdata.js` and the explanations of the
values in `lib/explain.js`. `tools/make-prefixdata.js` makes the prefix table
from a new `cty.dat`.

## Changes in 2.2

* Explanations for every value in the dashboard and the top bar.
* The callsign fills in the country, zones, grid locator, name and state.
* Contests show the best band hour by hour, also for the bigger contests of the
  coming weeks.
* The WA7BNM Contest Calendar is loaded straight from its iCalendar feed, and
  only if you turn it on. It no longer needs the data file of CW Contest Radar.
* The location settings show the position that is in use.
* Corrected the date of the YOTA Contest in December 2026.

## Changes in 2.1

* New contests page, ported from CW Contest Radar and combined with the band
  outlook.
* `install.sh` makes the extension start at the next login after a first
  install. Before, it stayed off until it was enabled by hand.
* Fixed unreadable text after switching from the dark to the light style.

## Changes in 2.0

* Fixed loading on GNOME Shell 49 – 51. `St.BoxLayout` no longer has a
  `vertical` property, and the metadata only listed GNOME 45 – 48.
* Ported to the `Extension` base class. Proper cleanup on disable, and no
  async `disable()`, as GNOME 51 requires.
* New dashboard UI with light and dark styles, custom-drawn charts and a world
  map.
* New features: local MUF with ionosonde calibration, absorption, noise floor,
  sun and grey line, 24 h band outlook with best windows, NOAA scales, Kp
  forecast, X-ray history, settings.

## License

Copyright © 2025 Mateusz Kaduk.

HF Propagation is free software: you can redistribute it and/or modify it
under the terms of the GNU General Public License as published by the Free
Software Foundation, either version 3 of the License, or (at your option) any
later version. See [LICENSE](LICENSE) for the full text.

The world map's coastlines are derived from [Natural Earth](https://www.naturalearthdata.com/)
data, which is in the public domain.
