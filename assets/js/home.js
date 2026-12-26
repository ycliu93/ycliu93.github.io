const root = document.documentElement;
const theme = document.querySelector(".theme");
theme.hidden = false;
theme.setAttribute("aria-pressed", root.dataset.theme === "dark");
theme.addEventListener("click", () => {
  const dark = root.dataset.theme !== "dark";
  root.dataset.theme = dark ? "dark" : "light";
  theme.setAttribute("aria-pressed", dark);
  try {
    localStorage.setItem("theme", root.dataset.theme);
  } catch {
    // Keep the current theme for this visit if storage is disabled.
  }
});

const sectionLinks = [...document.querySelectorAll('nav a[href^="#"]')];
const sections = sectionLinks.map(link => document.querySelector(link.hash));
const header = document.querySelector("header");

function highlightSection() {
  const threshold = header.offsetHeight + 40;
  const atEnd = window.scrollY > 0 && Math.ceil(window.scrollY + window.innerHeight) >= root.scrollHeight;
  const active = atEnd
    ? sections.length - 1
    : sections.findLastIndex(section => section.getBoundingClientRect().top <= threshold);
  if (sectionLinks[active]?.hasAttribute("aria-current")) return;
  sectionLinks.forEach((link, index) => {
    if (index === active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  });
}

window.addEventListener("scroll", highlightSection, { passive: true });
window.addEventListener("resize", highlightSection);
highlightSection();

const gallery = document.querySelector(".gallery");
const frames = [...gallery.querySelectorAll(".frame")];
const controls = document.querySelector(".controls");
const workNotes = controls.querySelectorAll(".work-notes p");
const viewer = document.querySelector("dialog");
const photo = viewer.querySelector("img");
const video = viewer.querySelector("video");
const compare = viewer.querySelector(".compare");
const mobile = matchMedia("(max-width: 740px)");
let selected = frames[0];

function showMedia() {
  const isMovie = selected.classList.contains("movie");
  const image = selected.querySelector("img");
  viewer.querySelector("h2").textContent = selected.querySelector(".model").textContent;
  viewer.querySelector(".source").href = selected.dataset.source;
  compare.hidden = !selected.dataset.before;
  compare.textContent = "Show original";
  photo.hidden = isMovie;
  video.hidden = !isMovie;

  if (isMovie) {
    video.poster = image.src;
    video.play().catch(() => { /* Native video controls remain available. */ });
  } else {
    video.pause();
    photo.src = image.src;
    photo.alt = image.alt;
  }
}

function selectFrame(frame) {
  selected = frame;
  for (const item of frames) {
    const active = item === selected;
    item.classList.toggle("selected", active);
    const name = item.querySelector(".caption").textContent.trim().replace(/\s+/g, " ");
    let action = active ? "View" : "Select";
    if (item.classList.contains("movie")) action = "Play";
    item.setAttribute("aria-label", action + " " + name + " sample");
  }
  for (const note of workNotes) {
    note.hidden = note.id !== frame.getAttribute("aria-controls");
  }
  if (viewer.open) showMedia();
}

function goToFrame(frame) {
  if (mobile.matches) {
    // Keep the underlying gallery aligned when navigating inside the viewer.
    gallery.scrollLeft = frame.offsetLeft - frames[0].offsetLeft;
  }
  selectFrame(frame);
}

function changeModel(direction, from = selected) {
  const index = (frames.indexOf(from) + direction + frames.length) % frames.length;
  goToFrame(frames[index]);
}

for (const frame of frames) {
  frame.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (selected !== frame) {
      goToFrame(frame);
      if (!frame.classList.contains("movie")) return;
    }
    viewer.showModal();
    showMedia();
  });
}

for (const group of [controls, viewer]) {
  group.querySelector(".previous").addEventListener("click", () => changeModel(-1));
  group.querySelector(".next").addEventListener("click", () => changeModel(1));
}

function browse(event) {
  if (event.target === video || !["ArrowRight", "ArrowLeft"].includes(event.key)) return;
  event.preventDefault();
  const focused = event.target.closest(".frame");
  changeModel(event.key === "ArrowRight" ? 1 : -1, focused || selected);
  if (focused) selected.focus({ preventScroll: true });
}

gallery.addEventListener("keydown", browse);
viewer.addEventListener("keydown", browse);
viewer.querySelector(".close").addEventListener("click", () => viewer.close());
viewer.addEventListener("close", () => {
  video.pause();
  selected.focus({ preventScroll: true });
});
viewer.addEventListener("click", event => {
  if (event.target !== viewer) return;
  const box = viewer.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) viewer.close();
});
compare.addEventListener("click", () => {
  const original = photo.getAttribute("src") === selected.dataset.before;
  photo.src = original ? selected.querySelector("img").src : selected.dataset.before;
  photo.alt = original ? selected.querySelector("img").alt : "Original garden with a brick path between the flowers";
  compare.textContent = original ? "Show original" : "Show edit";
});

gallery.addEventListener("scroll", () => {
  if (!mobile.matches) return;
  const step = frames[1].offsetLeft - frames[0].offsetLeft;
  const nearest = frames[Math.round(gallery.scrollLeft / step)];
  if (nearest && nearest !== selected) selectFrame(nearest);
}, { passive: true });
mobile.addEventListener("change", () => goToFrame(selected));
for (const button of controls.querySelectorAll("button")) button.hidden = false;
selectFrame(selected);

function normalize(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

const papers = [...document.querySelectorAll(".papers li")].map(row => {
  const fields = [...row.querySelectorAll(".venue, h3, p")];
  return {
    row,
    year: row.querySelector("time").dateTime,
    text: normalize(fields.map(field => field.textContent).join(" "))
  };
});
const search = document.querySelector(".search input");
const year = document.querySelector(".year select");
const results = document.querySelector(".results");
const reset = document.querySelector(".reset");
const years = new Set(papers.map(paper => paper.year));

for (const value of years) year.add(new Option(value, value));
document.querySelector(".filters").hidden = false;

function filterPapers() {
  const query = normalize(search.value);
  let count = 0;

  for (const paper of papers) {
    const matchesYear = !year.value || year.value === paper.year;
    paper.row.hidden = !matchesYear || !paper.text.includes(query);
    if (!paper.row.hidden) count++;
  }

  reset.hidden = count > 0;
  results.textContent = "";
  if (count === 0) {
    results.textContent = "No publications found.";
  } else if (query || year.value) {
    results.textContent = count === 1 ? "1 publication" : count + " publications";
  }
}

search.addEventListener("input", filterPapers);
year.addEventListener("change", filterPapers);
reset.addEventListener("click", () => {
  search.value = "";
  year.value = "";
  filterPapers();
  search.focus();
});
window.addEventListener("pageshow", filterPapers);

// Keep the existing visitor map on the public site only.
if (location.hostname === "ycliu93.github.io") {
  const map = document.createElement("script");
  map.id = "clustrmaps";
  map.src = "https://cdn.clustrmaps.com/map_v2.js?cl=ffffff&w=a&t=n&d=AlykiyJERn5mzH15z97rDSgBmOvbzSPpU2Gq2OB2-tw&co=2f2f2f&ct=ffffff&cmo=ffb6b6&cmn=bbdfff";
  document.querySelector(".visitors").append(map);
}
