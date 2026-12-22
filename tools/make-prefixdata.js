// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// Writes lib/prefixdata.js from the country file of AD1C. To update the table,
// download cty.dat from https://www.country-files.com/ and run:
//
//   gjs -m tools/make-prefixdata.js cty.dat > lib/prefixdata.js

import Gio from 'gi://Gio';
import System from 'system';

const [, contents] = Gio.File.new_for_commandline_arg(System.programArgs[0]).load_contents(null);
const text = new TextDecoder().decode(contents);
const version = /=VER(\d{4})(\d\d)(\d\d)/.exec(text).slice(1).join('-');

const lines = [];
for (const record of text.split(';')) {
    const fields = record.trim().split(':').map(f => f.trim());
    if (fields.length < 9)
        continue;
    const [name, cq, itu, continent] = fields;
    const main = fields[7];
    // "*" marks entities that only count for some contests. They are parts of
    // a DXCC entity that is listed as well.
    if (main.startsWith('*'))
        continue;

    // Prefixes grouped by zone. Single callsigns ("=SP0ABC") are left out:
    // they are mostly past expeditions and special events.
    const groups = new Map();
    for (const alias of fields[8].replace(/\s+/g, '').split(',')) {
        const m = /^([A-Z0-9/]+)(?:\((\d+)\))?(?:\[(\d+)\])?/.exec(alias);
        if (!m)
            continue;
        const zones = `${parseInt(m[2] ?? cq)}/${parseInt(m[3] ?? itu)}`;
        groups.set(zones, [...groups.get(zones) ?? [], m[1]]);
    }

    // AA0 AB0 AC0 … → A[ABC…]0, to keep the United States short
    for (const [zones, prefixes] of groups) {
        const families = new Map();
        for (const p of prefixes) {
            const key = p.length > 2 && !p.includes('/') ? `${p[0]}?${p.slice(2)}` : p;
            families.set(key, (families.get(key) ?? '') + p[1]);
        }
        groups.set(zones, [...families].map(([key, letters]) => key.includes('?')
            ? key.replace('?', letters.length > 1 ? `[${letters}]` : letters)
            : key).join(' '));
    }
    lines.push(`${main}|${name}|${continent}|${[...groups].map(([zones, p]) => `${zones} ${p}`).join('|')}`);
}

print(`// SPDX-FileCopyrightText: 1994-2024 Jim Reisert AD1C
// SPDX-License-Identifier: MIT

// Callsign prefixes with their country, continent, CQ zone and ITU zone.
// Written by tools/make-prefixdata.js, do not edit.
//
// Source: country file cty.dat of ${version} by Jim Reisert AD1C,
// https://www.country-files.com/
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

// main prefix | country | continent | CQ zone/ITU zone prefixes… | more zones…
// "A[AB]1" stands for AA1 and AB1.
export const PREFIXES = \`
${lines.join('\n')}
\`;`);
