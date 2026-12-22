// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// The contests page of the dashboard and the one-line contest bar on the
// propagation page. Both only render the agenda built by contests.js.

import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as Contests from './contests.js';
import * as Model from './model.js';
import * as W from './widgets.js';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

const SESSION_ROWS = 9;
const UPCOMING_ROWS = 4;

const title = session => session.contest.short ?? session.contest.name;

function countdown(ms) {
    return ms < 2 * DAY ? W.fmtDuration(ms) : `${Math.round(ms / DAY)} days`;
}

function setState(label, session) {
    label.text = session.live ? '● ON THE AIR' : '● NEXT';
    W.setCondition(label, session.live ? 'excellent' : 'fair', 'hfp-c-');
}

function setBand(pill, band) {
    pill.visible = !!band;
    if (!band)
        return;
    pill.text = band.id;
    W.setCondition(pill, band.score === null ? null : Model.conditionFor(band.score));
}

/**
 * The page behind the "Contests" tab.
 */
export class ContestPage {
    /**
     * @param {object} callbacks - what the buttons do
     * @param {Function} callbacks.openUri - open a web page
     * @param {Function} callbacks.openPreferences - open the settings
     */
    constructor({openUri, openPreferences}) {
        this._openUri = openUri;

        this.actor = W.vbox({style_class: 'hfp-page', x_expand: true});

        const cards = W.hbox({style_class: 'hfp-contest-cards'});
        this._cards = [this._buildCard(cards), this._buildCard(cards)];
        this.actor.add_child(cards);

        this.actor.add_child(this._buildSessions());
        this.actor.add_child(this._buildUpcoming());

        this._setupButton = new St.Button({
            style_class: 'hfp-link',
            can_focus: true,
            x_align: Clutter.ActorAlign.START,
            label: 'Fill in your station in the settings to replace the values in [brackets]',
        });
        this._setupButton.connect('clicked', openPreferences);
        this.actor.add_child(this._setupButton);
    }

    _buildCard(parent) {
        const box = W.vbox({style_class: 'hfp-card hfp-contest-card'});

        const head = W.hbox({style_class: 'hfp-card-head'});
        const state = W.label('', 'hfp-contest-state', {x_expand: true});
        const time = W.label('', 'hfp-card-aside');
        head.add_child(state);
        head.add_child(time);
        box.add_child(head);

        const names = W.hbox({style_class: 'hfp-contest-names'});
        const short = W.label('', 'hfp-contest-title', {ellipsize: true});
        const name = W.label('', 'hfp-contest-name', {ellipsize: true, x_expand: true});
        names.add_child(short);
        names.add_child(name);
        box.add_child(names);

        const sendRow = W.hbox({style_class: 'hfp-contest-names'});
        sendRow.add_child(W.label('YOU SEND', 'hfp-best-key'));
        const send = W.label('', 'hfp-contest-send', {ellipsize: true});
        const call = W.label('', 'hfp-contest-name', {x_expand: true});
        sendRow.add_child(send);
        sendRow.add_child(call);
        box.add_child(sendRow);

        const bandRow = W.hbox({style_class: 'hfp-best-row'});
        bandRow.add_child(W.label('BANDS', 'hfp-best-key'));
        const bands = W.hbox({style_class: 'hfp-chips'});
        bandRow.add_child(bands);
        box.add_child(bandRow);

        const paragraph = () => {
            const l = W.label('', 'hfp-contest-note');
            l.clutter_text.line_wrap = true;
            l.clutter_text.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
            box.add_child(l);
            return l;
        };
        const card = {box, state, time, short, name, send, call, bandRow, bands, note: paragraph(), tip: paragraph(), uri: null};

        box.add_child(new St.Widget({y_expand: true}));
        card.rules = new St.Button({
            style_class: 'hfp-link',
            can_focus: true,
            x_align: Clutter.ActorAlign.END,
            label: 'Rules ↗',
        });
        card.rules.connect('clicked', () => this._openUri(card.uri));
        box.add_child(card.rules);

        parent.add_child(box);
        return card;
    }

