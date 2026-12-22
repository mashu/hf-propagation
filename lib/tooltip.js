// SPDX-FileCopyrightText: 2025 Mateusz Kaduk
// SPDX-License-Identifier: GPL-3.0-or-later

// Tooltips. St has none of its own, so this is one popup that moves to
// whichever widget the pointer or the keyboard focus is on.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import * as W from './widgets.js';

const SHOW_DELAY = 400;
const FADE_TIME = 120;
const GAP = 6;

function paragraph(text, styleClass) {
    // Keep a number and its unit on one line.
    const label = W.label(text.replace(/(\d) (?=(?:m|cm|MHz|dB|h)\b)/g, '$1\u00a0'), styleClass);
    label.clutter_text.line_wrap = true;
    label.clutter_text.line_wrap_mode = Pango.WrapMode.WORD_CHAR;
    return label;
}

export class Tooltips {
    constructor() {
        this._actor = W.vbox({style_class: 'hfp-tooltip', visible: false, reactive: false});
        Main.uiGroup.add_child(this._actor);
        this._source = null;
        this._timer = 0;
    }

    /**
     * Give a widget a tooltip.
     *
     * @param {St.Widget} widget - what to point at
     * @param {Function} getContent - returns {title, text, rows, hint} with rows of
     *   {condition, key, text, current}, or null for no tooltip. Called when it is shown.
     * @param {object} [options] - behaviour
     * @param {boolean} [options.focusable] - also show it with the keyboard
     */
    attach(widget, getContent, {focusable = false} = {}) {
        widget.reactive = true;
        widget.track_hover = true;
        widget.connect('notify::hover', () => {
            if (widget.hover)
                this._schedule(widget, getContent);
            else
                this.hide(widget);
        });
        if (focusable) {
            widget.can_focus = true;
            widget.connect('key-focus-in', () => this._schedule(widget, getContent));
            widget.connect('key-focus-out', () => this.hide(widget));
        }
        widget.connect('notify::mapped', () => this.hide(widget));
        widget.connect('destroy', () => this.hide(widget));
    }

    _schedule(widget, getContent) {
        this.hide();
        this._source = widget;
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, SHOW_DELAY, () => {
            this._timer = 0;
            const content = getContent();
            if (content && widget.mapped)
                this._show(widget, content);
            return GLib.SOURCE_REMOVE;
        });
    }

    _show(widget, {title, text, rows = [], hint}) {
        const tip = this._actor;
        tip.destroy_all_children();
        tip.add_child(paragraph(title, 'hfp-tooltip-title'));
        if (text)
            tip.add_child(paragraph(text, 'hfp-tooltip-text'));
        if (rows.length > 0) {
            const list = W.vbox({style_class: 'hfp-tooltip-rows'});
            for (const r of rows) {
                const row = W.hbox({style_class: `hfp-tooltip-row${r.current ? ' hfp-tooltip-current' : ''}`});
                row.add_child(new St.Widget({
                    style_class: `hfp-tooltip-dot hfp-dot-${r.condition}`,
                    y_align: Clutter.ActorAlign.CENTER,
                }));
                row.add_child(W.label(r.key, 'hfp-tooltip-key'));
                const label = paragraph(r.text, 'hfp-tooltip-text');
                label.x_expand = true;
                row.add_child(label);
                list.add_child(row);
            }
            tip.add_child(list);
        }
        if (hint)
            tip.add_child(paragraph(hint, 'hfp-tooltip-hint'));

        Main.uiGroup.set_child_above_sibling(tip, null);
        tip.remove_all_transitions();
        tip.opacity = 0;
        tip.show();

        const [x, y] = widget.get_transformed_position();
        const [w, h] = widget.get_transformed_size();
        const [, , width, height] = tip.get_preferred_size();
        const monitor = Main.layoutManager.findMonitorForActor(widget) ?? Main.layoutManager.primaryMonitor;
        const left = x + (w - width) / 2;
        const below = y + h + GAP;
        const fits = below + height <= monitor.y + monitor.height - GAP;
        tip.set_position(
            Math.round(Math.max(monitor.x + GAP, Math.min(monitor.x + monitor.width - width - GAP, left))),
            Math.round(fits ? below : Math.max(monitor.y + GAP, y - height - GAP)));
        tip.ease({opacity: 255, duration: FADE_TIME, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
    }

    /**
     * @param {St.Widget|null} [widget] - only hide the tooltip of this widget
     */
    hide(widget = null) {
        if (widget && widget !== this._source)
            return;
        this._source = null;
        if (this._timer) {
            GLib.source_remove(this._timer);
            this._timer = 0;
        }
        this._actor?.remove_all_transitions();
        this._actor?.hide();
    }

    destroy() {
        this.hide();
        this._actor.destroy();
        this._actor = null;
    }
}
