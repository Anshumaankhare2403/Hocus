// Runs strictly on configured AutoApply Pro dashboard origins (manifest content_scripts).
window.addEventListener('message', (event: MessageEvent) => {
  if (event.source !== window || event.origin !== window.location.origin) {
    return;
  }
  const data = event.data as { type?: string; payload?: unknown } | null;
  if (!data || typeof data.type !== 'string') {
    return;
  }

  if (data.type === 'AUTOAPPLY_EXTENSION_PAIR') {
    chrome.runtime.sendMessage({ type: 'PAIR_FROM_DASHBOARD', payload: data.payload });
  } else if (data.type === 'AUTOAPPLY_EXTENSION_DISCONNECT') {
    chrome.runtime.sendMessage({ type: 'DISCONNECT_EXTENSION' });
  }
});
