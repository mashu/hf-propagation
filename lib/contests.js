// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// CW contest agenda, ported from CW Contest Radar by the same author.
//
//  * Sessions come from the schedule rules in contestdata.js, which work
//    offline for any date.
//  * The WA7BNM Contest Calendar, if the user has turned it on, corrects those
//    sessions and adds contests that contestdata.js does not know.
//  * The band outlook of model.js tells which contest bands should be open.
//
// This module does not use GNOME Shell, so tests/contests.js can run it.

import {CONTESTS} from './contestdata.js';
import {bestWindow} from './model.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const TIERS = ['major', 'regional', 'sprint'];

// Contests that only the calendar knows count as big from this duration.
const BIG_CONTEST = 6 * HOUR;

// Bands with this score or more are worth using (at least "Fair").
const OPEN = 0.33;

// Score that a change of band has to gain over the following hours.
const BAND_CHANGE = 0.15;

const minutesOf = hhmm => parseInt(hhmm.slice(0, -2)) * 60 + parseInt(hhmm.slice(-2));


/* Schedule rules */

/**
 * @param {number} year - e.g. 2026
 * @param {number} month - 1–12
 * @param {string} rule - 'saturday' or 'fullWeekend' (its Sunday is in the same month)
 * @param {number|string} n - 1, 2, … or 'last'
 * @returns {number|null} 00:00 UTC on that Saturday
 */
export function nthSaturday(year, month, rule, n) {
    const first = Date.UTC(year, month - 1, 1);
    const end = Date.UTC(year, month, 1);
    const saturdays = [];
    for (let t = first + (6 - new Date(first).getUTCDay()) * DAY; t < end; t += 7 * DAY) {
        if (rule === 'saturday' || t + DAY < end)
            saturdays.push(t);
    }
    return saturdays.at(n === 'last' ? -1 : n - 1) ?? null;
}

/**
 * @param {object} contest - entry of CONTESTS
 * @param {number} from - ms since epoch
 * @param {number} to - ms since epoch
 * @returns {Array<{contest: object, start: number, end: number, bands: string[]}>} sessions that overlap from–to
 */
export function expandSchedule(contest, from, to) {
    const sessions = [];
    const add = (start, end, bands) => {
        if (end > from && start < to)
            sessions.push({contest, start, end, bands: bands ?? contest.bands});
    };

    for (const s of contest.schedule) {
        if (s.kind === 'weekly') {
            const start = minutesOf(s.start) * MINUTE;
            let end = minutesOf(s.end) * MINUTE;
            if (end <= start)
                end += DAY;
            // Start a day early for sessions that run past midnight.
            for (let day = Math.floor(from / DAY) * DAY - DAY; day < to; day += DAY) {
                if (new Date(day).getUTCDay() === s.day)
                    add(day + start, day + end, s.bands);
            }
        } else if (s.kind === 'annual') {
            const lastYear = new Date(to).getUTCFullYear() + 1;
            for (let year = new Date(from).getUTCFullYear() - 1; year <= lastYear; year++) {
                const saturday = nthSaturday(year, s.month, s.rule, s.n);
                if (saturday !== null)
                    add(saturday + s.startHour * HOUR, saturday + (s.startHour + s.hours) * HOUR);
            }
        } else {
            add(Date.parse(s.start), Date.parse(s.end));
        }
    }
    return sessions.sort((a, b) => a.start - b.start);
}


/* WA7BNM calendar */