    _buildSessions() {
        const {card, aside} = W.card('Next 24 hours');
        this._sessionsAside = aside;

        const head = W.hbox({style_class: 'hfp-band-row hfp-band-head'});
        head.add_child(W.label('CONTEST', 'hfp-contest-col-name hfp-col-key'));
        head.add_child(W.label('TIME', 'hfp-contest-col-time hfp-col-key'));
        const hours = W.hbox({style_class: 'hfp-col-strip hfp-hours'});
        this._hourLabels = [];
        for (let i = 0; i < 8; i++) {
            const l = W.label('', 'hfp-hour-label');
            hours.add_child(l);
            this._hourLabels.push(l);
        }
        head.add_child(hours);
        head.add_child(W.label('BEST', 'hfp-contest-col-best hfp-col-key'));
        head.add_child(W.label('YOU SEND', 'hfp-col-key'));
        card.add_child(head);

        const rows = W.vbox({style_class: 'hfp-band-rows'});
        this._sessionRows = [];
        for (let i = 0; i < SESSION_ROWS; i++) {
            const {row, names, time} = this._buildRow(rows);
            const strip = new W.HeatStrip();
            row.add_child(strip);
            const bestBox = W.hbox({style_class: 'hfp-contest-col-best'});
            const best = W.label('', 'hfp-pill');
            bestBox.add_child(best);
            row.add_child(bestBox);
            const send = W.label('', 'hfp-contest-row-send', {ellipsize: true, x_expand: true});
            row.add_child(send);
            this._sessionRows.push({row, names, time, strip, best, send});
        }
        card.add_child(rows);

        this._noSessions = W.label('No contest in the next 24 hours', 'hfp-chip-empty');
        card.add_child(this._noSessions);
        return card;
    }

    _buildUpcoming() {
        const {card} = W.card('Bigger contests coming up');
        const rows = W.vbox({style_class: 'hfp-band-rows'});
        this._upcomingRows = [];
        for (let i = 0; i < UPCOMING_ROWS; i++) {
            const {row, names, time} = this._buildRow(rows, 'hfp-contest-col-date');
            const detail = W.label('', 'hfp-contest-name', {ellipsize: true, x_expand: true});
            row.add_child(detail);
            const send = W.label('', 'hfp-contest-row-send hfp-contest-col-send', {ellipsize: true});
            row.add_child(send);
            this._upcomingRows.push({row, names, time, detail, send});
        }
        card.add_child(rows);
        this._upcomingCard = card;
        return card;
    }

    _buildRow(parent, timeClass = 'hfp-contest-col-time') {
        const row = W.hbox({style_class: 'hfp-band-row'});
        const box = W.hbox({style_class: 'hfp-contest-col-name'});
        const short = W.label('', 'hfp-band-name', {ellipsize: true});
        const name = W.label('', 'hfp-contest-name', {ellipsize: true, x_expand: true});
        box.add_child(short);
        box.add_child(name);
        row.add_child(box);
        const time = W.label('', `hfp-contest-time ${timeClass}`);
        row.add_child(time);
        parent.add_child(row);
        return {row, names: {short, name}, time};
    }

    _setNames(names, session) {
        names.short.text = title(session);
        names.name.text = session.contest.short ? session.contest.name : '';
        names.name.visible = !!session.contest.short;
    }

    _setSend(label, session) {
        label.text = session.send ?? 'see rules';
        if (session.send)
            label.remove_style_class_name('hfp-contest-unknown');
        else
            label.add_style_class_name('hfp-contest-unknown');
    }

