// ── Helpers ──────────────────────────────────────────────────────────────────

function showStatus(elementId, message, type = "info") {
  const el = document.getElementById(elementId);
  el.textContent = message;
  el.className = `status ${type}`;
  el.classList.remove("hidden");
  if (type === "success") {
    setTimeout(() => el.classList.add("hidden"), 4000);
  }
}

function hideStatus(elementId) {
  document.getElementById(elementId).classList.add("hidden");
}

async function loadSettings() {
  const local = await chrome.storage.local.get(["wpURL", "wpUsername"]);
  const session = await chrome.storage.session.get(["wpPassword"]);
  
  document.getElementById("wp-api-url").value = local.wpURL || "";
  document.getElementById("wp-username").value = local.wpUsername || "";
  document.getElementById("wp-password").value = session.wpPassword || "";
}

// ── Load article metadata live from current tab ───────────────────────────────

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  if (!tabs[0]) return;
  chrome.tabs.sendMessage(tabs[0].id, { type: "GET_METADATA" }, (response) => {
    if (chrome.runtime.lastError || !response) {
      showStatus("status", "⚠️ Can't read metadata on this page.", "error");
      return;
    }
    document.getElementById("title").value          = response.title         || "";
    document.getElementById("site_name").value      = response.site_name     || "";
    document.getElementById("author").value         = response.author        || "";
    document.getElementById("url").value            = response.url           || "";
    document.getElementById("published_date").value = response.published_date || "";
    document.getElementById("modified_date").value  = response.modified_date  || "";
    document.getElementById("summary").value        = response.summary       || "";
  });
});

// ── Initial load ──────────────────────────────────────────────────────────────

loadSettings();

// ── Settings panel toggle ─────────────────────────────────────────────────────

document.getElementById("settings-toggle").addEventListener("click", () => {
  document.getElementById("metadata-section").classList.add("hidden");
  document.getElementById("settings-section").classList.remove("hidden");
});

document.getElementById("cancel-settings").addEventListener("click", () => {
  document.getElementById("settings-section").classList.add("hidden");
  document.getElementById("metadata-section").classList.remove("hidden");
  hideStatus("settings-status");
  loadSettings();
});

// ── Show/hide password ────────────────────────────────────────────────────────

document.getElementById("toggle-password").addEventListener("click", () => {
  const pwField = document.getElementById("wp-password");
  pwField.type = pwField.type === "password" ? "text" : "password";
});

// ── Save settings ─────────────────────────────────────────────────────────────

document.getElementById("save-settings").addEventListener("click", async () => {
  const wpURL      = document.getElementById("wp-api-url").value.trim();
  const wpUsername = document.getElementById("wp-username").value.trim();
  const wpPassword = document.getElementById("wp-password").value.trim();

  if (!wpURL || !wpUsername || !wpPassword) {
    showStatus("settings-status", "Please fill in all fields.", "error");
    return;
  }

  await chrome.storage.local.set({ wpURL, wpUsername });
  await chrome.storage.session.set({ wpPassword });

  showStatus("settings-status", "✅ Settings saved!", "success");
  setTimeout(() => {
    document.getElementById("settings-section").classList.add("hidden");
    document.getElementById("metadata-section").classList.remove("hidden");
  }, 1500);
});

// ── Copy to clipboard ─────────────────────────────────────────────────────────

document.getElementById("copy").addEventListener("click", () => {
  const title          = document.getElementById("title").value;
  const site_name      = document.getElementById("site_name").value;
  const author         = document.getElementById("author").value;
  const url            = document.getElementById("url").value;
  const published_date = document.getElementById("published_date").value;
  const modified_date  = document.getElementById("modified_date").value;
  const summary        = document.getElementById("summary").value;

  const formatted = `::title::\n${title}\n\n::site_name::\n${site_name}\n\n::author::\n${author}\n\n::url::\n${url}\n\n::published_date::\n${published_date}\n\n::modified_date::\n${modified_date}\n\n::summary::\n${summary}`;

  navigator.clipboard.writeText(formatted).then(() => {
    showStatus("status", "✅ Copied to clipboard!", "success");
  }).catch(() => {
    showStatus("status", "❌ Failed to copy.", "error");
  });
});

// ── Create WordPress Draft ────────────────────────────────────────────────────

document.getElementById("create-draft").addEventListener("click", async () => {
  const local   = await chrome.storage.local.get(["wpURL", "wpUsername"]);
  const session = await chrome.storage.session.get(["wpPassword"]);

  if (!local.wpURL || !local.wpUsername || !session.wpPassword) {
    showStatus("status", "⚙️ Credentials not set. Click the gear icon.", "error");
    return;
  }

  const title          = document.getElementById("title").value.trim();
  const site_name      = document.getElementById("site_name").value.trim();
  const author         = document.getElementById("author").value.trim();
  const url            = document.getElementById("url").value.trim();
  const published_date = document.getElementById("published_date").value.trim();
  const modified_date  = document.getElementById("modified_date").value.trim();
  const summary        = document.getElementById("summary").value.trim();

  // Updated Mapping from Bookmarklet Logic
  const postData = {
    title:   title,
    content: summary,
    status:  "draft",
    acf: {
      "daily_drop__article_url":           url,
      "daily_drop__site_name":             site_name,
      "daily_drop__external_author":       author, // Updated key from bookmarklet
      "daily_drop__article_publish_date":  published_date,
      "daily_drop__article_modified_date": modified_date
    }
  };

  const btn = document.getElementById("create-draft");
  btn.disabled = true;
  btn.textContent = "⏳ Creating…";
  showStatus("status", "Sending to WordPress…", "info");

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]) {
      btn.disabled = false;
      btn.textContent = "🚀 Create Draft";
      return;
    }

    chrome.tabs.sendMessage(tabs[0].id, {
      type: "CREATE_WP_DRAFT",
      payload: {
        apiURL:   local.wpURL,
        username: local.wpUsername,
        password: session.wpPassword,
        postData
      }
    }, (response) => {
      btn.disabled = false;
      btn.textContent = "🚀 Create Draft";

      if (chrome.runtime.lastError) {
        showStatus("status", `❌ Error: ${chrome.runtime.lastError.message}`, "error");
        return;
      }

      if (response && response.success) {
        const statusEl = document.getElementById("status");
        statusEl.textContent = "";
        statusEl.append("✅ Draft created! ");
        if (response.link) {
          const link = document.createElement("a");
          link.href = response.link;
          link.target = "_blank";
          link.textContent = "View draft →";
          statusEl.append(link);
        }
        statusEl.className = "status success";
        statusEl.classList.remove("hidden");
      } else {
        showStatus("status", `❌ Error: ${response ? response.error : "Failed"}`, "error");
      }
    });
  });
});