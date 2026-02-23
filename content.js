(function () {
  'use strict';

  const CSS = `
    #navigation-button-up,
    #navigation-button-down,
    .navigation-container {
      display: none !important;
      pointer-events: none !important;
      visibility: hidden !important;
    }
    #shorts-inner-container {
      overflow: hidden !important;
      touch-action: none !important;
    }
  `;

  let styleEl = null;

  function injectCSS() {
    if (styleEl)
      return;

    styleEl = document.createElement('style');
    styleEl.id = 'oso-styles';
    styleEl.textContent = CSS;
    (document.head || document.documentElement).appendChild(styleEl);
  }

  function removeCSS() {
    if (styleEl) {
      styleEl.remove(); 
      styleEl = null;
    }

    document.getElementById('oso-styles')?.remove();
  }


  let isEnabled = true;

  chrome.storage.local.get('enabled', ({ enabled = true }) => {
    isEnabled = enabled;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        if (isEnabled)
          boot(); 
      });
    } else {
      if (isEnabled)
        boot();
    }
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type !== 'SET_ENABLED') 
      return;

    isEnabled = msg.enabled;

    if (isEnabled)
      boot();
    else {
      removeCSS();
      observer.disconnect();
    }
  });

  const SESSION_KEY = 'oso_allowed_id';

  function getAllowedId() {
    return sessionStorage.getItem(SESSION_KEY);
  }

  function setAllowedId(id) {
    sessionStorage.setItem(SESSION_KEY, id);
  }

  function clearAllowedId() {
    sessionStorage.removeItem(SESSION_KEY);
  }


  function getCurrentShortId() {
    const m = location.pathname.match(/^\/shorts\/([^/?#]+)/);
    return m ? m[1] : null;
  }

  function isOnShorts() {
    return location.pathname.startsWith('/shorts/');
  }


  function enforceLimit() {
    if (!isEnabled)
      return;

    if (!isOnShorts()) {
      clearAllowedId();
      return;
    }

    const currentId = getCurrentShortId();
    if (!currentId)
      return;

    const allowedId = getAllowedId();
    if (!allowedId) {
      setAllowedId(currentId);
      return;
    }

    if (currentId !== allowedId) {
      location.replace(`https://www.youtube.com/shorts/${allowedId}`);
    }
  }


  let touchStartY = 0;

  document.addEventListener('wheel', (e) => {
    if (!isEnabled || !isOnShorts())
      return;

    e.stopImmediatePropagation();
    e.preventDefault();
  }, { capture: true, passive: false });

  document.addEventListener('touchstart', (e) => {
    touchStartY = e.touches[0].clientY;
  }, { capture: true, passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!isEnabled || !isOnShorts())
      return;

    if (Math.abs(touchStartY - e.touches[0].clientY) > 15) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, { capture: true, passive: false });

  document.addEventListener('keydown', (e) => {
    if (!isEnabled || !isOnShorts())
      return;

    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, { capture: true });


  const observer = new MutationObserver(() => {
    if (!isEnabled || !isOnShorts())
      return;

    if (!document.getElementById('oso-styles'))
      injectCSS();
  });


  document.addEventListener('yt-navigate-finish', () => {
    if (!isEnabled)
      return;

    enforceLimit();

    if (isOnShorts())
      injectCSS();
  });


  function boot() {
    injectCSS();
    observer.observe(document.documentElement, { childList: true, subtree: true });
    enforceLimit();
  }

})();
