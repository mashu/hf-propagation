// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// Fills in the station settings from a callsign.
//
// Values that the user has typed stay as they are, except for the country and
// the zones: they would be wrong for another callsign. Values that were filled
// in for the previous callsign go away with it, so a typing error in the
// callsign leaves nothing behind.

import {callRegion} from './contests.js';

const LABELS = {'station-name': 'name', 'station-region': 'state'};

export class StationFiller {
    /**
     * @param {Gio.Settings} settings - extension settings
     */
    constructor(settings) {
        this._settings = settings;
        this._filled = new Map();
    }

    _get(key) {
        return this._settings.get_string(key).trim();
    }

    _fill(key, value) {
        this._settings.set_string(key, value);
        this._filled.set(key, value);
    }

    // Remove what was filled in, unless the user has changed it since.
    _clear() {
        for (const [key, value] of this._filled) {
            if (this._get(key) !== value)
                continue;
            this._settings.set_string(key, '');
            if (key === 'locator' && this._get('location-source') === 'locator')
                this._settings.set_string('location-source', 'auto');
        }
        this._filled.clear();
    }

    /**
     * @param {string} call - upper case callsign, or '' for none
     * @param {object|null} info - from lookupCallsign()
     */
    setCallsign(call, info) {
        const previous = this._get('station-callsign').toUpperCase();
        const changed = previous !== call;
        if (changed) {
            this._clear();
            if (callRegion(previous) !== callRegion(call))
                this._settings.set_string('station-region', '');
        }
        this._settings.set_string('station-callsign', call);
        for (const [key, value] of [
            ['station-country', info?.prefix],
            ['station-cq-zone', info?.cqZone],
            ['station-itu-zone', info?.ituZone],
            ['station-region', info?.region],
        ]) {
            if (value && (changed || !this._get(key)))
                this._fill(key, String(value));
        }
    }

    /**
     * @param {object} found - from lookupStation()
     * @returns {string} what was found and what became of it, '' for nothing
     */
    addStation(found) {
        const parts = [];
        let kept = '';
        if (found.locator) {
            parts.push(`grid ${found.locator} from ${found.source}`);
            const own = this._get('locator');
            const [a, b] = [own.toLowerCase(), found.locator.toLowerCase()];
            const source = this._get('location-source');
            if (source === 'auto' || (source === 'locator' && b.startsWith(a) && a !== b)) {
                this._fill('locator', found.locator);
                this._settings.set_string('location-source', 'locator');
            } else if (source === 'coordinates') {
                kept = 'Your own coordinates stay in use.';
            } else if (!a.startsWith(b)) {
                kept = `Your own locator ${own} stays in use.`;
            }
        }
        for (const [key, value] of [['station-name', found.name], ['station-region', found.region]]) {
            if (value && !this._get(key)) {
                this._fill(key, value);
                parts.push(`${LABELS[key]} ${value}`);
            }
        }
        return parts.length > 0 ? [`Found ${parts.join(', ')}.`, kept].filter(t => t).join(' ') : '';
    }
}
