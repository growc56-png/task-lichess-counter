(() => {
  'use strict';

  // This script runs in Lichess' MAIN world so it can read the exact localized
  // messages used by Lichess to distinguish a solved puzzle from a viewed solution.
  const MESSAGE_SOURCE = 'lichess-task-counter';
  let activePuzzleKey = '';
  let lastFeedbackState = '';
  let queued = false;

  function normalize(value) {
    return String(value || '')
      .normalize('NFKC')
      .replace(/\s+/g, ' ')
      .trim()
      .toLocaleLowerCase();
  }

  function getPuzzleTranslations() {
    // Lichess exposes `i18n` as a global lexical binding. The window fallback
    // also supports builds where it is attached as a global object property.
    try {
      if (typeof i18n !== 'undefined' && i18n && i18n.puzzle) return i18n.puzzle;
    } catch (_) {
      // Continue with the window/globalThis fallback.
    }
    return globalThis.i18n && globalThis.i18n.puzzle
      ? globalThis.i18n.puzzle
      : null;
  }

  function boardFingerprint() {
    const board = document.querySelector('main.puzzle .puzzle__board cg-board, main.puzzle cg-board');
    if (!board) return '';

    const pieces = Array.from(board.querySelectorAll('piece')).map(piece => {
      const square = piece.getAttribute('cgKey') || piece.getAttribute('data-key') || '';
      return `${String(piece.className)}|${square}|${piece.style.transform || ''}`;
    });

    // Do not fall back to innerHTML: it contains transient highlights and move
    // decorations that can change while the puzzle is being solved.
    if (!pieces.length) return '';
    const source = pieces.join(';');

    let hash = 2166136261;
    for (let i = 0; i < source.length; i++) {
      hash ^= source.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `board-${(hash >>> 0).toString(16)}`;
  }

  function currentPuzzleKey() {
    const fingerprint = boardFingerprint();
    return fingerprint ? `${location.pathname}:${fingerprint}` : '';
  }

  function feedbackState(feedback) {
    if (feedback.classList.contains('play')) return 'play';
    if (feedback.classList.contains('good')) return 'good';
    if (feedback.classList.contains('fail')) return 'fail';
    if (feedback.classList.contains('after')) return 'after';
    return 'other';
  }

  function isSuccessfulResult(feedback) {
    const result = feedback.querySelector('.complete');
    if (!result) return false;

    const shownText = normalize(result.textContent);
    if (!shownText) return false;

    const translations = getPuzzleTranslations();
    const successText = normalize(translations && translations.puzzleSuccess);
    const completeText = normalize(translations && translations.puzzleComplete);

    // Both strings are present in Lichess' own locale bundle. Comparing them
    // exactly avoids counting the "view solution" / unsuccessful completion.
    return Boolean(successText && completeText && successText !== completeText && shownText === successText);
  }

  function inspect() {
    queued = false;
    const feedback = document.querySelector('main.puzzle .puzzle__feedback');
    if (!feedback) {
      activePuzzleKey = '';
      lastFeedbackState = '';
      return;
    }

    const state = feedbackState(feedback);
    if (state === 'play') {
      // Capture the starting position once. The board position changes while
      // the solution is played, so it must not be re-hashed at the end.
      if (lastFeedbackState !== 'play' || !activePuzzleKey) {
        const key = currentPuzzleKey();
        if (key) activePuzzleKey = key;
      }
    } else if (state === 'after' && lastFeedbackState !== 'after') {
      if (isSuccessfulResult(feedback) && activePuzzleKey) {
        window.postMessage(
          {
            source: MESSAGE_SOURCE,
            type: 'puzzle-solved',
            key: activePuzzleKey
          },
          location.origin
        );
      }
      // An unsuccessful "view solution" also reaches .after, but is not sent.
      activePuzzleKey = '';
    }

    lastFeedbackState = state;
  }

  function scheduleInspect() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(inspect);
  }

  const observer = new MutationObserver(scheduleInspect);
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'style']
  });

  // The SPA can change the route without a full reload.
  const originalPushState = history.pushState;
  history.pushState = function (...args) {
    const result = originalPushState.apply(this, args);
    scheduleInspect();
    return result;
  };
  const originalReplaceState = history.replaceState;
  history.replaceState = function (...args) {
    const result = originalReplaceState.apply(this, args);
    scheduleInspect();
    return result;
  };
  window.addEventListener('popstate', scheduleInspect);

  scheduleInspect();
})();
