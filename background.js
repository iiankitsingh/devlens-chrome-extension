// Background script for DevLens

// Listen to network requests for API detection
chrome.webRequest.onCompleted.addListener(
  (details) => {
    // We only care about main_frame or xmlhttprequest/fetch
    if (details.type === "xmlhttprequest" || details.type === "fetch") {
      // Send message to the active tab content script
      chrome.tabs.sendMessage(details.tabId, {
        type: "API_DETECTED",
        payload: {
          url: details.url,
          method: details.method,
          statusCode: details.statusCode,
          type: details.type,
          timestamp: details.timeStamp
        }
      }).catch(err => {
        // Ignored. The tab might not have our content script yet.
      });
    }
  },
  { urls: ["<all_urls>"] }
);

chrome.action.onClicked.addListener((tab) => {
  // If we wanted to open the DevLens injected panel when the extension icon is clicked
  if (tab.id) {
    chrome.tabs.sendMessage(tab.id, { type: "TOGGLE_DEVLENS" }).catch(() => {
      // Inject content script if it's not already there?
    });
  }
});