    /**
     * @param {object} view - what to show
     * @param {number} view.now - ms since epoch
     * @param {Array<object>} view.agenda - from Contests.buildAgenda()
     * @param {object|null} view.forecast - from Model.buildForecast()
     * @param {Function} view.format - (ms, format) => text
     * @param {string} view.zone - "UTC" or "local time"
     */
    update({now, agenda, forecast, format, zone}) {
        const range = s => `${format(s.start, '%H:%M')}–${format(s.end, '%H:%M')}`;

        const featured = Contests.featured(agenda, this._cards.length);
        this._cards.forEach((card, i) => this._updateCard(card, featured[i], now, range));

        const dayStart = Math.floor(now / HOUR) * HOUR;
        const today = agenda.filter(s => s.start < dayStart + DAY);
        const hidden = today.length - SESSION_ROWS;
        this._sessionsAside.text = `${hidden > 0 ? `${hidden} more · ` : ''}Colour: best contest band from your station · ${zone}`;
        this._noSessions.visible = today.length === 0;
        this._hourLabels.forEach((l, i) => {
            l.text = format(dayStart + i * 3 * HOUR, '%H');
        });
        const midnight = [...Array(24).keys()].find(i => i > 0 && format(dayStart + i * HOUR, '%H') === '00') ?? -1;
        this._sessionRows.forEach((r, i) => {
            const s = today[i];
            r.row.visible = !!s;
            if (!s)
                return;
            this._setNames(r.names, s);
            r.time.text = range(s);
            const strip = Contests.sessionStrip(s, forecast);
            r.strip.setData(strip.scores, strip.range, midnight);
            setBand(r.best, s.best);
            this._setSend(r.send, s);
        });

        const upcoming = agenda.filter(s => s.big && s.start >= dayStart + DAY).slice(0, UPCOMING_ROWS);
        this._upcomingCard.visible = upcoming.length > 0;
        this._upcomingRows.forEach((r, i) => {
            const s = upcoming[i];
            r.row.visible = !!s;
            if (!s)
                return;
            this._setNames(r.names, s);
            r.time.text = format(s.start, '%a %-d %b %H:%M');
            const bands = s.bands.length > 0 ? ` · ${s.bands.join(' ')} m` : '';
            r.detail.text = `in ${countdown(s.start - now)} · ${Math.round((s.end - s.start) / HOUR)} h${bands}`;
            this._setSend(r.send, s);
        });

        const shown = [...featured, ...today.slice(0, SESSION_ROWS), ...upcoming];
        this._setupButton.visible = shown.some(s => s.send?.includes('['));
    }

    _updateCard(card, session, now, range) {
        card.box.visible = !!session;
        if (!session)
            return;
        const {contest} = session;
        setState(card.state, session);
        card.time.text = session.live
            ? `ends in ${countdown(session.end - now)}`
            : `starts in ${countdown(session.start - now)}`;
        card.short.text = title(session);
        card.name.text = contest.short ? `${contest.name} · ${range(session)}` : range(session);
        this._setSend(card.send, session);
        card.call.text = contest.cq ? `call: ${contest.cq}` : '';

        card.bands.destroy_all_children();
        for (const band of session.bandScores) {
            const pill = W.label('', 'hfp-pill hfp-chip');
            setBand(pill, band);
            card.bands.add_child(pill);
        }
        card.bandRow.visible = session.bandScores.length > 0;
        card.note.text = contest.note;
        card.tip.text = contest.tip;
        card.uri = contest.rules;
        card.rules.visible = !!contest.rules;
    }
}

/**
 * One line about the current contest on the propagation page.
 */
export class ContestBar {
    /**
     * @param {Function} onClicked - open the contests page
     */
    constructor(onClicked) {
        const box = W.hbox({style_class: 'hfp-contest-bar-box'});
        this._state = W.label('', 'hfp-contest-state');
        this._title = W.label('', 'hfp-band-name', {ellipsize: true});
        this._detail = W.label('', 'hfp-contest-time', {ellipsize: true, x_expand: true});
        this._next = W.label('', 'hfp-contest-name');
        for (const l of [this._state, this._title, this._detail, this._next])
            box.add_child(l);
        this.actor = new St.Button({
            style_class: 'hfp-contest-bar',
            can_focus: true,
            x_expand: true,
            x_align: Clutter.ActorAlign.FILL,
            child: box,
        });
        this.actor.connect('clicked', onClicked);
    }

    /**
     * @param {object} view - see ContestPage.update()
     */
    update({now, agenda, format}) {
        const [session, next] = Contests.featured(agenda, 2);
        this._state.visible = !!session;
        if (!session) {
            this._title.text = 'No contest planned';
            this._detail.text = '';
            this._next.text = '';
            return;
        }
        setState(this._state, session);
        this._title.text = title(session);

        const detail = [session.live
            ? `until ${format(session.end, '%H:%M')}`
            : `${format(session.start, '%a %H:%M')}, in ${countdown(session.start - now)}`];
        if (session.send)
            detail.push(`send ${session.send}`);
        if (session.best) {
            detail.push(Model.conditionFor(session.best.score) === 'closed'
                ? 'contest bands closed'
                : `best on ${session.best.id}`);
        }
        this._detail.text = detail.join(' · ');

        if (!next)
            this._next.text = '›';
        else if (next.live)
            this._next.text = `also ${title(next)} ›`;
        else
            this._next.text = `then ${title(next)} at ${format(next.start, '%H:%M')} ›`;
        this.actor.accessible_name = `Contests: ${title(session)}, ${this._detail.text}`;
    }
}
