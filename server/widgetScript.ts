export function buildEmbeddableWidgetScript(baseUrl: string): string {
  return `(function () {
  if (window.__PulseDeskWidgetLoaded) return;
  window.__PulseDeskWidgetLoaded = true;

  var script = document.currentScript || (function () {
    var scripts = document.getElementsByTagName('script');
    for (var i = scripts.length - 1; i >= 0; i--) {
      if (scripts[i].src && scripts[i].src.indexOf('widget.js') !== -1) return scripts[i];
    }
    return null;
  })();

  var orgId = script ? (script.getAttribute('data-org') || '') : '';
  var accent = script ? (script.getAttribute('data-accent') || '#2563EB') : '#2563EB';
  var origin = ${JSON.stringify(baseUrl)};
  if (!origin && script && script.src) {
    try { origin = new URL(script.src).origin; } catch (e) { origin = window.location.origin; }
  }

  if (!orgId) {
    console.warn('[PulseDesk] Missing data-org attribute on widget.js script tag.');
    return;
  }

  var isOpen = false;

  var container = document.createElement('div');
  container.id = 'pulsedesk-widget-root';
  container.style.position = 'fixed';
  container.style.bottom = '20px';
  container.style.right = '20px';
  container.style.zIndex = '2147483000';
  container.style.fontFamily = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  var frameWrapper = document.createElement('div');
  frameWrapper.style.display = 'none';
  frameWrapper.style.width = '380px';
  frameWrapper.style.maxWidth = 'calc(100vw - 32px)';
  frameWrapper.style.height = '580px';
  frameWrapper.style.maxHeight = 'calc(100vh - 104px)';
  frameWrapper.style.marginBottom = '12px';
  frameWrapper.style.borderRadius = '16px';
  frameWrapper.style.overflow = 'hidden';
  frameWrapper.style.boxShadow = '0 20px 50px rgba(15, 23, 42, 0.22)';
  frameWrapper.style.border = '1px solid rgba(148, 163, 184, 0.3)';
  frameWrapper.style.background = '#ffffff';

  var iframe = document.createElement('iframe');
  iframe.src = origin + '/widget-embed?org=' + encodeURIComponent(orgId);
  iframe.style.width = '100%';
  iframe.style.height = '100%';
  iframe.style.border = '0';
  iframe.title = 'PulseDesk Live Support';
  frameWrapper.appendChild(iframe);

  var button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', 'Open support chat');
  button.style.width = '56px';
  button.style.height = '56px';
  button.style.borderRadius = '9999px';
  button.style.border = '0';
  button.style.background = accent;
  button.style.color = '#ffffff';
  button.style.cursor = 'pointer';
  button.style.display = 'flex';
  button.style.alignItems = 'center';
  button.style.justifyContent = 'center';
  button.style.marginLeft = 'auto';
  button.style.boxShadow = '0 10px 25px rgba(15, 23, 42, 0.2)';
  button.style.transition = 'transform 160ms ease';

  var chatSvg = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>';
  var closeSvg = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
  button.innerHTML = chatSvg;

  button.addEventListener('click', function () {
    isOpen = !isOpen;
    frameWrapper.style.display = isOpen ? 'block' : 'none';
    button.innerHTML = isOpen ? closeSvg : chatSvg;
  });

  container.appendChild(frameWrapper);
  container.appendChild(button);

  function mount() {
    if (!document.getElementById('pulsedesk-widget-root')) {
      document.body.appendChild(container);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
`;
}
