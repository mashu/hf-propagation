// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// CW contest agenda, ported from https://github.com/mashu/cw-contest-radar.
//
//  * Sessions come from the schedule rules in contestdata.js, which work
//    offline for any date.
//  * The WA7BNM calendar of the current week corrects those sessions and adds
//    contests that contestdata.js does not know.
//  * The band outlook of model.js tells which contest bands should be open.
//
// This module does not use GNOME Shell, so tests/contests.js can run it.

import {CONTESTS} from './contestdata.js';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const HF_BANDS = ['160', '80', '60', '40', '30', '20', '17', '15', '12', '10', '6'];
const CONTEST_BANDS = ['160', '80', '40', '20', '15', '10'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const TIERS = ['major', 'regional', 'sprint'];

// Contests that only the calendar knows count as big from this duration.
const BIG_CONTEST = 6 * HOUR;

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

/**
 * Validate the downloaded calendar.
 *
 * @param {object} json - contests.json of cw-contest-radar
 * @returns {{generated: number, items: Array<object>}}
 */
export function parseCalendar(json) {
    const generated = Date.parse(json?.generatedAt);
    if (!Number.isFinite(generated) || !Array.isArray(json.items))
        throw new Error('Unexpected contest calendar');
    const text = v => typeof v === 'string' ? v.trim() : '';
    return {
        generated,
        items: json.items
            .filter(i => i && text(i.name) && text(i.time) && i.cw !== false)
            .map(i => ({
                name: text(i.name),
                time: text(i.time),
                bands: text(i.bands),
                exchange: text(i.exchange),
                rules: /^https?:\/\//i.test(text(i.rules)) ? text(i.rules) : null,
            })),
    };
}

// The calendar gives no year: take the one that puts the date closest to
// `near`, so that a December calendar can list January contests.
function dateNear(near, month, day, hhmm) {
    const m = MONTHS.indexOf(month.toLowerCase());
    if (m < 0)
        return null;
    // 2359Z means the end of that day.
    const minutes = hhmm === '2359' ? 24 * 60 : minutesOf(hhmm);
    const year = new Date(near).getUTCFullYear();
    return [year - 1, year, year + 1]
        .map(y => Date.UTC(y, m, parseInt(day)) + minutes * MINUTE)
        .reduce((a, b) => Math.abs(b - near) < Math.abs(a - near) ? b : a);
}

/**
 * Parse the time column of the calendar, e.g. "1930Z-2030Z, Jul 21",
 * "0000Z, Nov 28 to 2359Z, Nov 29", or several of these joined by "and".
 * Parts for other modes than CW are left out.
 *
 * @param {string} text - calendar text
 * @param {number} near - when the calendar was generated
 * @returns {Array<{start: number, end: number, bands: string[]|null}>}
 */
export function parseTimes(text, near) {
    const sessions = [];
    const lastDate = /,?\s+([a-z]{3}\s+\d{1,2})\s*(?:\([^)]*\))?\s*$/i.exec(text)?.[1];

    for (const part of text.split(/\s+and\s+/i)) {
        const notes = [...part.matchAll(/\(([^)]*)\)/g)].map(m => m[1].trim());
        const bands = notes.map(n => /^(\d+)m$/i.exec(n)?.[1]).filter(b => HF_BANDS.includes(b));
        if (bands.length === 0 && notes.length > 0 && !notes.some(n => /\bcw\b/i.test(n)))
            continue;

        let s = part.replace(/\([^)]*\)/g, ' ').replace(/[\s,]+/g, ' ').trim();
        if (/^\d{3,4}Z?\s*-\s*\d{3,4}Z$/i.test(s) && lastDate)
            s += ` ${lastDate}`;

        let start = null, end = null;
        let m = /^(\d{3,4})Z?\s*-\s*(\d{3,4})Z ([a-z]{3}) (\d{1,2})$/i.exec(s);
        if (m) {
            start = dateNear(near, m[3], m[4], m[1]);
            end = dateNear(near, m[3], m[4], m[2]);
            if (start !== null && end <= start)
                end += DAY;
        }
        m = /^(\d{3,4})Z ([a-z]{3}) (\d{1,2}) to (\d{3,4})Z ([a-z]{3}) (\d{1,2})$/i.exec(s);
        if (m) {
            start = dateNear(near, m[2], m[3], m[1]);
            end = start === null ? null : dateNear(start, m[5], m[6], m[4]);
        }
        if (start !== null && end !== null && end > start)
            sessions.push({start, end, bands: bands.length > 0 ? bands : null});
    }
    return sessions;
}

