document.getElementById('save-btn').addEventListener('click', async () => {
  const noteInput = document.getElementById('note-input');
  const content = noteInput.value.trim();
  const statusDiv = document.getElementById('status');
  const saveBtn = document.getElementById('save-btn');
  
  if (!content) return;
  
  saveBtn.disabled = true;
  statusDiv.style.display = 'none';
  
  // Retrieve current active tab details for contextual metadata
  let metadata = { source_type: "note" };
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url && !tab.url.startsWith("chrome://")) {
      metadata.url = tab.url;
      metadata.title = tab.title;
    }
  } catch (e) {
    console.error("Failed to query active tab details:", e);
  }
  
  // Send save request to background service worker
  chrome.runtime.sendMessage({
    action: "save_clip",
    payload: { content, metadata }
  }, (response) => {
    saveBtn.disabled = false;
    statusDiv.style.display = 'block';
    
    if (response && response.status === "success") {
      statusDiv.className = "status-msg status-success";
      statusDiv.textContent = "Saved to Lumen! ✨";
      noteInput.value = "";
      
      // Auto-close popup on success
      setTimeout(() => {
        window.close();
      }, 1000);
    } else {
      statusDiv.className = "status-msg status-error";
      statusDiv.textContent = response?.message || "Failed to save. Is the API server running?";
    }
  });
});
