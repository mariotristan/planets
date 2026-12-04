// Shared helpers: tabs, read-aloud, and drawing planets.

const byId = (id) => BODIES.find((b) => b.id === id);

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Draws a planet as a <div> of the given pixel size.
// With spin, its surface features slowly scroll across it so it looks like it's turning.
function drawPlanet(body, size, spin) {
  const el = document.createElement("div");
  el.className = "planet " + body.id + (body.rings ? " rings" : "");
  el.style.width = el.style.height = size + "px";
  el.style.background = body.features.concat(body.look).join(", ");
  if (body.rings) el.style.setProperty("--ring", Math.max(3, size / 8) + "px");
  if (spin && !reduceMotion) {
    el.classList.add("spin");
    // Only the feature layers move; the base look layers stay put.
    const baseLayers = Array(body.look.match(/gradient\(/g).length).fill("0 0");
    const at = (pos) => body.features.map(() => pos).concat(baseLayers).join(", ");
    const end = body.spin === "sideways" ? "0 " + size + "px"
      : body.spin === "backward" ? -size + "px 0"
      : size + "px 0";
    el.animate({ backgroundPosition: [at("0 0"), at(end)] }, { duration: 20000, iterations: Infinity });
  }
  return el;
}

// Read-aloud using the browser's built-in voice, in the current language.
const canSpeak = "speechSynthesis" in window;

// The friendliest installed voice for a language like "en-US", or null to let the browser pick.
// The right accent comes first, then natural/enhanced voices, then voices that work offline.
// Apple's novelty and robotic voices (Albert, Zarvox, Grandpa...) are never picked.
const GOOD_VOICE = /natural|neural|enhanced|premium|siri/i;
const SILLY_VOICE = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|pipe organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
let voices = [];
if (canSpeak) {
  // Some browsers (Chrome) load the voice list a moment after the page.
  voices = speechSynthesis.getVoices();
  speechSynthesis.addEventListener?.("voiceschanged", () => (voices = speechSynthesis.getVoices()));
}
function pickVoice(want) {
  if (!voices.length) voices = speechSynthesis.getVoices();
  want = want.toLowerCase();
  let best = null;
  let bestScore = -1;
  for (const v of voices) {
    const vLang = v.lang.replace("_", "-").toLowerCase(); // Android says "en_US"
    if (vLang.slice(0, 2) !== want.slice(0, 2) || SILLY_VOICE.test(v.name)) continue;
    if (!v.localService && !navigator.onLine) continue; // online voices go silent offline
    const score = (vLang === want ? 10 : 0) + (GOOD_VOICE.test(v.name) ? 4 : 0) +
      (v.localService ? 2 : 0) + (v.default ? 1 : 0);
    if (score > bestScore) {
      best = v;
      bestScore = score;
    }
  }
  return best;
}

function speak(text) {
  if (!canSpeak) return;
  speechSynthesis.cancel();
  // Emoji and symbols are dropped so they aren't read out; accented letters and ¡¿ stay.
  const u = new SpeechSynthesisUtterance(text.replace(/[^\p{L}\p{N}\s!?¡¿,.']/gu, ""));
  u.lang = lang === "es" ? "es-MX" : "en-US";
  const voice = pickVoice(u.lang);
  if (voice) u.voice = voice;
  u.rate = 0.85;
  u.pitch = 1.1;
  speechSynthesis.speak(u);
}
function stopSpeaking() {
  if (canSpeak) speechSynthesis.cancel();
}

// Astronaut Bruno, the guide. Tap him to hear what he says.
const bubble = document.getElementById("bubble");
function setBruno(text) {
  bubble.textContent = text;
  // Restart the little "pop" so the child notices Bruno said something new.
  bubble.classList.remove("pop-in");
  void bubble.offsetWidth;
  bubble.classList.add("pop-in");
}
document.getElementById("bruno").addEventListener("click", () => speak(bubble.textContent));
setBruno(t("brunoSays").explore);

// Tabs
const tabs = document.querySelectorAll(".tab");
tabs.forEach((tab) =>
  tab.addEventListener("click", () => {
    stopSpeaking();
    setBruno(t("brunoSays")[tab.dataset.tab]);
    tabs.forEach((t) => t.classList.toggle("active", t === tab));
    document.querySelectorAll(".panel").forEach((p) =>
      p.classList.toggle("active", p.id === tab.dataset.tab)
    );
  })
);

// After switching language, Bruno says the current tab's intro in the new language.
document.addEventListener("langchange", () => {
  stopSpeaking();
  setBruno(t("brunoSays")[document.querySelector(".tab.active").dataset.tab]);
});

// Save the app for offline use and installing on a tablet. Browsers only allow this
// over https or localhost, so it's skipped when index.html is opened as a file.
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js");
}
