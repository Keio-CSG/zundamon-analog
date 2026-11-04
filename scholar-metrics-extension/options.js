'use strict';
(() => {
  const SM = globalThis.ScholarMetrics;
  const $ = (id) => document.getElementById(id);
  const status = (t) => {
    $('status').textContent = t;
    clearTimeout(status.t);
    status.t = setTimeout(() => ($('status').textContent = ''), 2500);
  };

  const grid = $('cmaxGrid');
  for (const k of SM.METRIC_KEYS) {
    const d = document.createElement('div');
    d.innerHTML = `<label for="cmax_${k}">${SM.METRIC_LABELS[k].short} の最大値</label>
      <input type="number" id="cmax_${k}" min="1" step="any">
      <p class="hint">${SM.METRIC_LABELS[k].label}</p>`;
    grid.appendChild(d);
  }

  function fill(s) {
    $('autoRun').checked = !!s.autoRun;
    $('showBadges').checked = !!s.showBadges;
    $('citationSource').value = s.citationSource;
    $('maxPapers').value = s.maxPapers;
    $('cacheDays').value = s.cacheDays;
    $('nameAliases').value = s.nameAliases;
    $('openalexAuthorIds').value = s.openalexAuthorIds;
    $('mailto').value = s.mailto;
    $('apiKey').value = s.apiKey;
    for (const k of SM.METRIC_KEYS) $('cmax_' + k).value = s.cmax[k];
  }

  chrome.storage.sync.get(null, (stored) => fill(SM.mergeSettings(stored)));

  $('resetCmax').addEventListener('click', () => {
    for (const k of SM.METRIC_KEYS) $('cmax_' + k).value = SM.DEFAULT_CMAX[k];
  });

  $('save').addEventListener('click', () => {
    const cmax = {};
    for (const k of SM.METRIC_KEYS) cmax[k] = Number($('cmax_' + k).value);
    const s = SM.mergeSettings({
      autoRun: $('autoRun').checked,
      showBadges: $('showBadges').checked,
      citationSource: $('citationSource').value,
      maxPapers: Number($('maxPapers').value),
      cacheDays: Number($('cacheDays').value),
      nameAliases: $('nameAliases').value,
      openalexAuthorIds: $('openalexAuthorIds').value,
      mailto: $('mailto').value.trim(),
      apiKey: $('apiKey').value.trim(),
      cmax
    });
    chrome.storage.sync.set(s, () => {
      if (chrome.runtime.lastError) status('保存に失敗しました: ' + chrome.runtime.lastError.message);
      else {
        fill(s);
        status('保存しました。名前・ID を変更した場合はプロフィールで「再計算」を押してください。');
      }
    });
  });

  $('clearCache').addEventListener('click', () => {
    chrome.storage.local.get(null, (all) => {
      const keys = Object.keys(all).filter((k) => k.startsWith('smx:') && k !== 'smx:collapsed');
      chrome.storage.local.remove(keys, () => status(`${keys.length} 件のキャッシュを削除しました。`));
    });
  });
})();
