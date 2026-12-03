import { getSettings, resolveSettings, saveSettings } from "../shared/storage";

const form = document.querySelector<HTMLFormElement>("#settings");
const labelInput = document.querySelector<HTMLInputElement>("#label");
const colorInput = document.querySelector<HTMLInputElement>("#color");
const statusElement = document.querySelector<HTMLParagraphElement>("#status");

function setStatus(text: string): void {
  if (statusElement) {
    statusElement.textContent = text;
  }
}

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!labelInput || !colorInput) {
    return;
  }

  const next = resolveSettings({
    label: labelInput.value,
    color: colorInput.value,
  });

  void saveSettings(next).then(() => {
    labelInput.value = next.label;
    colorInput.value = next.color;
    setStatus("Saved.");
  });
});

async function init(): Promise<void> {
  const settings = await getSettings();
  if (labelInput) {
    labelInput.value = settings.label;
  }
  if (colorInput) {
    colorInput.value = settings.color;
  }
}

void init();
