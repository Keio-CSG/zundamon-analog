/* Scholar Metrics — service worker: proxies OpenAlex API calls for the content script. */
'use strict';

const OPENALEX = 'https://api.openalex.org';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// If OpenAlex ever rejects our `select` list, fall back to full records for the rest of the session.
let selectUnsupported = false;

async function openalex(path, query) {
  if (!/^\/(works|authors)$/.test(path)) throw new Error('invalid OpenAlex path');
  const { mailto = '', apiKey = '' } = await chrome.storage.sync.get({ mailto: '', apiKey: '' });
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(query || {})) {
    if (v == null || v === '') continue;
    if (k === 'select' && selectUnsupported) continue;
    q.set(k, String(v));
  }
  if (mailto) q.set('mailto', mailto);
  if (apiKey) q.set('api_key', apiKey);

  let triedWithoutSelect = false;
  for (let attempt = 0; attempt < 6; attempt++) {
    let res;
    try {
      res = await fetch(`${OPENALEX}${path}?${q.toString()}`, { headers: { Accept: 'application/json' } });
    } catch (e) {
      await sleep(800 * 2 ** attempt);
      continue;
    }
    if (res.ok) {
      if (triedWithoutSelect) selectUnsupported = true;
      return res.json();
    }
    if (res.status === 400 && q.has('select') && !triedWithoutSelect) {
      triedWithoutSelect = true;
      q.delete('select');
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      const ra = Number(res.headers.get('Retry-After'));
      await sleep(isFinite(ra) && ra > 0 ? ra * 1000 : 1000 * 2 ** attempt);
      continue;
    }
    throw new Error(`OpenAlex HTTP ${res.status}`);
  }
  throw new Error('OpenAlex に接続できませんでした（リトライ上限）');
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || typeof msg !== 'object') return false;
  if (msg.type === 'openalex') {
    openalex(msg.path, msg.query).then(
      (data) => sendResponse({ data }),
      (err) => sendResponse({ error: String((err && err.message) || err) })
    );
    return true; // async response
  }
  if (msg.type === 'openOptions') {
    chrome.runtime.openOptionsPage();
    return false;
  }
  return false;
});

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
