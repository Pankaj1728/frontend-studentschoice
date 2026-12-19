/** Open the Refer & Earn popup from any button on the site. */
export const REFER_OPEN_EVENT = 'sc:refer-open';
export function openReferPopup() {
  window.dispatchEvent(new Event(REFER_OPEN_EVENT));
}
