// DevLens popup. External file: Manifest V3 blocks inline scripts in
// extension pages, so this must not live inside popup.html.
const btn = document.getElementById('toggleBtn');
const status = document.getElementById('status');

btn.addEventListener('click', async () => {
  btn.disabled = true;
  status.textContent = '';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) throw new Error('No active tab');

    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_DEVLENS' });
    } catch (noReceiver) {
      // Content script is not in this tab yet (e.g. the tab was already open
      // before DevLens was installed/loaded). Inject it now, then toggle.
      await chrome.scripting.insertCSS({
        target: { tabId: tab.id },
        files: ['styles.css'],
      }).catch(() => {});
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['utils/detector.js', 'content.js'],
      });
      await chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_DEVLENS' });
    }
    window.close();
  } catch (err) {
    status.textContent = 'DevLens can’t run on this page. Open a regular website (http/https) and try again.';
    btn.disabled = false;
  }
});
