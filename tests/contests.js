// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// Tests for the contest agenda. Run from the repository with:
//
//   gjs -m tests/contests.js
//
// The calendar texts are rows that WA7BNM published in 2026.

import System from 'system';

import {CONTESTS} from '../lib/contestdata.js';
import * as Contests from '../lib/contests.js';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

let failures = 0;

function equal(name, got, want) {
    const [g, w] = [JSON.stringify(got), JSON.stringify(want)];
    if (g === w)
        return;
    failures++;
    printerr(`FAILED ${name}\n  got  ${g}\n  want ${w}`);
}

const at = text => Date.parse(text);
const iso = ms => `${new Date(ms).toISOString().slice(0, 16)}Z`;
const contest = id => CONTESTS.find(c => c.id === id);
const spans = sessions => sessions.map(s => `${iso(s.start)} ${iso(s.end)}`);
const planned = (id, from, to) => spans(Contests.expandSchedule(contest(id), at(from), at(to)));

/* Schedule rules */

const day = (...args) => iso(Contests.nthSaturday(...args)).slice(0, 10);
equal('CQ WW 2025', day(2025, 11, 'fullWeekend', 'last'), '2025-11-29');
equal('WPX 2025', day(2025, 5, 'fullWeekend', 'last'), '2025-05-24');
equal('ARRL DX 2025', day(2025, 2, 'fullWeekend', 3), '2025-02-15');
equal('IARU 2025', day(2025, 7, 'fullWeekend', 2), '2025-07-12');
equal('SP DX 2025', day(2025, 4, 'fullWeekend', 1), '2025-04-05');
equal('WAE 2025', day(2025, 8, 'fullWeekend', 2), '2025-08-09');
equal('CQ 160 2026', day(2026, 1, 'fullWeekend', 'last'), '2026-01-24');
equal('CW Open 2025', day(2025, 9, 'saturday', 1), '2025-09-06');
equal('Month starting on Saturday', day(2026, 8, 'saturday', 1), '2026-08-01');

equal('CQ WW session', planned('cqww', '2025-11-01', '2025-12-05'), ['2025-11-29T00:00Z 2025-12-01T00:00Z']);
equal('CQ 160 starts on Friday', planned('cq160', '2026-01-20', '2026-02-05'), ['2026-01-23T22:00Z 2026-01-25T22:00Z']);
equal('CWT week', planned('cwt', '2026-07-20', '2026-07-24'), [
    '2026-07-22T13:00Z 2026-07-22T14:00Z', '2026-07-22T19:00Z 2026-07-22T20:00Z',
    '2026-07-23T03:00Z 2026-07-23T04:00Z', '2026-07-23T07:00Z 2026-07-23T08:00Z']);
equal('NAQP twice a year', planned('naqp', '2026-01-01', '2026-12-31').length, 2);
equal('Year change', planned('cq160', '2026-12-20', '2027-02-05').length, 1);
equal('Session in progress', planned('cwt', '2026-07-22T13:30Z', '2026-07-22T14:00Z').length, 1);
equal('Session just ended', planned('cwt', '2026-07-22T14:00Z', '2026-07-22T15:00Z').length, 0);

/* Calendar times */

const times = (text, near) => spans(Contests.parseTimes(text, at(near)));
equal('Time range', times('1930Z-2030Z, Jul 21', '2026-07-20'), ['2026-07-21T19:30Z 2026-07-21T20:30Z']);
equal('Past midnight', times('2300Z-0100Z, Jul 21', '2026-07-20'), ['2026-07-21T23:00Z 2026-07-22T01:00Z']);
equal('Two days', times('0000Z, Nov 28 to 2359Z, Nov 29', '2026-11-27'), ['2026-11-28T00:00Z 2026-11-30T00:00Z']);
equal('Missing comma', times('0600Z Aug 29 to 0559Z, Aug 30', '2026-08-27'), ['2026-08-29T06:00Z 2026-08-30T05:59Z']);
equal('Shared date', times('0900Z-1200Z and 1300Z-1600Z, Jul 19', '2026-07-19'),
    ['2026-07-19T09:00Z 2026-07-19T12:00Z', '2026-07-19T13:00Z 2026-07-19T16:00Z']);
equal('CW part only', times('1800Z-1900Z, Dec 3 (CW) and 1900Z-2000Z, Dec 3 (SSB) and 2000Z-2100Z, Dec 3 (FM)', '2026-12-01'),
    ['2026-12-03T18:00Z 2026-12-03T19:00Z']);
