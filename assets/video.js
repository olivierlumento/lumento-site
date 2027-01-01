document.querySelectorAll("a[data-embed]").forEach((a) => a.addEventListener("click", (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  const f = document.createElement("iframe");
  f.src = a.dataset.embed; f.title = a.dataset.titre;
  f.allow = "autoplay; fullscreen; picture-in-picture"; f.allowFullscreen = true;
  const d = document.createElement("div"); d.className = "video"; d.append(f); a.replaceWith(d); f.focus();
}));
// Retire une actualité dont la date est passée
document.querySelectorAll("[data-fin]").forEach((e) => { if (e.dataset.fin && Date.now() > Date.parse(e.dataset.fin + "T23:59:59")) e.remove(); });
