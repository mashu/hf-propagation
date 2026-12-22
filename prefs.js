// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// Preferences window for the HF Propagation extension.

import Adw from 'gi://Adw';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import * as Geo from './lib/geo.js';
import {StationFiller} from './lib/autofill.js';
import {CONTINENTS, isCallsign, lookupCallsign} from './lib/callsign.js';
import {lookupStation} from './lib/callbook.js';
import {Fetcher} from './lib/data.js';

const LOCATION_SOURCES = [
    ['auto', 'Automatic (time zone)'],
    ['locator', 'Maidenhead locator'],
    ['coordinates', 'Latitude / longitude'],
];

const NOISE_ENVIRONMENTS = [
    ['quiet', 'Quiet rural'],
    ['rural', 'Rural'],
    ['residential', 'Residential'],
    ['city', 'City'],
];

const PANEL_POSITIONS = [
    ['left', 'Left'],
    ['center', 'Center'],
    ['right', 'Right'],
];

function comboRow(settings, handlers, key, title, subtitle, choices) {
    const row = new Adw.ComboRow({
        title,
        subtitle,
        model: Gtk.StringList.new(choices.map(c => c[1])),
    });
    const sync = () => {
        const idx = choices.findIndex(c => c[0] === settings.get_string(key));
        row.selected = Math.max(0, idx);
    };
    sync();
    row.connect('notify::selected', () => {
        const value = choices[row.selected]?.[0];
        if (value && value !== settings.get_string(key))
            settings.set_string(key, value);
    });
    handlers.push(settings.connect(`changed::${key}`, sync));
    return row;
}

