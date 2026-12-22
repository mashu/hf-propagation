// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// Looks up the grid locator and name of a station. Only the settings window
// uses this, when the user applies a callsign or presses the button.
//
//  * HamDB has the public licence data of some countries, such as the
//    United States.
//  * PSK Reporter knows the locator of stations that were heard, or reported
//    others, in the last days. Most of them use digital modes or a skimmer.

import {isValidLocator} from './geo.js';

const DAYS = 7;

const URLS = {
    hamdb: call => `https://api.hamdb.org/v1/${encodeURIComponent(call)}/json/gnome-shell-hf-propagation`,
    pskreporter: call => 'https://retrieve.pskreporter.info/query' +
        `?callsign=${encodeURIComponent(call)}&flowStartSeconds=-${DAYS * 86400}&rronly=1&rptlimit=200`,
};

function normalizeLocator(text) {
    const locator = (text ?? '').trim().slice(0, 6);
    return locator.length >= 4 && isValidLocator(locator)
        ? locator.slice(0, 4).toUpperCase() + locator.slice(4).toLowerCase()
        : null;
}

// JOHN → John, MARY ANN → Mary
function firstName(text) {
    const name = (text ?? '').trim().split(/\s+/)[0];
    return /^\p{L}{2,}$/u.test(name) ? name[0].toUpperCase() + name.slice(1).toLowerCase() : null;
}

/**
 * @param {object} json - answer of the HamDB API
 * @param {string} call - upper case callsign
 * @returns {{locator: string|null, name: string|null, region: string|null}|null} null if not listed
 */
export function parseHamDB(json, call) {
    const entry = json?.hamdb?.callsign;
    if (entry?.call?.toUpperCase() !== call)
        return null;
    const region = (entry.state ?? '').trim().toUpperCase();
    return {
        locator: normalizeLocator(entry.grid),
        name: firstName(entry.fname),
        region: /^[A-Z]{2}$/.test(region) ? region : null,
    };
}

/**
 * The locator that most reports give for a station, the most exact one if
 * several agree.
 *
 * @param {string} xml - answer of PSK Reporter
 * @param {string} call - upper case callsign
 * @returns {string|null}
 */
export function parsePskReporter(xml, call) {
    if (!/<receptionReports/i.test(xml))
        throw new Error('Unexpected PSK Reporter response');
    const counts = new Map();
    for (const [report] of xml.matchAll(/<receptionReport\s[^>]*>/gi)) {
        const attribute = name => new RegExp(`\\s${name}="([^"]*)"`, 'i').exec(report)?.[1];
        for (const side of ['sender', 'receiver']) {
            const locator = normalizeLocator(attribute(`${side}Locator`));
            if (locator && attribute(`${side}Callsign`)?.toUpperCase() === call)
                counts.set(locator, (counts.get(locator) ?? 0) + 1);
        }
    }
    const squares = new Map();
    for (const [locator, count] of counts) {
        const square = locator.slice(0, 4);
        squares.set(square, (squares.get(square) ?? 0) + count);
    }
    const largest = map => [...map].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const square = largest(squares);
    const exact = [...counts].filter(([locator]) => locator.length === 6 && locator.startsWith(square));
    return exact.length > 0 ? largest(exact) : square;
}

/**
 * @param {object} fetcher - Fetcher of data.js
 * @param {string} callsign - e.g. "SP1ABC"
 * @returns {Promise<{locator: string|null, source: string|null, name: string|null,
 *   region: string|null, failed: string[]}>} what is known, and the services that did not answer
 */
export async function lookupStation(fetcher, callsign) {
    const call = callsign.trim().toUpperCase();
    const [hamdb, psk] = await Promise.allSettled([
        fetcher.fetchJson(URLS.hamdb(call)).then(json => parseHamDB(json, call)),
        fetcher.fetchText(URLS.pskreporter(call)).then(xml => parsePskReporter(xml, call)),
    ]);
    // The station's own report is better than the address on its licence.
    const locators = [
        [psk.value, 'PSK Reporter'],
        [hamdb.value?.locator, 'HamDB'],
    ].filter(([locator]) => locator).sort((a, b) => b[0].length - a[0].length);
    return {
        locator: locators[0]?.[0] ?? null,
        source: locators[0]?.[1] ?? null,
        name: hamdb.value?.name ?? null,
        region: hamdb.value?.region ?? null,
        failed: [[hamdb, 'HamDB'], [psk, 'PSK Reporter']]
            .filter(([result]) => result.status === 'rejected').map(([, name]) => name),
    };
}
