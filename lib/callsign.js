// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// What a callsign tells about a station: its country, continent and zones,
// and the province of Canadian stations. Works offline.

import {PREFIXES} from './prefixdata.js';

export const CONTINENTS = {
    AF: 'Africa',
    AN: 'Antarctica',
    AS: 'Asia',
    EU: 'Europe',
    NA: 'North America',
    OC: 'Oceania',
    SA: 'South America',
};

const PROVINCES = {
    VE1: 'NS', VE2: 'QC', VE3: 'ON', VE4: 'MB', VE5: 'SK', VE6: 'AB', VE7: 'BC', VE8: 'NT', VE9: 'NB',
    VO1: 'NL', VO2: 'NL', VY0: 'NU', VY1: 'YT', VY2: 'PE',
};

let table = null;

// "A[AB]1" → AA1, AB1
function expand(text) {
    const m = /^(.*)\[(.+)\](.*)$/.exec(text);
    return m ? [...m[2]].map(letter => m[1] + letter + m[3]) : [text];
}

function prefixTable() {
    if (table)
        return table;
    table = new Map();
    for (const line of PREFIXES.trim().split('\n')) {
        const [prefix, country, continent, ...groups] = line.split('|');
        for (const group of groups) {
            const [zones, ...prefixes] = group.split(' ');
            const [cqZone, ituZone] = zones.split('/');
            const entry = {prefix, country, continent, cqZone, ituZone};
            for (const p of prefixes.flatMap(expand))
                table.set(p, entry);
        }
    }
    return table;
}

/**
 * @param {string} call - callsign, e.g. "sp1abc" or "DL/SP1ABC/P"
 * @returns {boolean} whether it looks like a complete callsign
 */
export function isCallsign(call) {
    const main = (call ?? '').trim().toUpperCase().split('/').reduce((a, b) => b.length > a.length ? b : a, '');
    return /^[A-Z0-9]{1,3}\d[A-Z0-9]*[A-Z]$/.test(main);
}

/**
 * The part of a callsign that tells where the station is.
 *
 * @param {string} call - upper case callsign
 * @returns {string|null} null at sea or in the air
 */
function locatingPart(call) {
    const parts = call.split('/').filter(p => p);
    if (parts.slice(1).some(p => ['MM', 'AM'].includes(p)))
        return null;
    const main = parts.reduce((a, b) => b.length > a.length ? b : a, '');
    // DL/SP1ABC and SP1ABC/DL are in Germany, SP1ABC/P and SP1ABC/QRP at home.
    const abroad = parts.find(p => p !== main && p.length > 1 && /[A-Z]/.test(p) &&
        !['QRP', 'QRPP', 'LH', 'LGT', 'FF', 'YL'].includes(p));
    if (abroad)
        return abroad;
    // W1ABC/6 is in the sixth call area.
    const area = parts.find(p => p !== main && /^\d$/.test(p));
    return area ? main.replace(/^([A-Z]+|\d[A-Z]+)\d/, `$1${area}`) : main;
}

/**
 * @param {string} call - callsign
 * @returns {{prefix: string, country: string, continent: string, cqZone: string,
 *   ituZone: string, region: string|null}|null} null if the prefix is not known
 */
export function lookupCallsign(call) {
    const part = locatingPart((call ?? '').trim().toUpperCase());
    if (!part)
        return null;
    const prefixes = prefixTable();
    // Guantanamo Bay has KG4 with two letters, all others are in the United States.
    const key = /^KG4([A-Z]|[A-Z]{3})$/.test(part) ? `KA4${part.slice(3)}` : part;
    for (let length = key.length; length > 0; length--) {
        const entry = prefixes.get(key.slice(0, length));
        if (entry) {
            const area = /^V([AEOY])(\d)/.exec(part);
            const province = area ? PROVINCES[`V${area[1] === 'A' ? 'E' : area[1]}${area[2]}`] : null;
            return {...entry, region: entry.prefix === 'VE' ? province ?? null : null};
        }
    }
    return null;
}
