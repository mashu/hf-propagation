// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// What the values in the dashboard mean. The levels give a value its caption
// and colour, and the same levels are listed in its tooltip.
//
// This module does not use GNOME Shell, so tests/explain.js can run it.

// Levels from the highest value down: the first with `min` <= value applies.
const METRICS = {
    index: {
        title: 'HF index',
        text: 'Average score of the four best HF bands at your station right now, from 0 to 100.',
        hint: 'It rates the bands as a whole. The band outlook shows which band to use.',
        levels: [
            {min: 72, range: '72–100', label: 'Excellent', condition: 'excellent', means: 'long distance contacts are easy'},
            {min: 52, range: '52–71', label: 'Good', condition: 'good', means: 'several bands are open'},
            {min: 33, range: '33–51', label: 'Fair', condition: 'fair', means: 'pick the band and time with care'},
            {min: 15, range: '15–32', label: 'Poor', condition: 'poor', means: 'weak signals, short openings'},
            {min: 0, range: '0–14', label: 'Closed', condition: 'closed', means: 'hardly any propagation'},
        ],
    },
    sfi: {
        title: 'Solar flux (SFI)',
        text: 'Radio noise of the Sun at 10.7 cm. It follows the radiation that ionises the F layer: ' +
            'the higher the flux, the higher the bands that open.',
        hint: 'It changes slowly. Several days of high flux help more than one peak.',
        levels: [
            {min: 200, range: '200 and up', label: 'Very high', condition: 'excellent', means: '10 m open worldwide by day, 6 m at times'},
            {min: 150, range: '150–199', label: 'High', condition: 'excellent', means: '12 m and 10 m open on most days'},
            {min: 120, range: '120–149', label: 'Good', condition: 'good', means: '15 m opens daily, 10 m on good days'},
            {min: 90, range: '90–119', label: 'Moderate', condition: 'fair', means: '20 m and 17 m by day, 15 m at times'},
            {min: 0, range: 'below 90', label: 'Low', condition: 'poor', means: 'stay on 20 m and lower bands'},
        ],
    },
    ssn: {
        title: 'Sunspot number',
        text: 'Daily count of sunspots and sunspot groups. More sunspots mean more ionisation, just like a higher solar flux.',
        hint: '“Effective” is the sunspot number that matches today’s solar flux. The band outlook uses that one.',
        levels: [
            {min: 160, range: '160 and up', label: 'Very high', condition: 'excellent', means: 'peak of a strong solar cycle'},
            {min: 105, range: '105–159', label: 'High', condition: 'excellent', means: 'upper bands open on most days'},
            {min: 70, range: '70–104', label: 'Good', condition: 'good', means: '15 m opens daily'},
            {min: 35, range: '35–69', label: 'Moderate', condition: 'fair', means: '20 m and 17 m carry the DX'},
            {min: 0, range: 'below 35', label: 'Low', condition: 'poor', means: 'near solar minimum, use the lower bands'},
        ],
    },
    kp: {
        title: 'K index (Kp)',
        text: 'Disturbance of the Earth’s magnetic field over 3 hours, from 0 to 9. Low is good for HF.',
        hint: 'The bars in the dashboard show the last 24 hours and, faded, the forecast.',
        levels: [
            {min: 7, range: '7–9', label: 'Severe storm', condition: 'closed', means: 'HF may fail for hours, aurora at lower latitudes'},
            {min: 5, range: '5–6', label: 'Storm', condition: 'poor', means: 'lower MUF, polar paths closed, try 6 m aurora'},
            {min: 4, range: '4', label: 'Active', condition: 'fair', means: 'polar paths weak and fluttery'},
            {min: 3, range: '3', label: 'Unsettled', condition: 'good', means: 'small losses on northern paths'},
            {min: 0, range: '0–2', label: 'Quiet', condition: 'excellent', means: 'best for polar paths and the low bands'},
        ],
    },
    a: {
        title: 'A index',
        text: 'Average magnetic disturbance of a whole day. K tells what happens now, A how the day was.',
        hint: 'A low A over several days is the best time for DX on 160 m and 80 m.',
        levels: [
            {min: 50, range: '50 and up', label: 'Major storm', condition: 'closed', means: 'expect days with poor HF'},
            {min: 30, range: '30–49', label: 'Minor storm', condition: 'poor', means: 'polar paths mostly closed'},
            {min: 16, range: '16–29', label: 'Active', condition: 'fair', means: 'weaker signals at high latitudes'},
            {min: 8, range: '8–15', label: 'Unsettled', condition: 'good', means: 'little effect'},
            {min: 0, range: '0–7', label: 'Quiet', condition: 'excellent', means: 'stable paths'},
        ],
    },
    xray: {
        title: 'X-ray flux',
        text: 'X-rays from solar flares, measured by the GOES satellites. Each letter is ten times stronger than the one ' +
            'before. Flares make the D layer absorb signals on the sunlit side of the Earth.',
        hint: 'Low bands suffer first and recover last. During a blackout try higher bands or paths in the dark.',
        levels: [
            {min: 1e-4, range: 'X', label: 'Strong flare', condition: 'closed', means: 'blackout by day for an hour or more'},
            {min: 1e-5, range: 'M', label: 'Medium flare', condition: 'poor', means: 'fade-outs by day for minutes'},
            {min: 1e-6, range: 'C', label: 'Small flares', condition: 'fair', means: 'little or no effect'},
            {min: 0, range: 'A, B', label: 'Quiet', condition: 'excellent', means: 'no effect'},
        ],
    },
    wind: {
        title: 'Solar wind',
        text: 'Speed of the particles that stream from the Sun past the Earth.',
        hint: 'Fast wind alone does little. Together with a southward Bz it starts magnetic storms.',
        levels: [
            {min: 700, range: '700 and up', label: 'Very fast', condition: 'poor', means: 'storms are likely'},
            {min: 500, range: '500–699', label: 'Elevated', condition: 'fair', means: 'K may rise'},
            {min: 0, range: 'below 500', label: 'Normal', condition: 'excellent', means: 'no effect'},
        ],
    },
    // Levels of the southward part, −Bz
    bz: {
        title: 'Bz',
        text: 'North–south direction of the magnetic field in the solar wind. When it points south (negative), ' +
            'energy enters the Earth’s magnetic field.',
        hint: 'It is measured up to an hour before the wind arrives, so it warns you before K rises.',
        levels: [
            {min: 10, range: '−10 or lower', label: 'Strongly south', condition: 'poor', means: 'a storm is likely if it lasts'},
            {min: 5, range: '−5 to −10', label: 'Southward', condition: 'fair', means: 'K rises if it lasts for hours'},
            {min: Number.MIN_VALUE, range: '0 to −5', label: 'Slightly south', condition: 'good', means: 'little effect'},
            {min: -Infinity, range: '0 or higher', label: 'Northward', condition: 'excellent', means: 'the Earth is shielded'},
        ],
    },
    protons: {
        title: 'Proton flux',
        text: 'Fast protons after large flares. They follow the magnetic field to the poles and absorb signals there.',
        hint: 'Avoid paths over the poles during a radiation storm. Other paths are not affected.',
        levels: [
            {min: 1000, range: '1000 and up', label: 'S3+ · Radiation storm', condition: 'poor', means: 'polar paths closed for days'},
            {min: 100, range: '100–999', label: 'S2 · Radiation storm', condition: 'poor', means: 'polar paths mostly closed'},
            {min: 10, range: '10–99', label: 'S1 · Radiation storm', condition: 'fair', means: 'polar paths weak'},
            {min: 0, range: 'below 10', label: 'S0 · Quiet', condition: 'excellent', means: 'no effect'},
        ],
    },
    muf: {
        title: 'Local MUF',
        text: 'Highest frequency that the F layer above you bends back to Earth, for a hop of 3000 km.',
        hint: 'Signals are strongest just below the MUF, at about 85 % of it.',
        levels: [
            {min: 28, range: '28 MHz and up', label: '10 m open', condition: 'excellent', means: 'all HF bands can work'},
            {min: 21, range: '21–28 MHz', label: '15 m open', condition: 'excellent', means: '15 m and lower bands'},
            {min: 14, range: '14–21 MHz', label: '20 m open', condition: 'good', means: '20 m and lower bands'},
            {min: 7, range: '7–14 MHz', label: '40 m open', condition: 'fair', means: '40 m and lower, 30 m at times'},
            {min: 0, range: 'below 7 MHz', label: 'Low', condition: 'poor', means: '80 m and 160 m only'},
        ],
    },
    fof2: {
        title: 'Critical frequency (foF2)',
        text: 'Highest frequency that comes back when it is sent straight up. Below about 90 % of it you can ' +
            'work stations nearby, up to a few hundred km (NVIS).',
        hint: 'If you cannot hear nearby stations, move to a lower band.',
        levels: [
            {min: 7.9, range: '7.9 MHz and up', label: '40 m', condition: 'excellent', means: 'and lower bands work nearby'},
            {min: 6, range: '6–7.9 MHz', label: '60 m', condition: 'good', means: 'and lower bands work nearby'},
            {min: 4.1, range: '4.1–6 MHz', label: '80 m', condition: 'fair', means: 'and 160 m work nearby'},
            {min: 0, range: 'below 4.1 MHz', label: '160 m', condition: 'poor', means: 'is the only band for nearby stations'},
        ],
    },
    absorption: {
        title: 'Absorption',
        text: 'Loss in the D layer for one hop at 10 MHz. It is highest at noon and after flares, and gone at night.',
        hint: 'Losses fall quickly with frequency: at 20 MHz they are about a quarter of those at 10 MHz.',
        levels: [
            {min: 14, range: '14 dB and up', label: 'Severe', condition: 'poor', means: 'only the highest open bands work'},
            {min: 7, range: '7–14 dB', label: 'High', condition: 'fair', means: '80 m and 40 m are weak'},
            {min: 3, range: '3–7 dB', label: 'Moderate', condition: 'good', means: '160 m and 80 m are weak'},
            {min: 0, range: 'below 3 dB', label: 'Low', condition: 'excellent', means: 'low bands can work'},
        ],
    },
    noise: {
        title: 'Noise floor',
        text: 'Noise that your S-meter should show on 20 m with an SSB filter, for the noise environment in the settings.',
        hint: 'A 500 Hz CW filter lowers it by about one S-unit. If your meter shows much more, look for a noise source nearby.',
        levels: [
            {min: 8, range: 'S8 and up', label: 'Noisy', condition: 'poor', means: 'weak stations are lost'},
            {min: 6, range: 'S6–S7', label: 'Noticeable', condition: 'fair', means: 'hard for weak stations'},
            {min: 0, range: 'S0–S5', label: 'Low', condition: 'excellent', means: 'good for weak signals'},
        ],
    },
    R: {
        title: 'Radio blackouts (R)',
        text: 'NOAA scale for solar flares. They black out HF on the sunlit side of the Earth.',
        hint: 'It lasts from minutes to a few hours. The dark side is not affected.',
        levels: [
            {min: 3, range: 'R3–R5', label: 'Strong', condition: 'closed', means: 'no HF by day for an hour or more'},
            {min: 2, range: 'R2', label: 'Moderate', condition: 'poor', means: 'fade-outs of tens of minutes'},
            {min: 1, range: 'R1', label: 'Minor', condition: 'fair', means: 'low bands weaker by day'},
            {min: 0, range: 'R0', label: 'None', condition: 'excellent', means: 'no flare effects'},
        ],
    },
    S: {
        title: 'Solar radiation storms (S)',
        text: 'NOAA scale for fast protons from the Sun. They absorb HF near the poles.',
        hint: 'Only paths over the poles are affected, sometimes for days.',
        levels: [
            {min: 3, range: 'S3–S5', label: 'Strong', condition: 'closed', means: 'polar paths closed'},
            {min: 2, range: 'S2', label: 'Moderate', condition: 'poor', means: 'polar paths mostly closed'},
            {min: 1, range: 'S1', label: 'Minor', condition: 'fair', means: 'polar paths weaker'},
            {min: 0, range: 'S0', label: 'None', condition: 'excellent', means: 'no effect'},
        ],
    },
    G: {
        title: 'Geomagnetic storms (G)',
        text: 'NOAA scale for magnetic storms. G1 starts at K 5, G5 is K 9.',
        hint: 'Paths to the south hold out longest. Aurora can open 6 m and 10 m.',
        levels: [
            {min: 3, range: 'G3–G5', label: 'Strong', condition: 'closed', means: 'HF may fail for hours or days'},
            {min: 2, range: 'G2', label: 'Moderate', condition: 'poor', means: 'high-latitude paths closed'},
            {min: 1, range: 'G1', label: 'Minor', condition: 'fair', means: 'polar paths weak'},
            {min: 0, range: 'G0', label: 'None', condition: 'excellent', means: 'quiet field'},
        ],
    },
    window: {
        title: 'Usable window',
        text: 'Frequencies between the lowest usable frequency (LUF), where absorption takes over, and the MUF. ' +
            'The white line is foF2.',
        hint: 'Bands in the green part work best. Bands above the window are closed.',
        levels: [],
    },
    greyline: {
        title: 'Grey line',
        text: 'The zone between day and night. Absorption is already gone while the F layer is still ionised, ' +
            'so the low bands reach much further.',
        hint: 'Try 160 m, 80 m and 40 m along the grey line on the map while it passes over you.',
        levels: [],
    },
};

