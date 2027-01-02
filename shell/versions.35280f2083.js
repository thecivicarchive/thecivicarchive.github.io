/* Two versions of the site, a click apart (John, 2026-12-05: "a 'beta future version' type of site so from the actual live
   production site you'll be able to click to go to future state site and vice-versa ... stay on an older version or come
   up or go back").
   The current version is the site itself. The next version is the copy where changes are tried first. This module is
   loaded by the shell's script and by the rider. The build writes in which copy it is on and where the other one lives,
   and leaves the module out of the site itself while John's switch for it is off.
   - On the next version it puts one strip where the draft banner was: what this copy is, and "Back to the current
     version".
   - On the current version it shows one strip, "Try the next version (beta)", closed for good with one tap; the way in
     then stays as a line in the page's footer.
   - Either link opens the SAME page in the other copy: the same path under that copy's root, with whatever follows ? and
     # kept. The other copy is first asked whether it has the page (one HEAD request, to the site's own server); if it
     does not, its front door opens instead.
   - The reader's choice is remembered on this device only (localStorage "tca.version.v1": {pick: "next" | "current", at,
     closed}). A reader who chose the next version and later arrives on the current one is asked once, in the strip,
     whether to go there. Nothing ever moves a reader by itself, and nothing about the reader is sent anywhere. */
import {t} from "./i18n.d705614426.js";
const D = document;
const CFG = {"copy":"current","other":"https://thecivicarchive.org/dev/","only":[]};      /* {copy: "next" | "current", other: the other copy's root, only: [paths only this copy has]} */
const ROOT = new URL("../", import.meta.url);
const NEXT = CFG.copy === "next";
const KEY = "tca.version.v1", TAB = "tca.version.tab";
/* on this computer's preview the two copies sit side by side, as /dev/ and /live/ */
const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
const OTHER = LOCAL ? new URL(NEXT ? "../live/" : "../dev/", ROOT).href : CFG.other;
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);
const store = {
  get() { try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); return s && typeof s === "object" ? s : {}; } catch (e) { return {}; } },
  set(s) { try { s.v = 1; localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
};
const tab = {
  get() { try { return sessionStorage.getItem(TAB); } catch (e) { return "?"; } },
  set(v) { try { sessionStorage.setItem(TAB, v); } catch (e) {} }
};

/* ---------- the same page in the other copy ---------- */
function rel() { const p = location.pathname, r = ROOT.pathname; return p.startsWith(r) ? p.slice(r.length) : ""; }
function onlyHere() { const r = rel(); return (CFG.only || []).some(p => r === p || r.startsWith(p)); }
function there(home) { return home ? OTHER : OTHER + rel() + location.search + location.hash; }
let asked = null, askedFor = null;
function has() {
  if (onlyHere()) return Promise.resolve(false);
  const r = rel();
  if (askedFor !== r) {
    askedFor = r;
    asked = Promise.race([
      fetch(OTHER + r, {method: "HEAD", cache: "no-store", credentials: "omit"}).then(x => x.ok || x.status === 405, () => true),
      new Promise(done => setTimeout(() => done(true), 2500))
    ]);
  }
  return asked;
}
function go(ev) {
  if (ev && (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button)) return;      /* a new tab or window: the browser's own doing */
  if (ev) ev.preventDefault();
  const s = store.get();
  s.pick = NEXT ? "current" : "next"; s.at = Date.now();
  if (NEXT) s.closed = true;      /* a reader who came back knows the way; the footer keeps it */
  store.set(s);
  has().then(ok => location.assign(there(!ok)));
}
function link(a) {
  const fresh = () => { a.href = there(onlyHere()); };
  fresh();
  for (const e of ["pointerenter", "focus", "touchstart", "contextmenu"]) a.addEventListener(e, () => { fresh(); has(); }, {passive: true});
  a.addEventListener("click", go);
  a.rel = "nofollow";
  return a;
}

/* ---------- the strip ---------- */
let strip = null;
function show(kind) {      /* "next": this is the next version; "invite": try it; "ask": you chose it before */
  const el = D.createElement("aside");
  el.className = "tca-ver tca-ver-" + (kind === "next" ? "next" : "cur");
  el.setAttribute("aria-label", t("Versions of this site"));
  el.setAttribute("data-tca-ver", kind);
  if (kind === "next")
    el.innerHTML = `<b class="tca-ver-tag">${esc(t("Next version (beta)"))}</b><span class="tca-ver-say">${esc(t("Still being built: parts may change."))}</span>`
      + `<a class="tca-ver-go">${esc(t("Back to the current version"))}</a>`;
  else if (kind === "ask")
    el.innerHTML = `<span class="tca-ver-say">${esc(t("Last time on this device you chose the next version of this site."))}</span>`
      + `<a class="tca-ver-go">${esc(t("Open this page there"))}</a><button type="button" class="tca-ver-stay">${esc(t("Stay on the current version"))}</button>`;
  else
    el.innerHTML = `<span class="tca-ver-say">${esc(t("A newer version of this site is being tried out."))}</span>`
      + `<a class="tca-ver-go">${esc(t("Try the next version (beta)"))}</a>`
      + `<button type="button" class="tca-ver-x" aria-label="${esc(t("Close this note"))}"><span aria-hidden="true">&times;</span></button>`;
  link(el.querySelector(".tca-ver-go"));
  const shut = pick => () => {
    const s = store.get(); s.closed = true; if (pick) { s.pick = pick; s.at = Date.now(); } store.set(s);
    el.remove(); strip = null;
  };
  const x = el.querySelector(".tca-ver-x"), stay = el.querySelector(".tca-ver-stay");
  if (x) x.addEventListener("click", shut(""));
  if (stay) stay.addEventListener("click", shut("current"));
  /* where the draft banner is, or failing that at the top of the page, after the skip link */
  const old = D.querySelector('aside.tca-draft, div.wip, div.draftnote, div[style*="#7c2d12"]');
  const skip = D.querySelector("body > .tca-skip, body > a.skip, body > .skip-link");
  if (old && NEXT) old.replaceWith(el);
  else if (skip) skip.after(el);
  else D.body.prepend(el);
  strip = el;
}

/* ---------- the line in the footer (the current version only): the way in once the strip is closed ---------- */
function foot() {
  if (D.querySelector(".tca-ver-foot")) return;
  const site = D.querySelector("footer [data-tca-site]");
  const f = site ? site.parentNode : (D.querySelector("footer.tca-foot") || D.querySelector("body > footer") || D.querySelector("footer"));
  if (!f) return;
  const p = D.createElement("p");
  p.className = "tca-ver-foot";
  const a = D.createElement("a");
  a.textContent = t("Try the next version of this site (beta)");
  p.appendChild(link(a));
  if (site) site.after(p); else f.appendChild(p);
}

function start() {
  const s = store.get(), fresh = !tab.get();
  tab.set(CFG.copy);
  if (NEXT) { show("next"); return; }
  foot();
  if (s.pick === "next" && fresh) show("ask");
  else if (!s.closed) show("invite");
}
const css = D.createElement("link");
css.rel = "stylesheet";
css.href = new URL("./versions.fbfbd28ceb.css", import.meta.url).href;
css.onload = css.onerror = () => { if (D.body) start(); else D.addEventListener("DOMContentLoaded", start, {once: true}); };
D.head.appendChild(css);
