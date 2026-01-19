// Content script for accessibility tree inspector
// Runs in the context of web pages

// Message handler for content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const { action } = message;

  switch (action) {
    case 'getPageInfo':
      // Return basic page info
      sendResponse({
        success: true,
        data: {
          title: document.title,
          url: window.location.href,
          documentElement: {
            tagName: document.documentElement.tagName,
            id: document.documentElement.id,
            className: document.documentElement.className,
          },
        },
      });
      return false;

    case 'highlightElement':
      // Highlight an element by role/label/id
      // This could be used to visualize accessibility nodes
      const { selector } = message;
      if (selector) {
        try {
          const element = document.querySelector(selector);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            // Add temporary highlight
            (element as HTMLElement).style.outline = '3px solid red';
            setTimeout(() => {
              (element as HTMLElement).style.outline = '';
            }, 3000);
            sendResponse({ success: true });
          } else {
            sendResponse({ success: false, error: 'Element not found' });
          }
        } catch (error) {
          sendResponse({ success: false, error: (error as Error).message });
        }
      } else {
        sendResponse({ success: false, error: 'No selector provided' });
      }
      return false;

    default:
      sendResponse({ success: false, error: 'Unknown action' });
      return false;
  }
});

// Notify background script that content script is loaded
chrome.runtime.sendMessage({ action: 'contentScriptLoaded' });

// Optional: Log when accessibility tree changes in the page
// This uses the Accessibility Observer API when available
if ('AccessibilityObserver' in window) {
  console.log('[A11y Tree Inspector] AccessibilityObserver is available');
}

export {};