/**
 * @param {string} text - calendar text, e.g. "80, 40m" or "All, except WARC"
 * @returns {string[]|null} HF bands, empty if unknown, null for VHF and up only
 */
export function parseBands(text) {
    const numbers = text.match(/(?<![\d.])\d+(?![\d.])/g) ?? [];
    if (/\ball\b/i.test(text))
        return CONTEST_BANDS.filter(b => !numbers.includes(b));
    const bands = HF_BANDS.filter(b => numbers.includes(b));
    return bands.length === 0 && /\d/.test(text) ? null : bands;
}

const EXCHANGE_PARTS = [
    [/^rs\(?t\)?$/i, '{rst}'],
    [/^(serial|qso) no\.?$/i, '{serial}'],
    [/^name$/i, '{name}'],
    [/^(\(state\/province\/country\)|qth)$/i, '{spc}'],
    [/^cq zone( no\.?)?$/i, '{cq}'],
    [/^itu zone( no\.?)?$/i, '{itu}'],
    [/^4-character grid( square)?$/i, '{grid}'],
    [/^6-character grid( square)?$/i, '{grid6}'],
    [/^2-digit year first licensed$/i, '{licensed}'],
    [/^power( output)?$/i, '{power}'],
    [/^age$/i, '{age}'],
];

/**
 * Turn a calendar exchange such as "RST + Serial No." into a template.
 *
 * Only when every part is understood: a wrong exchange is worse than none.
 * Texts such as "9A: RS(T) + county" apply to one group of stations and do
 * not say what everybody else sends, so they are not converted either.
 *
 * @param {string} text - calendar text
 * @returns {string|null}
 */
export function exchangeTemplate(text) {
    const parts = text.split('+').map(p => p.trim());
    const tokens = parts.map(p => EXCHANGE_PARTS.find(([re]) => re.test(p))?.[1]);
    return tokens.every(t => t) ? tokens.join(' ') : null;
}

const normalize = name => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Exact names only. Matching similar names would give North American Sprint
// the exchange of the North American QSO Party.
const BY_CALENDAR_NAME = new Map(CONTESTS.flatMap(c => [c.name, ...c.calendar].map(n => [normalize(n), c])));

/**
 * @param {{generated: number, items: Array<object>}|null} calendar - from parseCalendar()
 * @returns {Array<{contest: object, start: number, end: number, bands: string[]}>}
 */
export function calendarSessions(calendar) {
    const sessions = [];
    for (const item of calendar?.items ?? []) {
        const bands = parseBands(item.bands);
        if (bands === null)
            continue;
        const id = normalize(item.name);
        const contest = BY_CALENDAR_NAME.get(id) ?? {
            id: `calendar-${id}`,
            name: item.name,
            short: null,
            cq: null,
            tier: 'regional',
            bands,
            send: exchangeTemplate(item.exchange),
            note: item.exchange ? `Exchange in the calendar: ${item.exchange}` : 'The calendar lists no exchange.',
            tip: 'Listed in the WA7BNM calendar. Check the rules before you call.',
            rules: item.rules,
        };
        for (const t of parseTimes(item.time, calendar.generated)) {
            sessions.push({
                contest,
                start: t.start,
                end: t.end,
                bands: t.bands ?? (bands.length > 0 ? bands : contest.bands),
            });
        }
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
 * @returns {Array<object>} sessions with `live`, `big`, `send`, `bandScores` and `best`.
 *   Scores are 0..1, or null outside the band outlook.
 */
export function buildAgenda({now, until, station, calendar, forecast}) {
    const listed = calendarSessions(calendar).filter(s => s.end > now && s.start < until);
    // The calendar has the last word on the sessions that it lists.
    const planned = CONTESTS.flatMap(c => expandSchedule(c, now, until))
        .filter(s => !listed.some(l => l.contest === s.contest && overlap(l, s)));

    return [...listed, ...planned].map(s => {
        const hours = forecast ? forecastHours(s, forecast) : [];
        const bandScores = s.bands.map(b => {
            const hourly = forecast?.bands.find(f => f.id === `${b}m`)?.hourly;
            const score = hourly && hours.length > 0
                ? hours.reduce((sum, i) => sum + hourly[i], 0) / hours.length
                : null;
            return {id: `${b}m`, score};
        });
        const best = bandScores.reduce((a, b) => b.score !== null && b.score > (a?.score ?? -1) ? b : a, null);
        return {
            ...s,
            live: s.start <= now,
            big: s.contest.schedule ? s.contest.tier !== 'sprint' : s.end - s.start >= BIG_CONTEST,
            send: exchangeFor(s.contest, station),
            bandScores,
            best,
            hours,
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
