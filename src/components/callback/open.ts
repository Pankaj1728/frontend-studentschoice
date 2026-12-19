import type { Need } from './storage';

/** Open the site's "Get a free call back" popup from any button, optionally pre-selecting what they need. */
export const CALLBACK_OPEN_EVENT = 'sc:callback-open';
export function openCallbackPopup(opts: { need?: Need } = {}) {
  window.dispatchEvent(new CustomEvent(CALLBACK_OPEN_EVENT, { detail: opts }));
}
