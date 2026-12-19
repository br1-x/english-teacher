import assert from "node:assert/strict"
import { test } from "node:test"
import { detectInstallPlatform, isIosUserAgent } from "../src/features/install/platform.ts"

const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
const IPAD_SAFARI_DESKTOP_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15"
const IPAD_OLD_UA = "Mozilla/5.0 (iPad; CPU OS 12_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1"
const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
const DESKTOP_CHROME = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
const MAC_SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15"

test("iPhone Safari is detected as ios", () => {
  assert.equal(detectInstallPlatform({ userAgent: IPHONE_SAFARI, maxTouchPoints: 5 }), "ios")
})

test("iPad with desktop-style Safari UA is detected as ios via touch points", () => {
  assert.equal(detectInstallPlatform({ userAgent: IPAD_SAFARI_DESKTOP_UA, maxTouchPoints: 5 }), "ios")
  assert.equal(detectInstallPlatform({ userAgent: IPAD_OLD_UA }), "ios")
})

test("a real Mac without touch is not iOS", () => {
  assert.equal(isIosUserAgent(MAC_SAFARI, 0), false)
  assert.equal(detectInstallPlatform({ userAgent: MAC_SAFARI, maxTouchPoints: 0 }), "desktop")
})

test("Android Chrome is detected as android", () => {
  assert.equal(detectInstallPlatform({ userAgent: ANDROID_CHROME, maxTouchPoints: 5 }), "android")
})

test("desktop Chrome is detected as desktop", () => {
  assert.equal(detectInstallPlatform({ userAgent: DESKTOP_CHROME, maxTouchPoints: 0 }), "desktop")
})

test("standalone display mode is installed on any platform", () => {
  assert.equal(detectInstallPlatform({ userAgent: ANDROID_CHROME, displayStandalone: true }), "installed")
  assert.equal(detectInstallPlatform({ userAgent: DESKTOP_CHROME, displayStandalone: true }), "installed")
})

test("iOS home-screen launch (navigator.standalone) is installed", () => {
  assert.equal(detectInstallPlatform({ userAgent: IPHONE_SAFARI, maxTouchPoints: 5, iosStandalone: true }), "installed")
})

test("Capacitor native app is never offered install UI", () => {
  assert.equal(detectInstallPlatform({ userAgent: ANDROID_CHROME, native: true }), "native")
  assert.equal(detectInstallPlatform({ userAgent: IPHONE_SAFARI, native: true }), "native")
})
