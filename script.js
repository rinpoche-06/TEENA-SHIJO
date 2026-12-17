// Countdown target: Engagement on January 17, 2027 at 12:00 PM IST
const WEDDING_DATE_ISO = "2027-01-17T12:00:00+05:30";

// Mobile navigation toggle
const menuButton = document.getElementById("menuButton");
const navLinks = document.getElementById("navLinks");

if (menuButton && navLinks) {
  menuButton.addEventListener("click", () => {
    const isOpen = navLinks.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
  });

  navLinks.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Open menu");
    });
  });
}

// Countdown timer
const cdDays = document.getElementById("cdDays");
const cdHours = document.getElementById("cdHours");
const cdMinutes = document.getElementById("cdMinutes");
const cdSeconds = document.getElementById("cdSeconds");
const countdownNote = document.getElementById("countdownNote");

function pad(n) {
  return String(Math.max(0, n)).padStart(2, "0");
}

function updateCountdown() {
  if (!WEDDING_DATE_ISO) {
    return;
  }
  const target = new Date(WEDDING_DATE_ISO).getTime();
  const now = Date.now();
  const diff = Math.max(0, target - now);

  if (diff === 0) {
    cdDays.textContent = "00";
    cdHours.textContent = "00";
    cdMinutes.textContent = "00";
    cdSeconds.textContent = "00";
    if (countdownNote) countdownNote.textContent = "Today is the day!";
    return;
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  cdDays.textContent = pad(days);
  cdHours.textContent = pad(hours);
  cdMinutes.textContent = pad(minutes);
  cdSeconds.textContent = pad(seconds);
  if (countdownNote) countdownNote.hidden = true;
}

if (WEDDING_DATE_ISO) {
  updateCountdown();
  setInterval(updateCountdown, 1000);
}

const defaultWishes = [
  {
    name: "With Love, Both Families",
    message:
      "May God bless Teena and Shijo with a lifetime of grace, laughter, and love that grows deeper every single day.",
  },
];

const wishList = document.getElementById("wishList");
const wishForm = document.getElementById("wishForm");
const wishName = document.getElementById("wishName");
const wishMessage = document.getElementById("wishMessage");
const wishSuccess = document.getElementById("wishSuccess");

const QUOTE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/><path d="M5 3a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2 1 1 0 0 1 1 1v1a2 2 0 0 1-2 2 1 1 0 0 0-1 1v2a1 1 0 0 0 1 1 6 6 0 0 0 6-6V5a2 2 0 0 0-2-2z"/></svg>`;

function renderWishes(wishes) {
  if (!wishList) return;
  wishList.innerHTML = "";
  wishes.forEach((wish) => {
    const article = document.createElement("article");
    article.className = "wish-card";
    article.innerHTML = QUOTE_SVG;

    const p = document.createElement("p");
    p.textContent = `“${wish.message}”`;
    article.appendChild(p);

    const span = document.createElement("span");
    span.textContent = wish.name;
    article.appendChild(span);

    wishList.appendChild(article);
  });
}

async function loadApprovedWishes() {
  try {
    const response = await fetch("/api/wishes", { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("Guestbook unavailable");
    const { wishes } = await response.json();
    renderWishes([...wishes, ...defaultWishes]);
  } catch {
    renderWishes(defaultWishes);
  }
}

renderWishes(defaultWishes);
loadApprovedWishes();
window.addEventListener("pageshow", (event) => {
  if (event.persisted) loadApprovedWishes();
});

if (wishForm) {
  const submit = wishForm.querySelector('button[type="submit"]');
  wishForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    const name = (wishName?.value || "").trim();
    const message = (wishMessage?.value || "").trim();
    wishSuccess.hidden = false;
    if (!name || !message) {
      wishSuccess.textContent = "Please enter your name and a wish.";
      return;
    }
    submit.disabled = wishName.readOnly = wishMessage.readOnly = true;
    wishSuccess.textContent = "Sending your wish…";
    try {
      const response = await fetch("/api/wishes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, message }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok || (await response.json()).saved !== true) {
        throw new Error("Unconfirmed wish");
      }
    } catch {
      wishSuccess.textContent = "We couldn't confirm delivery. Please try again later.";
      return;
    } finally {
      submit.disabled = wishName.readOnly = wishMessage.readOnly = false;
    }

    wishForm.reset();
    wishSuccess.textContent = "Thank you! Your wish will appear here once approved.";
  });
}

// Background Wedding Song via YouTube IFrame API (_HyrrVDjwuY) — always playing
const YOUTUBE_VIDEO_ID = "_HyrrVDjwuY";

let ytPlayer = null;
let ytReady = false;
let isPlaying = false;

function tryAutoPlay() {
  if (isPlaying || !ytReady || !ytPlayer) return;
  try {
    ytPlayer.unMute();
    ytPlayer.setVolume(100);
    ytPlayer.playVideo();
  } catch {
    // Wait for first user gesture if browser blocks initial autoplay
  }
}

window.onYouTubeIframeAPIReady = function () {
  ytPlayer = new YT.Player("ytPlayer", {
    width: "2",
    height: "2",
    videoId: YOUTUBE_VIDEO_ID,
    playerVars: {
      autoplay: 1,
      controls: 0,
      loop: 1,
      playlist: YOUTUBE_VIDEO_ID,
      playsinline: 1,
      rel: 0,
    },
    events: {
      onReady: () => {
        ytReady = true;
        tryAutoPlay();
      },
      onStateChange: (event) => {
        if (event.data === YT.PlayerState.PLAYING) {
          isPlaying = true;
        } else if (event.data === YT.PlayerState.ENDED) {
          isPlaying = false;
          ytPlayer.playVideo();
        } else if (event.data === YT.PlayerState.PAUSED) {
          isPlaying = false;
        }
      },
    },
  });
};

// Start playback on first tap/click anywhere if browser blocked initial autoplay
["pointerdown", "touchstart", "click", "keydown"].forEach((evt) => {
  document.addEventListener(
    evt,
    () => {
      if (!isPlaying) {
        tryAutoPlay();
      }
    },
    { passive: true }
  );
});
