// Minimal background service worker - MV3
chrome.runtime.onInstalled.addListener(() => {
  console.log('Article Metadata Extractor installed');
  
  // Set access level so session storage is only accessible to the extension
  // This is the default, but being explicit is better for security.
  if (chrome.storage.session.setAccessLevel) {
    chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  }
});