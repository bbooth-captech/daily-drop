function getMetadata() {
  const h1 = document.querySelector("h1");
  const title = h1 ? h1.innerText.trim() : document.title;

  const ogSiteMeta = document.querySelector("meta[property='og:site_name']");
  const site_name = ogSiteMeta ? ogSiteMeta.content : window.location.hostname;

  const authorMeta = document.querySelector("meta[name='author']");
  const author = authorMeta ? authorMeta.content : "";

  const publishedMeta = document.querySelector("meta[property='article:published_time']");
  const published_date = publishedMeta ? publishedMeta.content : "";

  const modifiedMeta = document.querySelector("meta[property='article:modified_time']");
  const modified_date = modifiedMeta ? modifiedMeta.content : "";

  const url = window.location.href;

  return { title, site_name, author, published_date, modified_date, url };
}

let currentSummary = "";

document.addEventListener("mouseup", () => {
  const selected = window.getSelection().toString().trim();
  if (selected) currentSummary = selected;
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GET_METADATA") {
    sendResponse({ ...getMetadata(), summary: currentSummary });
  }

  // Make the fetch FROM the page context so origin = page URL not chrome-extension://
  if (message.type === "CREATE_WP_DRAFT") {
    const { apiURL, username, password, postData } = message.payload;
    const credentials = btoa(username + ":" + password);

    fetch(apiURL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Basic " + credentials
      },
      body: JSON.stringify(postData)
    })
    .then(r => r.json().then(data => ({ ok: r.ok, status: r.status, data })))
    .then(({ ok, status, data }) => {
      if (ok) {
        sendResponse({ success: true, link: data.link, id: data.id });
      } else {
        sendResponse({ success: false, error: data.message || `HTTP ${status}` });
      }
    })
    .catch(err => sendResponse({ success: false, error: err.message }));

    return true; // Keep channel open for async response
  }
});