const levelOf = (levels, value) => levels.find(l => value >= l.min);

/**
 * @param {string} key - key of METRICS
 * @param {number|null|undefined} value - current value, for bz the southward part
 * @returns {{label: string, condition: string|null}} caption and colour, empty without a value
 */
export function levelFor(key, value) {
    if (!Number.isFinite(value))
        return {label: '', condition: null};
    const {label, condition} = levelOf(METRICS[key].levels, value) ?? METRICS[key].levels.at(-1);
    return {label, condition};
}

/**
 * Contents of a tooltip.
 *
 * @param {string} key - key of METRICS
 * @param {number|null|undefined} [value] - current value, see levelFor()
 * @returns {{title: string, text: string, hint: string, rows: Array<{condition: string,
 *   key: string, text: string, current: boolean}>}}
 */
export function explain(key, value = null) {
    const {title, text, hint, levels} = METRICS[key];
    const current = Number.isFinite(value) ? levelOf(levels, value) : null;
    return {
        title,
        text,
        hint,
        rows: levels.map(l => ({
            condition: l.condition,
            key: l.range,
            text: `${l.label}${/^\d+ m$/.test(l.label) ? '' : ':'} ${l.means}`,
            current: l === current,
        })),
    };
}

export const EXPLAINED = Object.keys(METRICS);
