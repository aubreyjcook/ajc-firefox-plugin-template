import { isExtensionMessage } from "../shared/messages";
import { getSettings } from "../shared/storage";

const bannerId = "ajc-page-marker-banner";

function showBanner(label: string, color: string, title: string): void {
  document.getElementById(bannerId)?.remove();

  const banner = document.createElement("div");
  banner.id = bannerId;
  banner.className = "page-marker-banner";
  banner.style.backgroundColor = color;
  banner.textContent = `${label}: ${title}`;
  document.documentElement.append(banner);
}

async function markPage(): Promise<{ ok: true }> {
  const settings = await getSettings();
  const title = document.title || location.href;
  showBanner(settings.label, settings.color, title);
  await browser.runtime.sendMessage({ type: "page-marked", title });
  return { ok: true };
}

browser.runtime.onMessage.addListener((message) => {
  if (!isExtensionMessage(message) || message.type !== "mark-page") {
    return undefined;
  }

  return markPage();
});
