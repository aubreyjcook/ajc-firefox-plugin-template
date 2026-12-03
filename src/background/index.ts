import { isExtensionMessage } from "../shared/messages";

// Event pages unload when idle. This count lives only in memory and resets
// when Firefox discards the background page. Use browser.storage for anything
// that must survive that.
let sessionMarkCount = 0;

browser.runtime.onMessage.addListener((message) => {
  if (!isExtensionMessage(message) || message.type !== "page-marked") {
    return undefined;
  }

  sessionMarkCount += 1;
  const text = sessionMarkCount > 99 ? "99+" : String(sessionMarkCount);
  void browser.action.setBadgeText({ text });
  void browser.action.setBadgeBackgroundColor({ color: "#3d3d3d" });
  return undefined;
});
