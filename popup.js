'use strict';

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function refresh() {
  chrome.storage.local.get(['totalSolved', 'dailySolved', 'dailyDate'], data => {
    document.getElementById('total').textContent = String(data.totalSolved || 0);
    document.getElementById('today').textContent = String(data.dailyDate === todayKey() ? (data.dailySolved || 0) : 0);
  });
}

refresh();
chrome.storage.onChanged.addListener(refresh);

document.getElementById('reset').addEventListener('click', () => {
  const sure = confirm('Точно сбросить весь счётчик? Это действие нельзя отменить.');
  if (!sure) return;
  chrome.storage.local.set({ totalSolved: 0, dailySolved: 0, dailyDate: todayKey(), countedPuzzleKeys: [] }, () => {
    document.getElementById('status').textContent = 'Статистика сброшена';
    refresh();
  });
});
