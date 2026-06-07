chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "show_toast") {
    showToast(request.status, request.message);
  }
});

function showToast(status, errorMessage) {
  // Remove existing toast if present
  const existingToast = document.getElementById("lumen-toast");
  if (existingToast) {
    existingToast.remove();
  }

  // Create toast container element
  const toast = document.createElement("div");
  toast.id = "lumen-toast";
  
  if (status === "success") {
    toast.className = "lumen-toast-success";
    toast.innerHTML = `
      <span class="lumen-toast-icon">✨</span>
      <span class="lumen-toast-text">Saved to Lumen</span>
    `;
  } else {
    toast.className = "lumen-toast-error";
    toast.innerHTML = `
      <span class="lumen-toast-icon">❌</span>
      <span class="lumen-toast-text">${errorMessage || "Save Failed"}</span>
    `;
  }

  document.body.appendChild(toast);

  // Trigger slide-in animation
  setTimeout(() => {
    toast.classList.add("lumen-toast-show");
  }, 50);

  // Slide-out and remove element after 2.5 seconds
  setTimeout(() => {
    toast.classList.remove("lumen-toast-show");
    toast.classList.add("lumen-toast-hide");
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 2500);
}
