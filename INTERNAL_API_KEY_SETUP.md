# Internal YouTube API Key Setup

YouTube search requires a local `config.js`. Without it, the rest of the app can open, but YouTube search is unavailable.

1. Clone or pull the public repository and locate `config.example.js`.
2. Copy it to `config.js` in the project root.
3. Replace the four placeholders with the four keys provided through the team's private channel. Do not edit application code.
4. Save `config.js`, then start the app using the existing local server workflow in `README.md`.

`config.js` is Git-ignored. Never commit it, paste keys into public GitHub issues or commits, or include keys in screenshots, logs, or diagnostic reports. If a key is committed accidentally, revoke or rotate it in Google Cloud Console.

These keys are used by browser JavaScript and are visible to application users through developer tools. `config.js` is not secure secret storage. Restrict each key to YouTube Data API v3 and set HTTP referrer restrictions for the deployment domains. Monitor quota usage in Google Cloud Console; key configuration does not change quota policy.

## Troubleshooting

- If `config.js` is missing, copy `config.example.js` to `config.js`, enter the four approved keys, and reload the page. The app still opens without it, but YouTube search requires this configuration.
- If a missing-key message appears, check that the file is named exactly `config.js`, is in the same folder as `index.html`, defines `window.YT_API_KEYS`, and contains non-placeholder values. Also check the browser console for a script load error.
- Verify without revealing keys by confirming that search proceeds after configuration without any API key entry in the UI. Do not print key contents or share screenshots of the config file.
- To update keys, replace the four values locally in `config.js`, save, and reload. Keep the four-key limit and use only team-approved keys.
