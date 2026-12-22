// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// Hand-curated CW contests, ported from CW Contest Radar by the same author.
// The schedule rules give the date of every session offline; contests that are
// not listed here can appear through the WA7BNM Contest Calendar (see contests.js).
//
//   calendar   names under which that calendar lists the contest
//   tier       'major', 'regional' or 'sprint'
//   send       exchange template, see TOKENS in contests.js
//   sendFrom   a different template for stations in one region
//
// Organisers change their rules now and then: check the rules page before a
// serious effort.

/**
 * A session every week.
 *
 * @param {number} day - UTC weekday, 0 = Sunday
 * @param {string} start - "HHMM" UTC
 * @param {string} end - "HHMM" UTC; on the next day if not after `start`
 * @param {string[]} [bands] - only when they differ from the contest's bands
 * @returns {object}
 */
function weekly(day, start, end, bands) {
    return {kind: 'weekly', day, start, end, bands};
}

/**
 * A session once a year, relative to 00:00 UTC on a Saturday.
 *
 * @param {number} month - 1–12
 * @param {string} rule - 'saturday', or 'fullWeekend' when the Sunday must be in the same month
 * @param {number|string} n - which one: 1, 2, … or 'last'
 * @param {number} startHour - hours after Saturday 00:00 UTC, negative for Friday
 * @param {number} hours - duration
 * @returns {object}
 */
function annual(month, rule, n, startHour, hours) {
    return {kind: 'annual', month, rule, n, startHour, hours};
}

/**
 * A session whose date is announced every year.
 *
 * @param {string} start - ISO 8601 UTC time
 * @param {string} end - ISO 8601 UTC time
 * @returns {object}
 */
function dated(start, end) {
    return {kind: 'dated', start, end};
}