// The feed gives a name, a time and a link, but no mode. These words tell that
// a contest is for CW; all others are left out rather than guessed.
const CW_NAME = /\b(CW|AGCW|SKCC|K1USN|ICWC|CWops|RAEM|telegraphy|straight key|keyman's)\b/i;
const VHF_NAME = /\b(VHF|UHF)\b/i;

/**
 * Read the iCalendar feed. It goes back to 2014, so only the contests of the
 * requested time are unpacked.
 *
 * @param {string} text - iCalendar data (RFC 5545)
 * @param {number} from - ms since epoch
 * @param {number} to - ms since epoch
 * @returns {{items: Array<{name: string, start: number, end: number, uri: string|null}>}}
 */
export function parseCalendar(text, from, to) {
    if (!text.startsWith('BEGIN:VCALENDAR'))
        throw new Error('Unexpected contest calendar');
    // 20261223T130000Z, or 20261223 for a whole day
    const time = value => {
        const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)Z)?$/.exec(value ?? '');
        return m ? Date.UTC(m[1], m[2] - 1, m[3], m[4] ?? 0, m[5] ?? 0, m[6] ?? 0) : NaN;
    };
    const first = new Date(from).toISOString().slice(0, 10).replaceAll('-', '');
    const items = [];
    for (const block of text.split('BEGIN:VEVENT').slice(1)) {
        if (!(/\nDTEND[^:\r\n]*:(\d{8})/.exec(block)?.[1] >= first))
            continue;
        const event = block.replace(/\r?\n[ \t]/g, '');
        const field = name => new RegExp(`\\n${name}(?:;[^:\\r\\n]*)?:([^\\r\\n]*)`).exec(event)?.[1];
        const start = time(field('DTSTART'));
        const end = time(field('DTEND'));
        const name = (field('SUMMARY') ?? '').replace(/\\([,;\\])/g, '$1').trim();
        if (name && end > from && start < to && end > start && field('STATUS') !== 'CANCELLED') {
            const link = /https?:\/\/www\.contestcalendar\.com\/[\w.?=&/-]*/.exec(field('DESCRIPTION') ?? '')?.[0];
            items.push({name, start, end, uri: link?.replace(/^http:/, 'https:') ?? null});
        }
    }
    return {items};
}

const normalize = name => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Exact names only. Matching similar names would give North American Sprint
// the exchange of the North American QSO Party.
const BY_CALENDAR_NAME = new Map(CONTESTS.flatMap(c => [c.name, ...c.calendar].map(n => [normalize(n), c])));

/**
 * @param {{items: Array<object>}|null} calendar - from parseCalendar()
 * @returns {Array<{contest: object, start: number, end: number, bands: string[]}>} CW contests
 */
export function calendarSessions(calendar) {
    const sessions = [];
    for (const {name, start, end, uri} of calendar?.items ?? []) {
        const id = normalize(name);
        let contest = BY_CALENDAR_NAME.get(id);
        if (!contest && CW_NAME.test(name) && !VHF_NAME.test(name)) {
            contest = {
                id: `calendar-${id}`,
                name,
                short: null,
                cq: null,
                tier: 'regional',
                bands: [],
                send: null,
                note: 'The calendar gives only the time. Check the bands and the exchange before you call.',
                tip: null,
                rules: null,
                calendarUri: uri,
            };
        }
        if (contest)
            sessions.push({contest, start, end, bands: contest.bands});
    }
    return sessions;
}


/* Exchange */

const mainCall = call => (call ?? '').trim().toUpperCase().split('/')[0];

/**
 * @param {string} call - e.g. "SP1ABC" or "9A1AA"
 * @returns {string|null} prefix without the number of the call area, e.g. "SO" or "9A"
 */
export function callPrefix(call) {
    return /^([A-Z]\d(?=\d)|\d[A-Z]{1,2}(?=\d)|[A-Z]{1,2}(?=\d))/.exec(mainCall(call))?.[1] ?? null;
}

/**
 * Regions with an exchange of their own in contestdata.js.
 *
 * @param {string} call - callsign
 * @returns {string|null}
 */
export function callRegion(call) {
    const c = mainCall(call);
    if (/^([KNW]|A[A-L]|V[A-GOXY]|C[F-KYZ]|X[J-O])[A-Z]?\d/.test(c))
        return 'W/VE';
    if (/^(S[N-R]|3Z|HF)\d/.test(c))
        return 'SP';
    return null;
}

