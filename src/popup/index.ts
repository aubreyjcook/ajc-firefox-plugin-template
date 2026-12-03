import { markPageMessage } from "../shared/messages";
import { getSettings } from "../shared/storage";

const titleElement = document.querySelector<HTMLParagraphElement>("#tab-title");
const statusElement = document.querySelector<HTMLParagraphElement>("#status");
const markButton = document.querySelector<HTMLButtonElement>("#mark");
const optionsLink = document.querySelector<HTMLAnchorElement>("#options");

function setStatus(text: string): void {
  if (statusElement) {
    statusElement.textContent = text;
  }
}

async function activeTab(): Promise<browser.tabs.Tab | undefined> {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}

async function markActiveTab(): Promise<void> {
  const tab = await activeTab();
  if (tab?.id === undefined) {
    setStatus("No active tab to mark.");
    return;
  }

  try {
    await browser.tabs.sendMessage(tab.id, markPageMessage);
    setStatus("Page marked.");
  } catch {
    setStatus(
      "Could not mark this page. Content scripts do not run on browser pages.",
    );
  }
}

markButton?.addEventListener("click", () => {
  void markActiveTab();
});

optionsLink?.addEventListener("click", (event) => {
  event.preventDefault();
  void browser.runtime.openOptionsPage();
});

async function init(): Promise<void> {
  const tab = await activeTab();
  if (titleElement) {
    titleElement.textContent = tab?.title ?? "No active tab";
  }

  const settings = await getSettings();
  setStatus(`Label “${settings.label}”`);
}

void init();
