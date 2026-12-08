/*
 * GNOME Shell Extension: PiP on top
 * Developer: Rafostar
 *
 * Reworked for GNOME Shell 50/51: windows are tracked globally via
 * display::window-created instead of per-workspace signals, and per-window
 * state is kept in a Map instead of expando properties on GObject wrappers.
 */

import Meta from 'gi://Meta';
import {Extension, gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';

const PIP_TITLES = [
  'Picture-in-Picture',
  'Picture in picture',
  'Picture-in-picture',
  'Picture in Picture',
  /* Telegram support */
  'TelegramDesktop',
];

const PIP_SUFFIXES = [
  ' - PiP',
  /* Yandex.Browser support YouTube */
  ' - YouTube',
];

export default class PipOnTop extends Extension
{
  enable()
  {
    /* Meta.Window -> { titleId, unmanagedId, pipAble } */
    this._windows = new Map();

    this.settings = this.getSettings();
    this._settingsChangedId = this.settings.connect(
      'changed::stick', () => this._recheckAll());

    this._windowCreatedId = global.display.connect(
      'window-created', (_display, window) => this._trackWindow(window));

    for (const actor of global.get_window_actors()) {
      if (actor.meta_window)
        this._trackWindow(actor.meta_window);
    }
  }

  disable()
  {
    if (this._windowCreatedId) {
      global.display.disconnect(this._windowCreatedId);
      this._windowCreatedId = 0;
    }

    if (this.settings) {
      this.settings.disconnect(this._settingsChangedId);
      this._settingsChangedId = 0;
      this.settings = null;
    }

    for (const [window, data] of this._windows) {
      if (data.pipAble) {
        try {
          if (window.is_above())
            window.unmake_above();
          if (window.is_on_all_workspaces())
            window.unstick();
        } catch (e) {
          /* Window may already be gone */
        }
      }
      this._disconnectWindow(window, data);
    }
    this._windows.clear();
    this._windows = null;
  }

  _trackWindow(window)
  {
    if (!window || this._windows.has(window))
      return;

    const type = window.get_window_type();
    if (type !== Meta.WindowType.NORMAL
        && type !== Meta.WindowType.DIALOG
        && type !== Meta.WindowType.UTILITY)
      return;

    const data = {pipAble: false, titleId: 0, unmanagedId: 0};
    data.titleId = window.connect_after(
      'notify::title', () => this._checkTitle(window));
    data.unmanagedId = window.connect(
      'unmanaged', () => this._untrackWindow(window));
    this._windows.set(window, data);

    this._checkTitle(window);
  }

  _untrackWindow(window)
  {
    const data = this._windows?.get(window);
    if (!data)
      return;
    this._disconnectWindow(window, data);
    this._windows.delete(window);
  }

  _disconnectWindow(window, data)
  {
    try {
      if (data.titleId)
        window.disconnect(data.titleId);
      if (data.unmanagedId)
        window.disconnect(data.unmanagedId);
    } catch (e) {
      /* Already disposed */
    }
    data.titleId = 0;
    data.unmanagedId = 0;
  }

  _recheckAll()
  {
    for (const window of this._windows.keys())
      this._checkTitle(window);
  }

  _isPipTitle(title)
  {
    if (!title)
      return false;

    /* Check both translated and untranslated string for
     * users that prefer running applications in English */
    if (PIP_TITLES.includes(title) || title === _('Picture-in-Picture'))
      return true;

    return PIP_SUFFIXES.some(s => title.endsWith(s));
  }

  _checkTitle(window)
  {
    const data = this._windows?.get(window);
    if (!data)
      return;

    const isPipWin = this._isPipTitle(window.get_title());

    /* Only touch windows that are (or once were) PiP windows */
    if (!isPipWin && !data.pipAble)
      return;

    data.pipAble = true;

    if (isPipWin) {
      if (!window.is_above())
        window.make_above();
    } else if (window.is_above()) {
      window.unmake_above();
    }

    const shouldStick = isPipWin && this.settings.get_boolean('stick');
    if (shouldStick && !window.is_on_all_workspaces())
      window.stick();
    else if (!shouldStick && window.is_on_all_workspaces())
      window.unstick();
  }
}
