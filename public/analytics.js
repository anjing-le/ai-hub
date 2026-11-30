// Public Cloudflare beacon ID; not an API credential.
// Count full-page visits only; tab/detail navigation is not a new page view.
if (location.hostname === 'ai-hub.anjing.cc') {
  const beacon = document.createElement('script');
  beacon.type = 'module';
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  beacon.dataset.cfBeacon = '{"token":"e79c18febc70437ca33cc1d6eb77d220","spa":false}';
  document.head.append(beacon);
}