// Values that are not set yet show up as "[CQ zone]".
const TOKENS = {
    rst: () => '599',
    serial: () => '001',
    name: s => s.name || '[name]',
    prefix: s => callPrefix(s.call) ?? '[prefix]',
    country: s => s.country || (callPrefix(s.call) ?? '[country]'),
    region: s => s.region || '[state/province]',
    spc: s => callRegion(s.call) === 'W/VE' ? TOKENS.region(s) : TOKENS.country(s),
    section: () => '[section]',
    cq: s => s.cqZone || '[CQ zone]',
    itu: s => s.ituZone || '[ITU zone]',
    age: s => s.age || '[age]',
    licensed: s => s.licensed || '[year licensed]',
    power: s => s.power || '[power]',
    grid: s => s.locator?.slice(0, 4) || '[grid]',
    grid6: s => s.locator?.slice(0, 6) || '[grid]',
};

/**
 * @param {object} contest - contest of a session
 * @param {object} station - call, name, region, country, cqZone, ituZone, age, licensed, power, locator
 * @returns {string|null} what the station sends, null if unknown
 */
export function exchangeFor(contest, station) {
    const own = contest.sendFrom?.region === callRegion(station.call) ? contest.sendFrom : contest;
    return own.send?.replace(/\{(\w+)\}/g, (m, token) => TOKENS[token](station)).toUpperCase() ?? null;
}


/* Band plan */

/**
 * Hourly scores of the contest bands, for at most the first 24 hours of what
 * is left of a session. A longer contest repeats them on the next day.
 *
 * @param {{start: number, end: number, bands: string[]}} session - contest session
 * @param {object} forecast - from Model.buildForecast()
 * @returns {{hours: Array<{start: number, end: number}>, bands: Array<{id: string, hourly: number[]}>}}
 */
export function bandHours(session, forecast) {
    const from = Math.max(session.start, forecast.time);
    const to = Math.min(session.end, from + DAY);
    const {hours, bands} = forecast.outlook(from, to);
    return {
        hours: hours.map(h => ({start: Math.max(h.start, from), end: Math.min(h.end, to)})),
        bands: bands.filter(b => session.bands.includes(b.id.slice(0, -1))),
    };
}

/**
 * The best band for every hour, with as few band changes as make sense.
 *
 * @param {object} input - from bandHours()
 * @returns {Array<{id: string, start: number, end: number, score: number}>} periods in which a
 *   band is open, by time. Empty when no contest band opens.
 */
export function bandPlan({hours, bands}) {
    // Best way to end each hour on each band, built up hour by hour.
    let paths = bands.map(() => ({total: 0, choice: []}));
    hours.forEach((h, i) => {
        const leader = paths.reduce((a, b) => b.total > a.total ? b : a, {total: -Infinity});
        paths = bands.map((band, k) => {
            const change = i > 0 && leader.total - BAND_CHANGE > paths[k].total;
            const before = change ? leader : paths[k];
            return {
                total: before.total - (change ? BAND_CHANGE : 0) + band.hourly[i] * (h.end - h.start) / HOUR,
                choice: [...before.choice, band],
            };
        });
    });
    const {choice = []} = paths.reduce((a, b) => b.total > a.total ? b : a, {total: -Infinity});

    const plan = [];
    choice.forEach((band, i) => {
        const score = band.hourly[i];
        if (score < OPEN)
            return;
        const {start, end} = hours[i];
        const last = plan.at(-1);
        if (last?.id === band.id && last.end === start) {
            last.score = Math.max(last.score, score);
            last.end = end;
        } else {
            plan.push({id: band.id, start, end, score});
        }
    });
    return plan;
}

/**
 * When a band is at its best during a session.
 *
 * @param {number[]} hourly - scores
 * @param {Array<{start: number, end: number}>} hours - see bandHours()
 * @returns {{score: number, start: number|null, end: number|null}} times are null for a closed band
 */
function bestHours(hourly, hours) {
    const window = bestWindow(hourly);
    return {
        score: Math.max(...hourly),
        start: window ? hours[window.from].start : null,
        end: window ? hours[window.to - 1].end : null,
    };
}


/* Agenda */

const overlap = (a, b) => a.start < b.end && b.start < a.end;

/**
 * Hours of the 24 h band outlook that a session covers.
 *
 * @param {{start: number, end: number}} session - contest session
 * @param {object} forecast - from Model.buildForecast()
 * @returns {number[]} indices into forecast.hours
 */