equal('CW noted before the date', times('0800Z-0829Z (CW), Aug 11 and 0830Z-0859Z (SSB), Aug 11', '2026-08-09'),
    ['2026-08-11T08:00Z 2026-08-11T08:29Z']);
equal('Band per part', Contests.parseTimes('1300-1500Z, Nov 15 (40m) and 1500-1700Z, Nov 15 (80m)', at('2026-11-14')).map(t => t.bands),
    [['40'], ['80']]);
equal('January in a December calendar', times('1800Z-2359Z, Jan 2', '2026-12-28'), ['2027-01-02T18:00Z 2027-01-03T00:00Z']);
equal('Across New Year', times('1500Z, Dec 31 to 1500Z, Jan 1', '2026-12-28'), ['2026-12-31T15:00Z 2027-01-01T15:00Z']);
equal('December in a January calendar', times('1500Z-1600Z, Dec 31', '2027-01-01'), ['2026-12-31T15:00Z 2026-12-31T16:00Z']);
equal('Typo in the calendar', times('1400Z, Nov 1 to 0800Z, Nov 2 and 1400Z, Mar 3 to 0800Z, Nov 4', '2026-10-31'),
    ['2026-11-01T14:00Z 2026-11-02T08:00Z']);
equal('No time', times('sometime this week maybe', '2026-07-30'), []);

/* Calendar bands and exchanges */

equal('All bands', Contests.parseBands('160, 80, 40, 20, 15, 10m'), ['160', '80', '40', '20', '15', '10']);
equal('One band', Contests.parseBands('160m Only'), ['160']);
equal('Except', Contests.parseBands('All, except 60, 30, 17, 12m'), ['160', '80', '40', '20', '15', '10']);
equal('VHF', [Contests.parseBands('2m Only'), Contests.parseBands('2.3 GHz and Up'), Contests.parseBands('50-1296 MHz')], [null, null, null]);
equal('Unknown bands', [Contests.parseBands('(see rules)'), Contests.parseBands('')], [[], []]);

equal('Serial', Contests.exchangeTemplate('RST + Serial No.'), '{rst} {serial}');
equal('Grid', Contests.exchangeTemplate('RS(T) + 4-character grid square'), '{rst} {grid}');
equal('First licensed is not RST', Contests.exchangeTemplate('RS(T) + 2-digit year first licensed'), '{rst} {licensed}');
equal('One group only', Contests.exchangeTemplate('NA: Name + 2-digit year first licensed + (state/province/XE area/DX)'), null);
equal('Unknown part', Contests.exchangeTemplate('RST + (state/province/country) + (NAQCC No./power)'), null);
equal('No exchange', Contests.exchangeTemplate(''), null);

/* Exchanges */

equal('Prefixes', ['SO1ABC', '9A1AA', 'K1ABC', 'E77XX', 'S51AB', '4X1AB', 'sp5abc/p', ''].map(Contests.callPrefix),
    ['SO', '9A', 'K', 'E7', 'S5', '4X', 'SP', null]);
equal('Regions', ['SO1ABC', 'W1AW', 'AA1A', 'AO1A', 'VE3ABC', 'KH6XX', 'DL1ABC', ''].map(Contests.callRegion),
    ['SP', 'W/VE', 'W/VE', null, 'W/VE', 'W/VE', null, null]);

const polish = {
    call: 'SP1ABC', name: 'JAN', region: 'R', country: 'POL', cqZone: '15', ituZone: '28',
    age: '34', licensed: '09', power: '100', locator: 'KO00ab',
};
const american = {...polish, call: 'W1XYZ', region: 'CT', country: 'USA', cqZone: '5'};
const german = {...polish, call: 'DL1XYZ', region: '', country: '', cqZone: '14'};
const sends = station => ['cqww', 'mwc', 'yota', 'iaru', 'cwt', 'sst', 'arrldx', 'spdx', 'stew', 'naqp', 'euhf']
    .map(id => Contests.exchangeFor(contest(id), station));
equal('Polish station', sends(polish),
    ['599 15', '599 001', '599 34', '599 28', 'JAN SP', 'JAN POL', '599 100', '599 R', 'KO00', 'JAN', '599 09']);
equal('American station', sends(american),
    ['599 5', '599 001', '599 34', '599 28', 'JAN CT', 'JAN CT', '599 CT', '599 001', 'KO00', 'JAN CT', '599 09']);
equal('German station', sends(german),
    ['599 14', '599 001', '599 34', '599 28', 'JAN DL', 'JAN DL', '599 100', '599 001', 'KO00', 'JAN', '599 09']);
