const allowedShorts = {};

chrome.webNavigation.onHistoryStateUpdated.addListener(async (details) => {
  const { enabled = true } = await chrome.storage.local.get('enabled');

  if (!enabled)
    return;

  if (details.frameId !== 0)
    return;

  const url = new URL(details.url);

  const match = url.pathname.match(/^\/shorts\/([^/?#]+)/);

  if (!match) {
    delete allowedShorts[details.tabId];
    return;
  }

  const shortId = match[1];

  if (!allowedShorts[details.tabId]) {
    allowedShorts[details.tabId] = shortId;
    return;
  }

  if (allowedShorts[details.tabId] !== shortId) {
    const allowedUrl = `https://www.youtube.com/shorts/${allowedShorts[details.tabId]}`;
    chrome.tabs.update(details.tabId, { url: allowedUrl });
  }

}, { url: [{ hostSuffix: 'youtube.com' }] });

// clean
chrome.tabs.onRemoved.addListener((tabId) => {
  delete allowedShorts[tabId];
});
