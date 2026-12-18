# Public SelfENG entry regression tests

From `web/`:

```sh
npm ci
npx playwright install chromium
npm run build
npm run test:guest-browser
```

The suite starts a loopback-only Vite preview of `dist/` on port 4183. It checks
desktop and mobile viewports. All APIs are stubbed, non-local network traffic
is blocked, and canonical `https://selfeng.app/question/...` requests
are fulfilled from the local preview. Production is never contacted. Web Share
and the clipboard are mocked; nothing is sent to a person or external app.

An existing Chromium can be selected with `SELFENG_CHROMIUM_PATH=/absolute/path/to/chrome`.
Results go to `/tmp/selfeng-guest-browser-results`. Run `npm run build:apk` before
the same suite to check the Capacitor web bundle. This does not replace testing
the Android Share plugin, speakers, volume controls or installed App Links on a
physical device.

Coverage includes all four lesson completions, correct/incorrect feedback,
refresh/retry, unchanged guest progress on isolated shared questions, invalid
IDs, cancelled sharing, clipboard/manual fallbacks, factual broker message
assembly, normal and separate-phrase MP3 playback, stopping on navigation,
audio-unavailable text fallback, and protected routes/onboarding.
