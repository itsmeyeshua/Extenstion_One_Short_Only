# One Short Only

A Chrome extension that locks you to one YouTube Short per tab. No popups, no prompts, no second chances.

---

## Background

I built this for one reason: I have no self control with Shorts. It starts with one short, maybe something actually useful, and before I register what happened I am forty shorts deep into content I did not go looking for and do not even care about. YouTube is very good at making the next short feel like zero effort, because it is zero effort, you just don't scroll away. 

I wanted the opposite of that. Something that removes the choice entirely rather than asking me to make the right one every single time. This is that.

I built this extension to be that wall.

---

## What it does

When you open a YouTube Short, the extension records that short as the one you are allowed to watch in that tab. If you try to scroll to the next Short, by mouse wheel, trackpad swipe, arrow keys, or clicking the navigation arrows, you get redirected back to your original short. The navigation arrows are hidden entirely so there is nothing to click. The scroll is intercepted before YouTube even sees it.

The extension can be toggled on and off from the toolbar popup. When disabled, all restrictions are lifted immediately, the navigation buttons reappear, scrolling works normally, and no redirects happen. When re-enabled, everything locks back down without needing a page reload.

The limit is per tab and per session. Open a new tab and you get a fresh Short. Close the tab and the session is gone.

---

## Installation

The extension is not on the Chrome Web Store. You install it directly from the source files.

1. Download or clone this repository to your computer
2. Open Chrome and navigate to `chrome://extensions`
3. Enable **Developer mode** using the toggle in the top right corner
4. Click **Load unpacked**
5. Select this repository's folder

The extension is now active. You will see its icon in your toolbar.

---

## How it works

The extension has two independent enforcement layers running simultaneously.

The primary layer is a background service worker. It uses the `chrome.webNavigation.onHistoryStateUpdated` API to intercept URL changes at the browser level, outside the YouTube tab entirely. YouTube never loads a new page when you scroll to the next Short, it just calls `history.pushState()` to quietly update the URL while swapping the video in the DOM. The service worker catches this moment and calls `chrome.tabs.update()` to redirect the tab back before the new Short has a chance to render.

The secondary layer is a content script running inside the tab. It exists because Chrome automatically suspends service workers after about 30 seconds of inactivity to save memory, meaning the primary layer can miss the first navigation event after an idle period. The content script tracks the allowed Short ID in `sessionStorage` and hooks into YouTube's own internal `yt-navigate-finish` event to enforce the same redirect independently. It also hides the navigation buttons using their verified DOM IDs and blocks scroll and keyboard inputs using capture-phase event listeners, which intercept events before YouTube's own listeners can act on them.

---

## Problems I ran into

Getting this to actually work took three attempts, and each failure taught something specific.

**The wrong selectors problem**

The first version guessed at CSS selectors to hide the navigation buttons, things like `ytd-button-renderer#navigation-button-up` and `button[aria-label="Next video"]`. None of them matched YouTube's real DOM. The buttons stayed visible and clickable.

The fix was straightforward once I had actual data: I dumped the full HTML body of a real Shorts page and searched it for every element related to navigation. The real IDs turned out to be `#navigation-button-up`, `#navigation-button-down`, and `.navigation-container`, different from every guess I had made.

**The SPA navigation problem**

The first two versions tried to detect navigation by intercepting `history.pushState` from inside the page's own JavaScript context. This does not work reliably. YouTube's framework calls `pushState` internally in ways that fire before any external intercept has a chance to react, and the URL change and DOM update do not happen atomically, by the time the script noticed the URL had changed, the new Short was already rendered.

The real fix was to stop trying to intercept navigation from inside the page and move that responsibility to the background service worker using `chrome.webNavigation.onHistoryStateUpdated`. This API fires at the Chrome level, not the page level. It does not matter what YouTube's JavaScript does internally, Chrome sees every history state change regardless.

**The service worker suspension problem**

After solving the navigation problem, a subtler issue appeared: Chrome suspends service workers after inactivity. If you watched your Short, left the tab open for a minute, and then tried to scroll, the service worker was sometimes asleep and missed the first navigation event entirely, letting one extra Short through.

The solution was to make the content script a full second enforcement layer rather than a passive helper. It independently tracks the allowed Short ID in `sessionStorage` and performs its own redirect on `yt-navigate-finish`, completely separate from the background worker. Now both layers have to fail simultaneously for anything to get through, and they fail for different reasons, so in practice they do not fail together.

**The dynamic DOM problem**

Even after the navigation was blocked, the buttons kept reappearing. YouTube's frontend framework (Polymer) regularly destroys and rebuilds sections of the DOM during normal operation, when the video ends, when panels open, when internal state updates. Every rebuild wiped the inline styles hiding the nav buttons.

A `MutationObserver` watching `document.documentElement` with `subtree: true` solved this. It fires a callback on every DOM change anywhere in the document, and the callback immediately re-hides the buttons. The CSS injected at `document_start` handles the initial render before any JavaScript runs; the MutationObserver handles every rebuild after that.

**The static stylesheet problem**

The toggle button visually switched states but scroll and the navigation buttons were not actually restored when disabling. The keyboard block worked because that was pure JavaScript with an isEnabled check. The buttons and scroll did not restore because the CSS hiding them was declared in `manifest.json` as a content script stylesheet, meaning Chrome injects it into every YouTube page unconditionally, with no awareness of whether the extension is enabled or disabled. JavaScript cannot remove a manifest-injected stylesheet. The fix was to empty the static CSS file entirely and move all the styles into a `<style>` tag that the `content script` creates and appends to the page on enable, and removes completely on disable. Now the CSS is just a DOM node under our control like anything else.

---

## File structure

```
shorts-blocker/
  manifest.json    Extension configuration and permissions
  background.js    Service worker - intercepts navigation at the browser level
  content.js       Content script - fallback redirect, input blocking, CSS injection
  popup.html       Toolbar popup with toggle button and status display
  popup.js         Reads and writes the enabled state, notifies the content script
  icon.png         Extension icon
```

---

> Stay hard. One short at a time.