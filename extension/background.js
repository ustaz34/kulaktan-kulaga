// Reads the open article when the button is pressed, then opens the map. Does nothing before that.
chrome.action.onClicked.addListener(async tab => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['collect.js'] });
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => {
      const news = document.querySelector('meta[property="og:type"][content*="article" i],meta[property="article:published_time"],meta[itemprop="datePublished"]') || /"@type"\s*:\s*\[?\s*"[A-Za-z]*(Article|Posting)"/.test([...document.querySelectorAll('script[type="application/ld+json"]')].map(s => s.textContent).join());
      if (!news) return null; const a = kulaktanCollect.article(document, { url: location.href }); return a.text.length > 200 ? a : null;
    } });
    if (result) await chrome.storage.session.set({ seed: result });
  } catch { /* a browser page or an empty tab: open the map with the search box */ }
  chrome.tabs.create({ url: chrome.runtime.getURL('index.html'), index: tab.index + 1 });
});
