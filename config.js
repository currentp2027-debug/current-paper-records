// Replace [CLIENT ID] with your Google Cloud OAuth 2.0 Web Client ID.
// Optional: set AUTH_BACKEND_URL to your deployed Cloudflare Worker URL (e.g. "https://your-worker.workers.dev")
// so users stay signed in for weeks across page reloads and token expiries.
window.APP_CONFIG = {
  GOOGLE_CLIENT_ID: "71612598582-hlmflld9ned1lub8s24lb37rv881fo5k.apps.googleusercontent.com",
  AUTH_BACKEND_URL: "https://cpr-auth.current-p-2027.workers.dev/"
};