function switchRow(settings, key, title, subtitle = '') {
    const row = new Adw.SwitchRow({title, subtitle});
    settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

function spinRow(settings, key, title, subtitle, lower, upper, step, digits) {
    const row = new Adw.SpinRow({
        title,
        subtitle,
        digits,
        adjustment: new Gtk.Adjustment({lower, upper, step_increment: step, page_increment: step * 10}),
    });
    settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

function entryRow(settings, key, title) {
    const row = new Adw.EntryRow({title});
    settings.bind(key, row, 'text', Gio.SettingsBindFlags.DEFAULT);
    return row;
}

function linkRow(title, subtitle, uri) {
    const row = new Adw.ActionRow({title, subtitle, activatable: true});
    row.add_suffix(new Gtk.Image({icon_name: 'adw-external-link-symbolic'}));
    row.connect('activated', () => {
        new Gtk.UriLauncher({uri}).launch(row.get_root(), null, null);
    });
    return row;
}

export default class HFPropagationPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const handlers = [];
        const fetcher = new Fetcher();
        let closed = false;
        window.connect('close-request', () => {
            closed = true;
            handlers.forEach(id => settings.disconnect(id));
            handlers.length = 0;
            fetcher.destroy();
        });
        window.set_default_size(660, 780);
        window.search_enabled = true;

        // ── General ──────────────────────────────────────────────────────
        const page = new Adw.PreferencesPage({
            title: 'General',
            icon_name: 'preferences-system-symbolic',
        });
        window.add(page);

        const identity = new Adw.PreferencesGroup({
            title: 'Your Station',
            description: 'Your callsign fills in the country, the zones and, if HamDB or PSK Reporter know ' +
                'your station, the grid locator and name. The callsign is sent to these two services.',
        });
        page.add(identity);

        const callRow = new Adw.EntryRow({
            title: 'Callsign',
            text: settings.get_string('station-callsign'),
            show_apply_button: true,
            input_hints: Gtk.InputHints.UPPERCASE_CHARS | Gtk.InputHints.NO_SPELLCHECK,
        });
        identity.add(callRow);

        const callInfo = new Adw.ActionRow({title: 'Enter your callsign'});
        callInfo.add_prefix(new Gtk.Image({icon_name: 'avatar-default-symbolic'}));
        const callButton = new Gtk.Button({
            label: 'Look Up',
            valign: Gtk.Align.CENTER,
            tooltip_text: 'Fill in empty fields and look for the grid locator again',
        });
        callInfo.add_suffix(callButton);
        identity.add(callInfo);

        const filler = new StationFiller(settings);
        const showCallsign = (call, detail) => {
            const info = call ? lookupCallsign(call) : null;
            callButton.sensitive = isCallsign(call);
            if (!call) {
                callInfo.title = 'Enter your callsign';
                callInfo.subtitle = '';
                return;
            }
            callInfo.title = info
                ? GLib.markup_escape_text(`${info.country} · ${CONTINENTS[info.continent]}`, -1)
                : 'Unknown prefix';
            callInfo.subtitle = GLib.markup_escape_text([
                info ? `CQ zone ${info.cqZone} · ITU zone ${info.ituZone}` : 'Enter the zones on the Contests page',
                detail,
            ].filter(t => t).join('\n'), -1);
        };

        const lookUp = async () => {
            const call = callRow.text.trim().toUpperCase();
            if (!isCallsign(call)) {
                callRow.add_css_class('error');
                return;
            }
            if (callRow.text !== call) {
                callRow.text = call;
                callRow.set_position(-1);
                // This was no edit by the user, so there is nothing to apply.
                callRow.show_apply_button = false;
                callRow.show_apply_button = true;
            }
            filler.setCallsign(call, lookupCallsign(call));
            showCallsign(call, 'Looking for the grid locator…');
            callButton.sensitive = false;

            const found = await lookupStation(fetcher, call);
            // Closed, or another callsign was entered in the meantime
            if (closed || settings.get_string('station-callsign') !== call)
                return;
            const detail = [filler.addStation(found)];
            if (!found.locator) {
                detail.push(found.failed.length > 0
                    ? `No answer from ${found.failed.join(' and ')}. Enter your grid locator below.`
                    : 'No grid locator found. Enter it below.');
            }
            showCallsign(call, detail.filter(t => t).join(' '));
        };
        callRow.connect('changed', () => callRow.remove_css_class('error'));
        callRow.connect('apply', () => {
            if (callRow.text.trim()) {
                lookUp().catch(logError);
            } else {
                filler.setCallsign('', null);
                showCallsign('');
            }
        });
        callButton.connect('clicked', () => lookUp().catch(logError));
        showCallsign(settings.get_string('station-callsign').trim().toUpperCase());

        const location = new Adw.PreferencesGroup({
            title: 'Station Location',
            description: 'Used for the local MUF, absorption, noise, sun and grey line calculations.',
        });
        page.add(location);

        location.add(comboRow(settings, handlers, 'location-source', 'Location source', '', LOCATION_SOURCES));

        const locatorRow = new Adw.EntryRow({
            title: 'Grid locator',
            text: settings.get_string('locator'),
            show_apply_button: false,
        });
        // Rows that are not in use show the current position. They must not
        // write it to the settings.
        let showing = false;
        locatorRow.connect('changed', () => {
            if (showing)
                return;
            const text = locatorRow.text.trim();
            if (text === '' || Geo.isValidLocator(text)) {
                locatorRow.remove_css_class('error');
                if (text !== settings.get_string('locator'))
                    settings.set_string('locator', text);
            } else {
                locatorRow.add_css_class('error');
            }
        });
        location.add(locatorRow);

        const coordinateRow = (key, title, subtitle, limit) => {
            const row = new Adw.SpinRow({
                title,
                subtitle,
                digits: 4,
                adjustment: new Gtk.Adjustment({lower: -limit, upper: limit, step_increment: 0.01, page_increment: 0.1}),
                value: settings.get_double(key),
            });
            row.connect('notify::value', () => {
                if (!showing)
                    settings.set_double(key, row.value);
            });
            location.add(row);
            return row;
        };
        const latRow = coordinateRow('latitude', 'Latitude', 'Degrees, north positive', 90);
        const lonRow = coordinateRow('longitude', 'Longitude', 'Degrees, east positive', 180);

        const resolvedRow = new Adw.ActionRow({title: 'Current position', subtitle: '…'});
        resolvedRow.add_prefix(new Gtk.Image({icon_name: 'find-location-symbolic'}));
        location.add(resolvedRow);

        let position = null;
        let update = 0;
        const updateLocation = async () => {
            const current = ++update;
            const source = settings.get_string('location-source');
            locatorRow.sensitive = source === 'locator';
            latRow.sensitive = source === 'coordinates';
            lonRow.sensitive = source === 'coordinates';

            let pos = null, label = '';
            if (source === 'locator') {
                pos = Geo.locatorToLatLon(settings.get_string('locator'));
                label = pos ? 'from locator' : 'enter a valid locator, e.g. JO62qm';
            } else if (source === 'coordinates') {
                pos = {lat: settings.get_double('latitude'), lon: settings.get_double('longitude')};
                label = 'from coordinates';
            }
            if (!pos) {
                try {
                    const tz = await Geo.locationFromTimeZone();
                    pos = tz;
                    label = `${source === 'auto' ? '' : 'fallback: '}${tz.label} (time zone)`;
                } catch {
                    label = 'unknown';
                }
                // The window was closed, or a newer update has started.
                if (closed || current !== update)
                    return;
            }
            position = pos;
            if (pos) {
                showing = true;
                const locator = source === 'locator'
                    ? settings.get_string('locator')
                    : Geo.latLonToLocator(pos.lat, pos.lon, 6);
                // Do not disturb what is being typed.
                if (source !== 'locator' || Geo.isValidLocator(locator)) {
                    if (locatorRow.text.trim() !== locator)
                        locatorRow.text = locator;
                    locatorRow.remove_css_class('error');
                }
                latRow.value = pos.lat;
                lonRow.value = pos.lon;
                showing = false;
                const ns = pos.lat >= 0 ? 'N' : 'S';
                const ew = pos.lon >= 0 ? 'E' : 'W';
                resolvedRow.subtitle = `${Geo.latLonToLocator(pos.lat, pos.lon, 6)} · ` +
                    `${Math.abs(pos.lat).toFixed(2)}°${ns} ${Math.abs(pos.lon).toFixed(2)}°${ew} · ${label}`;
            } else {
                resolvedRow.subtitle = label;
            }
        };
        // Start from the current position when the source changes.
        handlers.push(settings.connect('changed::location-source', () => {
            if (!position)
                return;
            const source = settings.get_string('location-source');
            if (source === 'locator' && !settings.get_string('locator'))
                settings.set_string('locator', Geo.latLonToLocator(position.lat, position.lon, 6));
            if (source === 'coordinates' && !settings.get_double('latitude') && !settings.get_double('longitude')) {
                const {lat, lon} = position;
                settings.set_double('latitude', lat);
                settings.set_double('longitude', lon);
            }
        }));
        for (const key of ['location-source', 'locator', 'latitude', 'longitude'])
            handlers.push(settings.connect(`changed::${key}`, () => updateLocation().catch(logError)));
        updateLocation().catch(logError);

        const station = new Adw.PreferencesGroup({
            title: 'Station Environment',
        });
        page.add(station);
        station.add(comboRow(settings, handlers, 'noise-environment', 'Noise environment',
            'Man-made noise level (ITU-R P.372) used for the noise floor estimate', NOISE_ENVIRONMENTS));

        const panel = new Adw.PreferencesGroup({
            title: 'Top Bar',
        });
        page.add(panel);
        panel.add(comboRow(settings, handlers, 'panel-position', 'Position', '', PANEL_POSITIONS));
        panel.add(switchRow(settings, 'panel-show-status-dot', 'Condition dot', 'Coloured dot with the overall HF condition'));
        panel.add(switchRow(settings, 'panel-show-sfi', 'Solar flux (SFI)'));
        panel.add(switchRow(settings, 'panel-show-kp', 'Kp index'));
        panel.add(switchRow(settings, 'panel-show-muf', 'Local MUF'));
        panel.add(switchRow(settings, 'panel-show-best-band', 'Best band now'));

        const data = new Adw.PreferencesGroup({
            title: 'Data',
        });
        page.add(data);
        data.add(spinRow(settings, 'refresh-interval', 'Refresh interval', 'Minutes between downloads', 5, 180, 5, 0));
        data.add(switchRow(settings, 'use-ionosondes', 'Ionosonde calibration',
            'Calibrate the local MUF with nearby ionosondes (KC2G / GIRO)'));
        data.add(switchRow(settings, 'use-utc', 'Show times in UTC', 'Otherwise local time is used'));

        // ── Contests ─────────────────────────────────────────────────────
        const contests = new Adw.PreferencesPage({
            title: 'Contests',
            icon_name: 'x-office-calendar-symbolic',
        });
        window.add(contests);

        const contestView = new Adw.PreferencesGroup();
        contests.add(contestView);
        contestView.add(switchRow(settings, 'show-contests', 'Show CW contests',
            'Contests page in the dashboard, with the bands that should be open for each contest'));

        const calendar = new Adw.PreferencesGroup({
            title: 'WA7BNM Contest Calendar',
            description: 'Without it, the dates of the best known CW contests come from schedules in this extension.',
        });
        contests.add(calendar);
        calendar.add(switchRow(settings, 'use-contest-calendar', 'Load the calendar',
            'For your personal use. Corrects the dates and adds more CW contests. ' +
            'Loads the public calendar feed (0.6 MB) every two days.'));
        calendar.add(linkRow('WA7BNM Contest Calendar', 'All contests, and the terms of use', 'https://www.contestcalendar.com/'));
        settings.bind('show-contests', calendar, 'sensitive', Gio.SettingsBindFlags.GET);

        const exchange = new Adw.PreferencesGroup({
            title: 'Contest Exchange',
            description: 'Fills in what you send. The callsign and the grid locator are on the General page. ' +
                'These values are only stored on this computer.',
        });
        contests.add(exchange);
        settings.bind('show-contests', exchange, 'sensitive', Gio.SettingsBindFlags.GET);
        for (const [key, title] of [
            ['name', 'Name'],
            ['region', 'State or province'],
            ['country', 'Country (callsign prefix if empty)'],
            ['cq-zone', 'CQ zone'],
            ['itu-zone', 'ITU zone'],
            ['power', 'Power in watts'],
            ['age', 'Age'],
            ['licensed', 'Year first licensed (two digits)'],
        ])
            exchange.add(entryRow(settings, `station-${key}`, title));

        // ── About ────────────────────────────────────────────────────────
        const about = new Adw.PreferencesPage({
            title: 'About',
            icon_name: 'help-about-symbolic',
        });
        window.add(about);

        const info = new Adw.PreferencesGroup({
            title: 'HF Propagation',
            description: `Version ${this.metadata['version-name'] ?? this.metadata.version}. ` +
                'Band conditions combine N0NBH\'s calculated conditions with a local ' +
                'ionospheric model (MUF, D-layer and flare absorption, ITU-R P.372 noise, ' +
                'sporadic-E climatology), calibrated against nearby ionosondes.',
        });
        about.add(info);

        const sources = new Adw.PreferencesGroup({title: 'Data Sources'});
        about.add(sources);
        sources.add(linkRow('N0NBH / HamQSL', 'Solar indices and band group conditions', 'https://www.hamqsl.com/solar.html'));
        sources.add(linkRow('NOAA SWPC', 'Kp, X-ray flux and space weather scales', 'https://www.swpc.noaa.gov/'));
        sources.add(linkRow('KC2G', 'Real-time ionosonde MUF and foF2', 'https://prop.kc2g.com/'));
        sources.add(linkRow('HamDB', 'Name and grid locator for your callsign', 'https://hamdb.org/'));
        sources.add(linkRow('PSK Reporter', 'Grid locator for your callsign', 'https://pskreporter.info/'));
        sources.add(linkRow('AD1C Country Files', 'Countries and zones of callsign prefixes', 'https://www.country-files.com/'));
        sources.add(linkRow('Natural Earth', 'Coastlines for the world map (public domain)', 'https://www.naturalearthdata.com/'));
        sources.add(linkRow('Project page', this.metadata.url, this.metadata.url));
    }
}
