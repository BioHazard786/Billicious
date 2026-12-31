import { expect, it } from "bun:test";

import { allowRedirectUri } from "@/lib/redirect-uri";

const CHATGPT = "https://chatgpt.com/connector_platform_oauth_redirect";
const allow = (uri: string, registered = [CHATGPT]) =>
  allowRedirectUri(uri, registered, registered.includes(uri));

it("accepts the registered address, with or without ChatGPT's window number", () => {
  expect(allow(CHATGPT)).toBe(true);
  expect(allow(`${CHATGPT}?windowId=1`)).toBe(true);
});

it("refuses every other change", () => {
  expect(allow(`${CHATGPT}?windowId=1&next=https://evil.example`)).toBe(false);
  expect(allow(`${CHATGPT}?windowId=1#x`)).toBe(false);
  expect(allow(`${CHATGPT}/../other?windowId=1`)).toBe(false);
  expect(allow("https://chatgpt.com.evil.example/?windowId=1")).toBe(false);
  // An app that never registered ChatGPT's address can't use it.
  expect(allow(`${CHATGPT}?windowId=1`, ["https://evil.example/cb"])).toBe(false);
  expect(allow("https://app.example/cb?windowId=1", ["https://app.example/cb"])).toBe(false);
});