function forecastHours(session, forecast) {
    const rest = {start: Math.max(session.start, forecast.time), end: session.end};
    return forecast.hours.flatMap((h, i) => overlap(rest, {start: h.start, end: h.start + HOUR}) ? [i] : []);
}

/**
 * Contest sessions that are on the air or still to come, by start time.
 *
 * @param {object} input - what to combine
 * @param {number} input.now - ms since epoch
 * @param {number} input.until - end of the agenda
 * @param {object} input.station - see exchangeFor()
 * @param {object|null} input.calendar - from parseCalendar()
 * @param {object|null} input.forecast - from Model.buildForecast()
 * @returns {Array<object>} sessions with `live`, `big`, `send`, and for the next 24 hours and
 *   the bigger contests: `bandScores` (each band at its best), `plan` (see bandPlan()) and
 *   `best`, the band to start on. Without a forecast the scores and `best` are null.
 */
export function buildAgenda({now, until, station, calendar, forecast}) {
    const rules = CONTESTS.flatMap(c => expandSchedule(c, now, until));
    const listed = calendarSessions(calendar).filter(s => s.end > now && s.start < until).map(l => ({
        ...l,
        // Some contests use other bands in each session.
        bands: rules.find(s => s.contest === l.contest && overlap(l, s))?.bands ?? l.bands,
    }));
    // The calendar has the last word for as long as it goes. The weekly
    // contests show how far that is.
    const covered = Math.max(0, ...listed.filter(l => l.contest.schedule?.some(r => r.kind === 'weekly')).map(l => l.end));
    const planned = rules.filter(s => s.end > covered && !listed.some(l => l.contest === s.contest && overlap(l, s)));

    return [...listed, ...planned].map(s => {
        const big = s.contest.schedule ? s.contest.tier !== 'sprint' : s.end - s.start >= BIG_CONTEST;
        let bandScores = s.bands.map(b => ({id: `${b}m`, score: null, start: null, end: null}));
        let plan = [];
        if (forecast && (big || s.start < now + DAY)) {
            const outlook = bandHours(s, forecast);
            bandScores = outlook.bands.map(b => ({id: b.id, ...bestHours(b.hourly, outlook.hours)}));
            plan = bandPlan(outlook);
        }
        return {
            ...s,
            live: s.start <= now,
            big,
            send: exchangeFor(s.contest, station),
            bandScores,
            plan,
            best: plan[0] ??
                bandScores.reduce((a, b) => b.score !== null && b.score > (a?.score ?? -1) ? b : a, null),
            hours: forecast ? forecastHours(s, forecast) : [],
        };
    }).sort((a, b) => a.start - b.start || TIERS.indexOf(a.contest.tier) - TIERS.indexOf(b.contest.tier));
}

/**
 * The sessions to show first: on the air (bigger contests first), then the next ones.
 *
 * @param {Array<object>} agenda - from buildAgenda()
 * @param {number} count - how many
 * @returns {Array<object>}
 */
export function featured(agenda, count) {
    const live = agenda.filter(s => s.live)
        .sort((a, b) => TIERS.indexOf(a.contest.tier) - TIERS.indexOf(b.contest.tier) || a.end - b.end);
    return [...live, ...agenda.filter(s => !s.live)].slice(0, count);
}

/**
 * Hourly scores of the best contest band, for the 24 h strip.
 *
 * @param {object} session - from buildAgenda()
 * @param {object|null} forecast - from Model.buildForecast()
 * @returns {{scores: number[], range: {from: number, to: number}|null}} 0 outside the session
 */
export function sessionStrip(session, forecast) {
    const {hours} = session;
    if (!forecast || hours.length === 0)
        return {scores: [], range: null};
    const bands = forecast.bands.filter(b => session.bandScores.some(s => s.id === b.id));
    return {
        scores: forecast.hours.map((h, i) => hours.includes(i) ? Math.max(0, ...bands.map(b => b.hourly[i])) : 0),
        range: {from: hours[0], to: hours.at(-1) + 1},
    };
}
