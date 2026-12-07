import assert from "node:assert/strict"
import { test } from "node:test"
import { isHostnameBlocked, resolveRedirectTarget, safePublicUrl } from "../agent/lib/safe-url"

test("only public https links are fetched", () => {
  assert.equal(safePublicUrl("https://northwind.example/careers"), "https://northwind.example/careers")
  assert.equal(safePublicUrl("http://northwind.example/careers"), null)
  assert.equal(safePublicUrl("https://user:pass@northwind.example/"), null)
  assert.equal(safePublicUrl("ftp://northwind.example/"), null)
  assert.equal(safePublicUrl("not a url"), null)
})

test("links into a private network are refused", () => {
  for (const host of [
    "localhost",
    "127.0.0.1",
    "10.0.0.8",
    "192.168.1.1",
    "172.16.0.1",
    "169.254.169.254",
    "metadata.google.internal",
    "printer.local",
    "[::1]",
    "100.64.0.1",
  ]) {
    assert.equal(isHostnameBlocked(host), true, host)
    assert.equal(safePublicUrl(`https://${host}/`), null, host)
  }
  assert.equal(isHostnameBlocked("172.32.0.1"), false)
  assert.equal(isHostnameBlocked("northwind.example"), false)
})

test("a redirect is checked like the first link", () => {
  assert.equal(resolveRedirectTarget("/jobs/1", "https://northwind.example/x"), "https://northwind.example/jobs/1")
  assert.equal(resolveRedirectTarget("https://169.254.169.254/latest", "https://northwind.example/x"), null)
  assert.equal(resolveRedirectTarget("http://northwind.example/", "https://northwind.example/x"), null)
})
