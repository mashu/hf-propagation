// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// Tests for the callsign lookup and the explanations of the values.
// Run from the repository with:
//
//   gjs -m tests/station.js

import System from 'system';

import {StationFiller} from '../lib/autofill.js';
import * as Callbook from '../lib/callbook.js';
import * as Callsign from '../lib/callsign.js';
import * as Explain from '../lib/explain.js';

let failures = 0;

function equal(name, got, want) {
    const [g, w] = [JSON.stringify(got), JSON.stringify(want)];
    if (g === w)
        return;
    failures++;
    printerr(`FAILED ${name}\n  got  ${g}\n  want ${w}`);
}

/* Callsigns */

const known = call => {
    const s = Callsign.lookupCallsign(call);
    return s && [s.prefix, s.continent, s.cqZone, s.ituZone, s.region].filter(v => v).join(' ');
};
for (const [call, want] of [
    ['SP1ABC', 'SP EU 15 28'],
    ['sn0x', 'SP EU 15 28'],
    ['DL1ABC', 'DL EU 14 28'],
    ['9A1AA', '9A EU 15 28'],
    ['W1AW', 'K NA 5 8'],
    ['K6XX', 'K NA 3 6'],
    ['KH6XX', 'KH6 OC 31 61'],
    ['KG4AB', 'KG4 NA 8 11'],
    ['KG4ABC', 'K NA 5 8'],
    ['VE3ABC', 'VE NA 4 4 ON'],
    ['VA7ABC', 'VE NA 3 2 BC'],
    ['VO1AA', 'VE NA 5 9 NL'],
    ['JA1XYZ', 'JA AS 25 45'],
    ['VK6AA', 'VK OC 29 58'],
    ['UA9ABC', 'UA9 AS 17 30'],
    // Away from home
    ['SP1ABC/P', 'SP EU 15 28'],
    ['SP1ABC/QRP', 'SP EU 15 28'],
    ['DL/SP1ABC', 'DL EU 14 28'],
    ['SP1ABC/DL', 'DL EU 14 28'],
    ['W1ABC/6', 'K NA 3 6'],
    ['SP1ABC/MM', null],
    ['QQ1AA', null],
    ['', null],
])
    equal(`Callsign ${call}`, known(call), want);
equal('Callsigns', ['SP1ABC', 'sp1abc/p', 'W1A', '3Z50ABC', 'DL/SP1ABC'].map(Callsign.isCallsign), [true, true, true, true, true]);
equal('Not callsigns', ['', 'SP', 'SP1', 'HELLO', 'JO62QM12'].map(Callsign.isCallsign), [false, false, false, false, false]);

/* Callbooks */

const hamdb = (entry, call = 'W1XYZ') => Callbook.parseHamDB({hamdb: {version: '1', callsign: entry, messages: {status: 'OK'}}}, call);
equal('HamDB', hamdb({call: 'W1XYZ', grid: 'FN31PR', fname: 'JOHN Q', state: 'CT'}), {locator: 'FN31pr', name: 'John', region: 'CT'});
equal('HamDB with gaps', hamdb({call: 'W1XYZ', grid: '', fname: '', state: ''}), {locator: null, name: null, region: null});
equal('HamDB club', hamdb({call: 'W1XYZ', grid: 'FN31', fname: '', state: 'CT'}).locator, 'FN31');
equal('HamDB not found', hamdb({call: 'NOT_FOUND', grid: 'NOT_FOUND'}), null);
equal('HamDB without an answer', Callbook.parseHamDB(null, 'W1XYZ'), null);

const reports = list => `<?xml version="1.0"?>\n<receptionReports currentSeconds="1">\n${list.map(([rc, rl, sc, sl]) =>
    `<receptionReport receiverCallsign="${rc}" receiverLocator="${rl}" senderCallsign="${sc}" senderLocator="${sl}" frequency="7031000" mode="CW" />`)
    .join('\n')}\n</receptionReports>`;
const psk = list => Callbook.parsePskReporter(reports(list), 'SP1ABC');
equal('Heard station', psk([['DL1XYZ', 'JO62qm', 'SP1ABC', 'KO02'], ['OK1XYZ', 'JO70', 'SP1ABC', 'KO02MG']]), 'KO02mg');
equal('Reporting station', psk([['SP1ABC', 'KO02mg12', 'DL1XYZ', 'JO62']]), 'KO02mg');
equal('Most reports win', psk([['A1A', 'JO62', 'SP1ABC', 'JO91aa'], ['A1A', 'JO62', 'SP1ABC', 'KO02'], ['A1B', 'JO62', 'SP1ABC', 'KO02']]), 'KO02');
equal('No locator', psk([['DL1XYZ', 'JO62qm', 'SP1ABC', '']]), null);
equal('No reports', psk([]), null);
let rejected = false;
try {
    Callbook.parsePskReporter('<html>Too many requests</html>', 'SP1ABC');
} catch {
    rejected = true;
}
equal('Broken answer', rejected, true);