export const CONTESTS = [
    {
        id: 'cwt',
        name: 'CWops Mini-CWT Test',
        short: 'CWT',
        calendar: ['CWops Test (CWT)', 'CWops Mini-CWT Test'],
        cq: 'CQ CWT',
        tier: 'sprint',
        bands: ['80', '40', '20', '15', '10'],
        send: '{name} {prefix}',
        sendFrom: {region: 'W/VE', send: '{name} {spc}'},
        note: 'No RST. CWops members send name + member number; you send name + your prefix/country. It runs fast, but ops will slow to your speed if you call slower.',
        tip: 'Roughly 28 kHz up from each band edge. Send once, log quickly, keep moving.',
        rules: 'https://cwops.org/cwops-tests/',
        schedule: [
            weekly(3, '1300', '1400'),
            weekly(3, '1900', '2000'),
            weekly(4, '0300', '0400'),
            weekly(4, '0700', '0800'),
        ],
    },
    {
        id: 'sst',
        name: 'K1USN Slow Speed Test',
        short: 'SST',
        calendar: ['K1USN Slow Speed Test'],
        cq: 'CQ SST',
        tier: 'sprint',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{name} {spc}',
        note: 'Slow speed (keep it 20 wpm or under). Send name + your state/province/country. As DX you send name + country.',
        tip: 'The friendliest place to build speed and confidence. Match their pace.',
        rules: 'http://www.k1usn.com/sst.html',
        schedule: [
            weekly(5, '2000', '2100'),
            weekly(1, '0000', '0100'),
        ],
    },
    {
        id: 'mst',
        name: 'ICWC Medium Speed Test',
        short: 'MST',
        calendar: ['ICWC Medium Speed Test'],
        cq: 'CQ MST',
        tier: 'sprint',
        bands: ['80', '40', '20'],
        send: '{name} {serial}',
        note: 'Send name + serial number, starting at 001 and counting up across the session.',
        tip: 'Medium speed, roughly 20–25 wpm. A good step up from the slow-speed tests.',
        rules: 'https://icwc.uk/mst.html',
        schedule: [
            weekly(1, '1300', '1400'),
            weekly(1, '1900', '2000'),
            weekly(2, '0300', '0400'),
        ],
    },
    {
        id: 'mwc',
        name: 'OK1WC Memorial (MWC)',
        short: 'MWC',
        calendar: ['OK1WC Memorial (MWC)'],
        cq: 'CQ MWC',
        tier: 'sprint',
        bands: ['40', '80'],
        send: '{rst} {serial}',
        note: "Send RST + serial. The multiplier is the last letter of each worked station's suffix.",
        tip: 'Every Monday. Two short runs — the second one is 80m only.',
        rules: 'https://memorial-ok1wc.cz/index.php?page=rules2l',
        schedule: [
            weekly(1, '1630', '1729', ['40', '80']),
            weekly(1, '1900', '2030', ['80']),
        ],
    },
    {
        id: 'yota',
        name: 'YOTA Contest',
        short: 'YOTA',
        calendar: ['YOTA Contest'],
        cq: 'CQ YOTA',
        tier: 'major',
        bands: ['80', '40', '20', '15', '10'],
        send: '{rst} {age}',
        note: 'Send RST + your age. Youngsters (under 25) are the multipliers, so work as many as you can.',
        tip: 'Dates are announced yearly (typically spring, summer, and December).',
        rules: 'https://www.ham-yota.com/contest/',
        schedule: [
            dated('2026-07-19T10:00:00Z', '2026-07-19T22:00:00Z'),
            dated('2026-12-28T10:00:00Z', '2026-12-28T22:00:00Z'),
        ],
    },
    {
        id: 'cqww',
        name: 'CQ World-Wide DX Contest, CW',
        short: 'CQWW',
        calendar: ['CQ Worldwide DX Contest, CW'],
        cq: 'CQ TEST',
        tier: 'major',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{rst} {cq}',
        note: 'Send RST + your CQ zone (no serials). Most of Europe is zones 14, 15, 16 and 20.',
        tip: 'The big one — 48 hours, last full weekend of November. Zones are the multiplier.',
        rules: 'https://www.cqww.com/rules.htm',
        schedule: [
            annual(11, 'fullWeekend', 'last', 0, 48),
        ],
    },
    {
        id: 'wpx',
        name: 'CQ WPX Contest, CW',
        short: 'WPX',
        calendar: ['CQ WW WPX Contest, CW'],
        cq: 'CQ TEST',
        tier: 'major',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{rst} {serial}',
        note: 'Send RST + serial (from 001). Every unique prefix worked is a multiplier.',
        tip: 'Last full weekend of May. Prefixes are the mults, so serials climb fast.',
        rules: 'https://cqwpx.com/rules.htm',
        schedule: [
            annual(5, 'fullWeekend', 'last', 0, 48),
        ],
    },
    {
        id: 'arrldx',
        name: 'ARRL International DX Contest, CW',
        short: 'ARRL DX',
        calendar: ['ARRL Inter. DX Contest, CW'],
        cq: 'CQ TEST',
        tier: 'major',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{rst} {power}',
        sendFrom: {region: 'W/VE', send: '{rst} {spc}'},
        note: 'DX stations send RST + power in watts. W/VE stations send RST + their state or province.',
        tip: '3rd full weekend of February. You work only W/VE — they need your power figure.',
        rules: 'http://www.arrl.org/arrl-dx',
        schedule: [
            annual(2, 'fullWeekend', 3, 0, 48),
        ],
    },
    {
        id: 'iaru',
        name: 'IARU HF World Championship',
        short: 'IARU',
        calendar: ['IARU HF World Championship'],
        cq: 'CQ TEST',
        tier: 'major',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{rst} {itu}',
        note: 'Send RST + your ITU zone (not CQ zone). HQ and official stations send a society abbreviation instead.',
        tip: '2nd full weekend of July, 24 hours. HQ stations are juicy multipliers.',
        rules: 'http://www.arrl.org/iaru-hf-world-championship',
        schedule: [
            annual(7, 'fullWeekend', 2, 12, 24),
        ],
    },
    {
        id: 'aacw',
        name: 'All Asian DX Contest, CW',
        short: 'All Asian',
        calendar: ['All Asian DX Contest, CW'],
        cq: 'CQ AS',
        tier: 'major',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{rst} {age}',
        note: 'Send RST + your age as two digits. You work Asian stations only.',
        tip: '3rd full weekend of June. Age is the exchange — and it drives the mults.',
        rules: 'https://www.jarl.org/English/4_Library/A-4-3_Contests/2023AA_e.htm',
        schedule: [
            annual(6, 'fullWeekend', 3, 0, 48),
        ],
    },
    {
        id: 'spdx',
        name: 'SP DX Contest',
        short: 'SP DX',
        calendar: ['SP DX Contest'],
        cq: 'CQ SP',
        tier: 'regional',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{rst} {serial}',
        sendFrom: {region: 'SP', send: '{rst} {region}'},
        note: 'SP stations send RST + their province letter. DX stations send RST + serial and work only Poland.',
        tip: 'First full weekend of April. Polish province letters are the multipliers.',
        rules: 'https://spdxcontest.pzk.org.pl/',
        schedule: [
            annual(4, 'fullWeekend', 1, 15, 24),
        ],
    },
    {
        id: 'euhf',
        name: 'European HF Championship',
        short: 'EUHF',
        calendar: ['European HF Championship'],
        cq: 'CQ EUHF',
        tier: 'major',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{rst} {licensed}',
        note: 'Send RST + 2-digit year you were first licensed (e.g. 09 if licensed in 2009). Europe only.',
        tip: 'First Saturday of August, 1200–2359Z. Short but loud — year-licensed mults matter.',
        rules: 'https://euhf.s5cc.eu/euhfc_rules/',
        schedule: [
            annual(8, 'saturday', 1, 12, 12),
        ],
    },
    {
        id: 'waecw',
        name: 'WAE DX Contest, CW',
        short: 'WAE CW',
        calendar: ['WAE DX Contest, CW'],
        cq: 'CQ TEST',
        tier: 'major',
        bands: ['80', '40', '20', '15', '10'],
        send: '{rst} {serial}',
        note: 'Send RST + serial. As a European you work DX only, and QTCs (logged traffic) with them are bonus points.',
        tip: '2nd full weekend of August. Learn the QTC procedure — it doubles your points.',
        rules: 'https://www.darc.de/der-club/referate/conteste/wae-dx-contest/en/',
        schedule: [
            annual(8, 'fullWeekend', 2, 0, 48),
        ],
    },
    {
        id: 'cwopen',
        name: 'CW Open',
        short: 'CW Open',
        calendar: ['CWOps CW Open'],
        cq: 'CQ CWO',
        tier: 'sprint',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{serial} {name}',
        note: 'Send serial + name. Three separate 4-hour sessions, each scored on its own.',
        tip: 'First Saturday of September. Enter whichever of the three sessions fit your day.',
        rules: 'https://cwops.org/cw-open/',
        schedule: [
            annual(9, 'saturday', 1, 0, 4),
            annual(9, 'saturday', 1, 12, 4),
            annual(9, 'saturday', 1, 20, 4),
        ],
    },
    {
        id: 'cq160',
        name: 'CQ 160-Meter Contest, CW',
        short: 'CQ 160',
        calendar: ['CQ 160-Meter Contest, CW'],
        cq: 'CQ TEST',
        tier: 'major',
        bands: ['160'],
        send: '{rst} {cq}',
        sendFrom: {region: 'W/VE', send: '{rst} {spc}'},
        note: 'DX stations send RST + CQ zone. W/VE stations send RST + state or province.',
        tip: 'Last full weekend of January. Topband only — antenna and timing are everything.',
        rules: 'https://www.cq160.com/rules.htm',
        schedule: [
            annual(1, 'fullWeekend', 'last', -2, 48),
        ],
    },
    {
        id: 'stew',
        name: 'Stew Perry Topband Distance Challenge',
        short: 'Stew Perry',
        calendar: ['Stew Perry Topband Challenge'],
        cq: 'CQ STEW',
        tier: 'regional',
        bands: ['160'],
        send: '{grid}',
        note: 'Send only your 4-character grid square. Scoring is by distance between the two grids.',
        tip: 'Distance is everything — a far, rare grid is worth far more than a local one.',
        rules: 'http://www.kkn.net/stew/',
        schedule: [
            annual(12, 'fullWeekend', 'last', 15, 24),
        ],
    },
    {
        id: 'naqp',
        name: 'North American QSO Party, CW',
        short: 'NAQP',
        calendar: ['North American QSO Party, CW'],
        cq: 'CQ NA',
        tier: 'regional',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{name}',
        sendFrom: {region: 'W/VE', send: '{name} {spc}'},
        note: 'W/VE stations send name + state or province. DX stations outside North America send just their name.',
        tip: '100 W maximum, low-key and fun. As DX you simply hand out your name.',
        rules: 'https://www.ncjweb.com/naqp-rules/',
        schedule: [
            annual(1, 'saturday', 2, 18, 12),
            annual(8, 'saturday', 1, 18, 12),
        ],
    },
    {
        id: 'ttc',
        name: "Tuesday's Telegraphy Contest",
        short: 'TTC',
        calendar: ["Tuesday's Telegraphy Contest"],
        cq: 'TEST TTC',
        tier: 'sprint',
        bands: ['80', '40'],
        send: '{rst} {serial}',
        note: 'Send RST + serial. Same station may be worked again each 15-minute period (4 periods per hour).',
        tip: 'Every Tuesday 1930–2030Z on 80/40. Call TEST TTC. Organized by SPCWC.',
        rules: 'https://spcwc.pl/ttc/rules/en',
        schedule: [
            weekly(2, '1930', '2030'),
        ],
    },
    {
        id: 'awt',
        name: 'A1Club AWT',
        short: 'AWT',
        calendar: ['A1Club AWT'],
        cq: 'CQ AWT',
        tier: 'sprint',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{rst} {name}',
        note: 'Send RST + your CW name (handle). First 15 minutes are QRS (≤15 wpm).',
        tip: 'Every Wednesday 1145–1300Z. Friendly JA-sponsored weekly test open to everyone.',
        rules: 'https://a1club.org/contest/awt/',
        schedule: [
            weekly(3, '1145', '1300'),
        ],
    },
    {
        id: 'mt40',
        name: 'Mini-Test 40',
        short: 'MT40',
        calendar: ['Mini-Test 40'],
        cq: 'CQ MT',
        tier: 'sprint',
        bands: ['40'],
        send: '{rst} {serial}',
        note: '40m only. RST + serial. Same station once per 10-minute period.',
        tip: 'Every Wednesday 1700–1759Z on 40m.',
        rules: 'http://minitest.narod.ru/',
        schedule: [
            weekly(3, '1700', '1759', ['40']),
        ],
    },
    {
        id: 'mt80',
        name: 'Mini-Test 80',
        short: 'MT80',
        calendar: ['Mini-Test 80'],
        cq: 'CQ MT',
        tier: 'sprint',
        bands: ['80'],
        send: '{rst} {serial}',
        note: '80m only. RST + serial. Same station once per 10-minute period.',
        tip: 'Every Wednesday 1800–1859Z on 80m — right after Mini-Test 40.',
        rules: 'http://minitest.narod.ru/',
        schedule: [
            weekly(3, '1800', '1859', ['80']),
        ],
    },
    {
        id: 'nccc',
        name: 'NCCC Sprint',
        short: 'NS',
        calendar: ['NCCC Sprint', 'NCCC Sprint Ladder'],
        cq: 'CQ NS',
        tier: 'sprint',
        bands: ['160', '80', '40', '20', '15', '10'],
        send: '{serial} {name} {spc}',
        note: 'Send serial + name + QTH (state/province/country). Very short 30-minute sprint.',
        tip: 'Typically Friday 0230–0300Z (Thursday evening NA). Fast and brief.',
        rules: 'https://ncccsprint.com/',
        schedule: [
            weekly(5, '0230', '0300'),
        ],
    },
    {
        id: 'arrl160',
        name: 'ARRL 160-Meter Contest',
        short: 'ARRL 160',
        calendar: ['ARRL 160-Meter Contest'],
        cq: 'CQ TEST',
        tier: 'regional',
        bands: ['160'],
        send: '{rst}',
        sendFrom: {region: 'W/VE', send: '{rst} {section}'},
        note: 'DX stations send RST only. W/VE stations add their ARRL/RAC section.',
        tip: 'First full weekend of December, CW only. Work the W/VE pileups on topband.',
        rules: 'http://www.arrl.org/160-meter',
        schedule: [
            annual(12, 'fullWeekend', 1, -2, 42),
        ],
    },
];
