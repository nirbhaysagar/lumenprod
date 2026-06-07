const BACKEND_URL = "http://127.0.0.1:8000/save";

// 1. Create the Context Menu option on installation
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "save-to-lumen",
    title: "Save highlight to Lumen",
    contexts: ["selection"]
  });
  console.log("Lumen Context Menu registered.");
});

// 2. Handle Context Menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "save-to-lumen") {
    const textContent = info.selectionText;
    const tabUrl = tab.url;
    const tabTitle = tab.title;

    const payload = {
      content: textContent,
      metadata: {
        url: tabUrl,
        title: tabTitle,
        source_type: "clip"
      }
    };

    console.log("Saving highlight from context menu:", payload);
    const result = await saveToLumen(payload);

    if (result.status === "success") {
      // Send a command to content.js in the active tab to show the success toast
      chrome.tabs.sendMessage(tab.id, { action: "show_toast", status: "success" });
    } else {
      chrome.tabs.sendMessage(tab.id, { action: "show_toast", status: "error", message: result.message });
    }
  }
});

// 3. Listen for messages from popup.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "save_clip") {
    saveToLumen(request.payload)
      .then(result => sendResponse(result))
      .catch(err => sendResponse({ status: "error", message: err.message }));
    return true; // Keep message channel open for asynchronous sendResponse
  }
});

// Helper function to send HTTP POST request to local FastAPI backend
async function saveToLumen(payload) {
  try {
    const response = await fetch(BACKEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      const data = await response.json();
      return { status: "success", data: data.data };
    } else {
      const errText = await response.text();
      return { status: "error", message: `Server error: ${errText}` };
    }
  } catch (error) {
    console.error("Network error connecting to backend:", error);
    return { status: "error", message: "Failed to connect to API server." };
  }
}