const found = await Callbook.lookupStation({
    fetchJson: () => Promise.reject(new Error('offline')),
    fetchText: () => Promise.resolve(reports([['DL1XYZ', 'JO62', 'SP1ABC', 'KO02mg']])),
}, ' sp1abc ');
equal('One service is down', found, {locator: 'KO02mg', source: 'PSK Reporter', name: null, region: null, failed: ['HamDB']});

/* Filling in the settings */

const KEYS = ['station-callsign', 'station-country', 'station-cq-zone', 'station-itu-zone', 'station-region',
    'station-name', 'location-source', 'locator'];
function station(values = {}) {
    const store = {...Object.fromEntries(KEYS.map(k => [k, ''])), 'location-source': 'auto', ...values};
    const filler = new StationFiller({get_string: k => store[k], set_string: (k, v) => (store[k] = v)});
    return {
        store,
        call: call => filler.setCallsign(call, Callsign.lookupCallsign(call)),
        found: found => filler.addStation({locator: null, source: null, name: null, region: null, failed: [], ...found}),
        all: () => KEYS.map(k => store[k]).join('|'),
    };
}
const jane = {locator: 'FN31pr', source: 'HamDB', name: 'Jane', region: 'CT'};

let st = station();
st.call('W1XYZ');
equal('Message', st.found(jane), 'Found grid FN31pr from HamDB, name Jane, state CT.');
equal('All filled in', st.all(), 'W1XYZ|K|5|8|CT|Jane|locator|FN31pr');
st.call('SP1ABC');
equal('Nothing left of the previous callsign', st.all(), 'SP1ABC|SP|15|28|||auto|');
equal('Nothing found', st.found({}), '');
st.call('');
equal('No callsign', st.all(), '||||||auto|');

st = station({'station-name': 'Jan', 'station-country': 'X', 'location-source': 'locator', locator: 'JO83'});
st.call('SP1ABC');
equal('Other grid', st.found({locator: 'KO02mg', source: 'PSK Reporter', name: 'Adam'}),
    'Found grid KO02mg from PSK Reporter. Your own locator JO83 stays in use.');
equal('Typed values stay', st.all(), 'SP1ABC|SP|15|28||Jan|locator|JO83');
equal('More exact grid', st.found({locator: 'JO83ab', source: 'PSK Reporter'}), 'Found grid JO83ab from PSK Reporter.');
equal('More exact grid is used', st.store.locator, 'JO83ab');
equal('Less exact grid', [st.found({locator: 'JO83', source: 'PSK Reporter'}), st.store.locator], ['Found grid JO83 from PSK Reporter.', 'JO83ab']);
st.store['station-country'] = 'SN';
st.call('SP1ABC');
equal('Same callsign keeps a typed country', st.store['station-country'], 'SN');

st = station({'location-source': 'coordinates'});
equal('Coordinates stay', [st.found({locator: 'JO83ab', source: 'HamDB'}), st.store['location-source'], st.store.locator],
    ['Found grid JO83ab from HamDB. Your own coordinates stay in use.', 'coordinates', '']);

/* Explanations */

const caption = (key, values) => values.map(v => Explain.levelFor(key, v).label);
equal('SFI', caption('sfi', [65, 90, 119, 158, 250]), ['Low', 'Moderate', 'Moderate', 'High', 'Very high']);
equal('Kp', caption('kp', [0, 2.67, 3, 4.33, 5, 7]), ['Quiet', 'Quiet', 'Unsettled', 'Active', 'Storm', 'Severe storm']);
equal('Bz, southward part', caption('bz', [-3, 0, 0.1, 5, 10]), ['Northward', 'Northward', 'Slightly south', 'Southward', 'Strongly south']);
equal('No value', [Explain.levelFor('sfi', null), Explain.levelFor('sfi', undefined)], Array(2).fill({label: '', condition: null}));
for (const key of Explain.EXPLAINED) {
    const {title, text, hint, rows} = Explain.explain(key, 1);
    equal(`${key} is explained`, [title, text, hint].every(t => t.length > 0), true);
    equal(`${key} marks one level`, rows.filter(r => r.current).length, rows.length > 0 ? 1 : 0);
}

print(failures === 0 ? 'All passed' : `${failures} failed`);
System.exit(failures === 0 ? 0 : 1);