equal('Nothing set', [contest('cqww'), contest('cwt'), contest('mwc')].map(c => Contests.exchangeFor(c, {})),
    ['599 [CQ ZONE]', '[NAME] [PREFIX]', '599 001']);
equal('Every template is known', CONTESTS.filter(c => /undefined|\{/.test(Contests.exchangeFor(c, polish))).map(c => c.id), []);

/* Calendar sessions */

const calendar = Contests.parseCalendar({
    generatedAt: '2026-12-21T15:38:14.995Z',
    items: [
        {name: 'CWops Test (CWT)', time: '1300Z-1400Z, Dec 23', bands: '160, 80, 40, 20, 15, 10m', exchange: 'Member: Name + Member No./"CWA"', cw: true, rules: 'https://cwops.org/cwops-tests/'},
        {name: 'CWops Test (CWT)', time: '1900Z-2030Z, Dec 23', bands: '80, 40m', exchange: '', cw: true},
        {name: 'North American Sprint, CW', time: '0000Z-0359Z, Dec 24', bands: '80, 40, 20m', exchange: 'Serial No. + Name + QTH', cw: true, rules: 'javascript:alert(1)'},
        {name: 'German Telegraphy Contest', time: '1400Z-1700Z, Dec 24', bands: '80, 40m', exchange: 'DL: RST + LDK', cw: true},
        {name: 'UBA ON Contest, 2m', time: '0600Z-0900Z, Dec 24', bands: '2m Only', exchange: 'ON: RST + Serial No. + ON Section', cw: true},
        {name: 'Some RTTY Contest', time: '0600Z-0900Z, Dec 24', bands: '80m Only', cw: false},
        {name: 'No time'}, null,
    ],
});
const sessions = Contests.calendarSessions(calendar);
equal('Known contests keep their entry', sessions.map(s => s.contest.id), [
    'cwt', 'cwt', 'calendar-north american sprint cw', 'calendar-german telegraphy contest']);
equal('Similar names are other contests', sessions.slice(2).map(s => Contests.exchangeFor(s.contest, polish)), ['001 JAN POL', null]);
equal('Only web links', sessions[2].contest.rules, null);
let rejected = false;
try {
    Contests.parseCalendar({message: 'Not found'});
} catch {
    rejected = true;
}
equal('Broken download', rejected, true);

/* Agenda */

const now = at('2026-12-23T12:40Z');
const hourStart = at('2026-12-23T12:00Z');
const forecast = {
    time: now,
    hours: Array.from({length: 24}, (_, i) => ({start: hourStart + i * HOUR})),
    bands: ['160m', '80m', '40m', '20m', '15m', '10m'].map((id, b) => ({
        id,
        // 20 m by day, 80 m from 16 UTC on
        hourly: Array.from({length: 24}, (_, i) => b === (i < 4 ? 3 : 1) ? 0.8 : 0.1),
    })),
};
const input = {now, until: now + 60 * DAY, station: polish, calendar, forecast};
const agenda = Contests.buildAgenda(input);
const cwt = agenda.filter(s => s.contest.id === 'cwt').slice(0, 3);
equal('The calendar corrects the schedule', spans(cwt), [
    '2026-12-23T13:00Z 2026-12-23T14:00Z', '2026-12-23T19:00Z 2026-12-23T20:30Z', '2026-12-24T03:00Z 2026-12-24T04:00Z']);
equal('Best band', cwt.map(s => s.best.id), ['20m', '80m', '80m']);
equal('On the air', agenda.filter(s => s.live).map(s => s.contest.id), ['awt']);
equal('Featured', Contests.featured(agenda, 2).map(s => s.contest.id), ['awt', 'cwt']);
equal('Strip', Contests.sessionStrip(cwt[1], forecast).range, {from: 7, to: 9});
equal('Strip of a session in progress', Contests.sessionStrip(agenda[0], forecast).range, {from: 0, to: 1});
equal('Bigger contests', agenda.filter(s => s.big).map(s => s.contest.id), ['stew', 'yota', 'naqp', 'cq160', 'arrldx']);
equal('No score after the outlook', agenda.find(s => s.contest.id === 'stew').best, null);
equal('Sorted', agenda.every((s, i) => i === 0 || agenda[i - 1].start <= s.start), true);

const offline = Contests.buildAgenda({...input, calendar: null, forecast: null});
equal('Works offline', [offline.length > 50, offline[0].contest.id, offline[0].best], [true, 'awt', null]);

print(failures === 0 ? `All passed (${CONTESTS.length} contests)` : `${failures} failed`);
System.exit(failures === 0 ? 0 : 1);
