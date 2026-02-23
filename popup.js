const toggleBtn = document.getElementById('toggleBtn');
const badge     = document.getElementById('badge');
const rule     = document.querySelector('.rule');

chrome.storage.local.get('enabled', ({ enabled = true }) => {
  render(enabled);
});

toggleBtn.addEventListener('click', () => {
  chrome.storage.local.get('enabled', ({ enabled = true }) => {
    const next = !enabled;

    chrome.storage.local.set({ enabled: next });

    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (tab) {
        chrome.tabs.sendMessage(tab.id, { type: 'SET_ENABLED', enabled: next })
        .catch(() => {});
      }
    });

    render(next);
  });
});

function render(enabled) {
  const state = enabled ? 'active' : 'inactive';

  badge.textContent       = enabled ? 'ACTIVE' : 'INACTIVE';
  badge.dataset.state     = state;
  toggleBtn.textContent   = enabled ? 'Disable' : 'Enable';
  toggleBtn.dataset.state = state;

  rule.dataset.state = state;
}
