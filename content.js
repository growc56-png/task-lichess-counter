(() => {
  'use strict';

  const WIDGET_ID = 'lichess-task-counter-widget';
  const STORAGE_KEYS = ['totalSolved', 'dailySolved', 'dailyDate', 'countedPuzzleKeys'];
  const EXCLUDED_TRAINING_PATHS = /\/(history|dashboard|themes)(\/|$)/i;
  let lastHandledKey = '';

  const todayKey = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const isTrainingPage = () =>
    location.hostname === 'lichess.org' &&
    /^\/(?:[a-z]{2,3}\/)?training(?:\/|$)/i.test(location.pathname) &&
    !EXCLUDED_TRAINING_PATHS.test(location.pathname);

  const storageGet = keys => new Promise(resolve => chrome.storage.local.get(keys, resolve));
  const storageSet = values => new Promise(resolve => chrome.storage.local.set(values, resolve));

  function ensureWidget() {
    if (document.getElementById(WIDGET_ID)) return;

    const widget = document.createElement('section');
    widget.id = WIDGET_ID;
    widget.innerHTML = `
      <div class="ltc-topline">
        <div class="ltc-brand"><span class="ltc-piece">♟</span><span>ЗАДАЧИ LICHESS</span></div>
        <button class="ltc-collapse" type="button" aria-label="Свернуть счётчик" title="Свернуть">−</button>
      </div>
      <div class="ltc-main">
        <div class="ltc-total" id="ltc-total">0</div>
        <div class="ltc-caption">решено всего</div>
        <div class="ltc-divider"></div>
        <div class="ltc-today-row"><span>Сегодня</span><strong id="ltc-today">0</strong></div>
      </div>
      <div class="ltc-footer">Учитываются только успешно решённые задачи</div>
    `;

    widget.querySelector('.ltc-collapse').addEventListener('click', () => {
      widget.classList.toggle('ltc-minimized');
      const button = widget.querySelector('.ltc-collapse');
      const minimized = widget.classList.contains('ltc-minimized');
      button.textContent = minimized ? '+' : '−';
      button.title = minimized ? 'Развернуть' : 'Свернуть';
      button.setAttribute('aria-label', button.title);
    });

    document.documentElement.appendChild(widget);
    refreshDisplay();
  }

  async function refreshDisplay() {
    const widget = document.getElementById(WIDGET_ID);
    if (!widget) return;

    const data = await storageGet(STORAGE_KEYS);
    const today = todayKey();
    const total = widget.querySelector('#ltc-total');
    const daily = widget.querySelector('#ltc-today');
    if (total) total.textContent = String(Number(data.totalSolved) || 0);
    if (daily) daily.textContent = String(data.dailyDate === today ? (Number(data.dailySolved) || 0) : 0);
  }

  async function countPuzzleOnce(key) {
    if (!key || key === lastHandledKey) return;
    lastHandledKey = key;

    const data = await storageGet(STORAGE_KEYS);
    const seen = Array.isArray(data.countedPuzzleKeys) ? data.countedPuzzleKeys : [];
    if (seen.includes(key)) {
      refreshDisplay();
      return;
    }

    const today = todayKey();
    const dailyBase = data.dailyDate === today ? (Number(data.dailySolved) || 0) : 0;
    const nextSeen = [...seen, key].slice(-5000);

    await storageSet({
      totalSolved: (Number(data.totalSolved) || 0) + 1,
      dailySolved: dailyBase + 1,
      dailyDate: today,
      countedPuzzleKeys: nextSeen
    });

    await refreshDisplay();
    const total = document.querySelector('#ltc-total');
    if (total) {
      total.classList.remove('ltc-bump');
      void total.offsetWidth;
      total.classList.add('ltc-bump');
    }
  }

  function onPageMessage(event) {
    if (event.source !== window || event.origin !== location.origin) return;
    const message = event.data;
    if (!message || message.source !== 'lichess-task-counter' || message.type !== 'puzzle-solved') return;
    if (typeof message.key !== 'string' || !message.key) return;
    if (isTrainingPage()) countPuzzleOnce(message.key);
  }

  function syncPage() {
    if (isTrainingPage()) ensureWidget();
    else document.getElementById(WIDGET_ID)?.remove();
  }

  window.addEventListener('message', onPageMessage);

  // Lichess is a single-page app; keep the overlay in sync with route changes.
  const originalPushState = history.pushState;
  history.pushState = function (...args) {
    const result = originalPushState.apply(this, args);
    setTimeout(syncPage, 0);
    return result;
  };
  const originalReplaceState = history.replaceState;
  history.replaceState = function (...args) {
    const result = originalReplaceState.apply(this, args);
    setTimeout(syncPage, 0);
    return result;
  };
  window.addEventListener('popstate', () => setTimeout(syncPage, 0));

  syncPage();

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && STORAGE_KEYS.some(key => Object.prototype.hasOwnProperty.call(changes, key))) {
      refreshDisplay();
    }
  });
})();
