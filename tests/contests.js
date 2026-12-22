// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// Tests for the contest agenda. Run from the repository with:
//
//   gjs -m tests/contests.js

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

/* Calendar */

const event = (name, start, end, more = '') => ['BEGIN:VEVENT', `DTSTART:${start}`, `DTEND:${end}`,
    'DESCRIPTION:<a href="http://www.contestcalendar.com/contestdetails.php?ref=1">In\r\n fo</a>',
    `SUMMARY:${name}`, ...more ? [more] : [], 'END:VEVENT'].join('\r\n');
const feed = events => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${events.join('\r\n')}\r\nEND:VCALENDAR\r\n`;
const parse = events => Contests.parseCalendar(feed(events), at('2026-12-23T12:40Z'), at('2027-02-20T00:00Z'));
const events = [
    event('CWops Test (CWT)', '20261216T130000Z', '20261216T140000Z'),
    event('A1Club AWT', '20261223T114500Z', '20261223T130000Z'),
    event('CWops Test (CWT)', '20261223T130000Z', '20261223T140000Z'),
    event('CWops Test (CWT)', '20261223T190000Z', '20261223T203000Z'),
    event('North American Sprint\\, CW', '20261224T000000Z', '20261224T035900Z'),
    event('German Teleg\r\n raphy Contest', '20261224T140000Z', '20261224T170000Z'),
    event('AGCW VHF/UHF Contest', '20261224T140000Z', '20261224T170000Z'),
    event('Some RTTY Contest', '20261224T060000Z', '20261224T090000Z'),
    event('Cancelled CW Contest', '20261224T060000Z', '20261224T090000Z', 'STATUS:CANCELLED'),
    event('Far away CW Contest', '20270324T060000Z', '20270324T090000Z'),
    event('CW Day', '20261226', '20261227').replace('DTSTART:', 'DTSTART;VALUE=DATE:').replace('DTEND:', 'DTEND;VALUE=DATE:'),
    event('No CW time', 'soon', 'later'),
];
const calendar = parse(events);
const sessions = Contests.calendarSessions(calendar);
equal('Only what is ahead, without other modes and VHF', sessions.map(s => s.contest.id), ['awt', 'cwt', 'cwt',
    'calendar-north american sprint cw', 'calendar-german telegraphy contest', 'calendar-cw day']);
equal('Names', sessions.slice(3).map(s => s.contest.name), ['North American Sprint, CW', 'German Telegraphy Contest', 'CW Day']);
equal('Calendar times', spans(sessions.slice(4)), ['2026-12-24T14:00Z 2026-12-24T17:00Z', '2026-12-26T00:00Z 2026-12-27T00:00Z']);
equal('Similar names are other contests', Contests.exchangeFor(sessions[3].contest, polish), null);
equal('Link', sessions[3].contest.calendarUri, 'https://www.contestcalendar.com/contestdetails.php?ref=1');
equal('No other links', parse([event('CW 1', '20261224T060000Z', '20261224T090000Z')
    .replace('http://www.contestcalendar.com', 'http://example.com')]).items[0].uri, null);
equal('Empty calendar', parse([]), {items: []});
let rejected = false;
try {
    Contests.parseCalendar('<html>Not found</html>', 0, 1);
} catch {
    rejected = true;
}
equal('Broken download', rejected, true);

/* Agenda */

const now = at('2026-12-23T12:40Z');
const hourStart = at('2026-12-23T12:00Z');
// 20 m from 7 to 16 UTC, 80 m the rest of the day, 160 m only fair at night
const scoreAt = (id, ms) => {
    const day = new Date(ms).getUTCHours() >= 7 && new Date(ms).getUTCHours() < 16;
    if (id === '160m')
        return day ? 0.05 : 0.4;
    return id === (day ? '20m' : '80m') ? 0.8 : 0.1;
};
const outlook = (from, to) => {
    const first = Math.floor(from / HOUR) * HOUR;
    const hours = Array.from({length: Math.ceil((to - first) / HOUR)}, (_, i) => first + i * HOUR);
    return {
        hours: hours.map(start => ({start, end: start + HOUR})),
        bands: ['160m', '80m', '60m', '40m', '30m', '20m', '17m', '15m', '12m', '10m', '6m']
            .map(id => ({id, hourly: hours.map(h => scoreAt(id, h))})),
    };
};
const forecast = {time: now, outlook, ...outlook(hourStart, hourStart + DAY)};
const input = {now, until: now + 60 * DAY, station: polish, calendar, forecast};
const agenda = Contests.buildAgenda(input);
const cwt = agenda.filter(s => s.contest.id === 'cwt').slice(0, 3);
equal('The calendar corrects the schedule', spans(cwt), [
    '2026-12-23T13:00Z 2026-12-23T14:00Z', '2026-12-23T19:00Z 2026-12-23T20:30Z', '2026-12-24T03:00Z 2026-12-24T04:00Z']);
const longer = Contests.buildAgenda({...input,
    calendar: parse([...events, event('OK1WC Memorial (MWC)', '20261228T163000Z', '20261228T172900Z')])});
equal('The calendar has the last word as far as it goes', longer.filter(s => s.end <= at('2026-12-28T17:29Z')).map(s => s.contest.id), [
    'awt', 'cwt', 'cwt', 'calendar-north american sprint cw', 'calendar-german telegraphy contest', 'calendar-cw day', 'mwc']);
equal('The schedules go on from there', spans(longer.filter(s => s.contest.id === 'mwc').slice(1, 3)),
    ['2026-12-28T19:00Z 2026-12-28T20:30Z', '2027-01-04T16:30Z 2027-01-04T17:29Z']);
equal('Bands of the session', longer.filter(s => s.contest.id === 'mwc').slice(0, 2).map(s => s.bands), [['40', '80'], ['80']]);
equal('Unknown bands', (({bandScores, plan, best}) => ({bandScores, plan, best}))(agenda.find(s => s.contest.id === 'calendar-north american sprint cw')),
    {bandScores: [], plan: [], best: null});
equal('Best band', cwt.map(s => s.best.id), ['20m', '80m', '80m']);
equal('On the air', agenda.filter(s => s.live).map(s => s.contest.id), ['awt']);
equal('Featured', Contests.featured(agenda, 2).map(s => s.contest.id), ['awt', 'cwt']);
equal('Strip', Contests.sessionStrip(cwt[1], forecast).range, {from: 7, to: 9});
equal('Strip of a session in progress', Contests.sessionStrip(agenda[0], forecast).range, {from: 0, to: 1});
equal('Bigger contests', agenda.filter(s => s.big).map(s => s.contest.id), ['calendar-cw day', 'stew', 'yota', 'naqp', 'cq160', 'arrldx']);
equal('No score for small contests next week', agenda.filter(s => s.start > now + DAY && !s.big).every(s => s.best === null), true);

/* Band plan */

const plan = s => s.plan.map(p => `${p.id} ${iso(p.start)} ${iso(p.end)}`);
const session = (start, end, bands) => ({start: at(start), end: at(end), bands});
const planOf = s => plan({plan: Contests.bandPlan(Contests.bandHours(s, forecast))});
equal('Plan of a short contest', plan(cwt[0]), ['20m 2026-12-23T13:00Z 2026-12-23T14:00Z']);
equal('Plan of a contest next week', plan(agenda.find(s => s.contest.id === 'yota')),
    ['20m 2026-12-28T10:00Z 2026-12-28T16:00Z', '80m 2026-12-28T16:00Z 2026-12-28T22:00Z']);
equal('Only open hours', plan(agenda.find(s => s.contest.id === 'stew')), ['160m 2026-12-26T16:00Z 2026-12-27T07:00Z']);
equal('First 24 hours of a long contest', planOf(session('2027-01-02T00:00Z', '2027-01-04T00:00Z', ['80', '20'])), [
    '80m 2027-01-02T00:00Z 2027-01-02T07:00Z', '20m 2027-01-02T07:00Z 2027-01-02T16:00Z',
    '80m 2027-01-02T16:00Z 2027-01-03T00:00Z']);
equal('Starts now, not in the past', planOf(session('2026-12-23T10:00Z', '2026-12-23T13:30Z', ['20'])),
    ['20m 2026-12-23T12:40Z 2026-12-23T13:30Z']);
equal('No open band', planOf(session('2027-01-02T08:00Z', '2027-01-02T10:00Z', ['160', '10'])), []);
equal('Best band when none is open', Contests.buildAgenda({...input, forecast: {...forecast, outlook: (from, to) => {
    const o = outlook(from, to);
    return {...o, bands: o.bands.map(b => ({...b, hourly: b.hourly.map(() => b.id === '40m' ? 0.2 : 0.1)}))};
}}}).find(s => s.contest.id === 'cwt').best.id, '40m');
equal('No change of band for a small gain', Contests.bandPlan({
    hours: [0, 1, 2].map(i => ({start: i * HOUR, end: (i + 1) * HOUR})),
    bands: [{id: '20m', hourly: [0.8, 0.7, 0.8]}, {id: '15m', hourly: [0.7, 0.8, 0.7]}],
}).map(p => p.id), ['20m']);
equal('Sorted', agenda.every((s, i) => i === 0 || agenda[i - 1].start <= s.start), true);

const offline = Contests.buildAgenda({...input, calendar: null, forecast: null});
equal('Works offline', [offline.length > 50, offline[0].contest.id, offline[0].best], [true, 'awt', null]);

print(failures === 0 ? `All passed (${CONTESTS.length} contests)` : `${failures} failed`);
System.exit(failures === 0 ? 0 : 1);
