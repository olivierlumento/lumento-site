// Sélections de films envoyées aux clients. Toute la sélection tient dans l'adresse, après le # :
// rien n'est enregistré sur le site ni dans le dépôt, qui est public.
(() => {
const $ = (id) => document.getElementById(id);
const base = new URL("../", document.currentScript.src).href;
const catalogue = JSON.parse($("catalogue-films").textContent);
const parCle = new Map(catalogue.map((f) => [f.cle, f]));
const el = (tag, props, ...enfants) => { const e = Object.assign(document.createElement(tag), props); e.append(...enfants); return e; };
const txt = (v, max = 300) => (typeof v === "string" ? v : "").trim().slice(0, max);

/* ---------- Liens vidéo ---------- */
function lire(lien) {
  let u; try { u = new URL(/^https?:/i.test(lien) ? lien : "https://" + lien); } catch { return null; }
  const hote = u.hostname.replace(/^(www|m)\./, ""), p = u.pathname.split("/").filter(Boolean);
  if (/^(youtu\.be|youtube\.com|youtube-nocookie\.com)$/.test(hote)) {
    const court = ["shorts", "embed", "live"].includes(p[0]), id = hote === "youtu.be" ? p[0] : court ? p[1] : u.searchParams.get("v");
    return /^[\w-]{11}$/.test(id || "") ? { site: "YouTube", vertical: p[0] === "shorts", image: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, page: "https://www.youtube.com/watch?v=" + id, embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1` } : null;
  }
  if (/^(player\.)?vimeo\.com$/.test(hote)) {
    const i = p.findLastIndex((x) => /^\d{5,}$/.test(x)); if (i < 0) return null;
    const h = [u.searchParams.get("h"), p[i + 1]].find((x) => /^[0-9a-f]{6,}$/i.test(x || "")) || "";
    return { site: "Vimeo", page: `https://vimeo.com/${p[i]}${h && "/" + h}`, embed: `https://player.vimeo.com/video/${p[i]}?${h && `h=${h}&`}autoplay=1&dnt=1&playsinline=1` };
  }
  if (hote === "instagram.com") {
    const i = p.findIndex((x) => ["reel", "reels", "p", "tv"].includes(x)), id = p[i + 1];
    if (i < 0 || p[0] === "share" || !/^[\w-]{5,}$/.test(id || "")) return null;
    const page = `https://www.instagram.com/${p[i] === "p" ? "p" : "reel"}/${id}/`;
    return { site: "Instagram", vertical: true, page, embed: page + "embed/" };
  }
  return null;
}

/* ---------- Sélection <-> adresse ---------- */
// Un film du site : [clé, vues]. Un film ajouté à la main : [lien, vues, titre, client, année, lien Instagram]
function coder(s) {
  const d = [s.client, s.mot, s.films.map((f) => (parCle.has(f.cle) ? [f.cle, f.vues] : [f.lien, f.vues, f.titre, f.client, f.annee, f.instagram]))];
  let b = ""; for (const o of new TextEncoder().encode(JSON.stringify(d))) b += String.fromCharCode(o);
  return btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decoder(code) {
  const b = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
  const [client, mot, films] = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0))));
  return { client: txt(client), mot: txt(mot, 2000), films: films.slice(0, 60).map((f) => {
    if (parCle.has(f[0])) return { ...parCle.get(f[0]), vues: txt(f[1], 80) };
    const v = lire(txt(f[0], 500)); if (!v) return null;
    return { lien: v.page, vues: txt(f[1], 80), titre: txt(f[2]), client: txt(f[3]), annee: txt(f[4], 20), instagram: lire(txt(f[5], 500))?.site === "Instagram" ? lire(f[5]).page : "", vertical: v.vertical };
  }).filter(Boolean) };
}
const extraire = (adresse) => { const m = String(adresse).match(/#s=([\w-]+)/); if (!m) return null; try { return decoder(m[1]); } catch { return null; } };
const sousTitre = (f) => [f.client, f.annee].filter(Boolean).join(", ");

/* ---------- Page du client ---------- */
function afficher() {
  const s = extraire(location.hash);
  $("sel-vide").hidden = !!(s && s.films.length);
  $("sel-page").hidden = !(s && s.films.length);
  if (!s) return;
  $("sel-titre").textContent = s.client ? `Une sélection pour ${s.client}` : "Une sélection de films";
  $("sel-mot").textContent = s.mot; $("sel-mot").hidden = !s.mot;
  $("sel-films").replaceChildren(...s.films.map((f) => {
    const v = lire(f.lien), vertical = f.vertical || v.site === "Instagram";
    const bouton = el("button", { className: "video", type: "button" });
    bouton.setAttribute("aria-label", "Voir la vidéo : " + f.titre);
    const mot = el("span", { className: "mot", textContent: f.titre || v.site }), image = f.image ? base + f.image : v.image;
    const img = image && el("img", { src: image, alt: "", loading: "lazy", onerror: () => img.replaceWith(mot) });
    bouton.append(img || mot);
    const etiquette = el("span", {});
    etiquette.innerHTML = '<svg aria-hidden="true" width="16" height="18" viewBox="0 0 16 18"><path d="M0 0 L16 9 L0 18 Z"/></svg>Voir la vidéo';
    etiquette.style.paddingLeft = "20px"; bouton.append(etiquette);
    bouton.onclick = () => {
      const cadre = el("iframe", { src: v.embed, title: f.titre || "Vidéo", allow: "autoplay; encrypted-media; fullscreen; picture-in-picture", allowFullscreen: true, referrerPolicy: "strict-origin-when-cross-origin" });
      bouton.replaceWith(el("div", { className: "video" + (v.site === "Instagram" ? " ig" : "") }, cadre)); cadre.focus();
    };
    const liens = el("p", { className: "liens" });
    if (f.fiche) liens.append(el("a", { href: base + f.fiche, textContent: "Lire la présentation du film" }));
    const ig = v.site === "Instagram" ? v.page : f.instagram;
    if (ig) liens.append(el("a", { href: ig, target: "_blank", rel: "noopener", textContent: "Voir sur Instagram" }));
    return el("article", { className: "sel-film" + (vertical ? " vertical" : "") }, el("div", { className: "ecran" }, bouton),
      el("div", { className: "infos" }, el("p", { className: "gris", textContent: sousTitre(f) }), el("h2", { textContent: f.titre }),
        ...(f.vues ? [el("p", { className: "vues", textContent: f.vues })] : []), liens));
  }));
}

/* ---------- Préparation ---------- */
function composer() {
  const CLE = "lumento-selection"; let s = { client: "", mot: "", films: [] };
  try { s = extraire("#s=" + localStorage.getItem(CLE)) || s; } catch {}
  const garder = () => { try { localStorage.setItem(CLE, coder(s)); } catch {} boutons(); };
  const adresse = () => base + "selection/#s=" + coder(s);
  const boutons = () => { $("copier").disabled = $("apercu").disabled = !s.films.length; };
  const outil = (texte, nom, clic, inactif) => { const b = el("button", { type: "button", textContent: texte, onclick: clic, disabled: !!inactif }); b.setAttribute("aria-label", nom); return b; };
  const mini = (f) => { const m = el("span", { className: "mini" }); const v = lire(f.lien), image = f.image ? base + f.image : v.image; if (image) m.style.backgroundImage = `url("${image}")`; else m.textContent = v.site; return m; };
  let minuteur;
  function avis(texte, annuler) {
    const [t, b] = $("avis").children; t.textContent = texte; b.hidden = !annuler; $("avis").hidden = false;
    b.onclick = () => { $("avis").hidden = true; annuler(); };
    clearTimeout(minuteur); minuteur = setTimeout(() => ($("avis").hidden = true), 7000);
  }
  function liste() {
    $("choisis").replaceChildren(...s.films.map((f, i) => {
      const bouger = (d) => () => { s.films.splice(i, 1); s.films.splice(i + d, 0, f); tout(); };
      const vues = el("input", { value: f.vues || "", placeholder: "Ex. 1,2 M de vues sur Instagram", oninput: () => { f.vues = vues.value.trim(); garder(); } });
      return el("li", {}, mini(f), el("div", {}, el("strong", { textContent: f.titre }), el("span", { className: "gris", textContent: sousTitre(f) })),
        el("div", { className: "boutons" }, outil("↑", "Monter " + f.titre, bouger(-1), !i), outil("↓", "Descendre " + f.titre, bouger(1), i === s.films.length - 1),
          outil("×", "Retirer " + f.titre, () => { s.films.splice(i, 1); tout(); avis("Film retiré", () => { s.films.splice(i, 0, f); tout(); }); })),
        el("label", { className: "plein" }, "Audience affichée", vues));
    }));
    $("aucun").hidden = s.films.length > 0;
  }
  function choix() {
    const simple = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), q = simple($("chercher").value);
    $("catalogue").replaceChildren(...catalogue.filter((f) => simple([f.titre, f.client, f.annee].join(" ")).includes(q)).map((f) => {
      const pris = s.films.some((x) => x.cle === f.cle);
      return el("li", {}, mini(f), el("div", {}, el("strong", { textContent: f.titre }), el("span", { className: "gris", textContent: [sousTitre(f), lire(f.lien).site].filter(Boolean).join(" · ") })),
        outil(pris ? "Ajouté" : "Ajouter", (pris ? "Déjà ajouté : " : "Ajouter ") + f.titre, () => { s.films.push({ ...f }); tout(); }, pris));
    }));
  }
  function tout() { $("client").value = s.client; $("mot").value = s.mot; liste(); choix(); garder(); }
  $("client").oninput = () => { s.client = $("client").value.trim(); garder(); };
  $("mot").oninput = () => { s.mot = $("mot").value.trim(); garder(); };
  $("chercher").oninput = choix;
  $("ajout").onsubmit = (e) => {
    e.preventDefault();
    const v = lire($("a-lien").value.trim()), ig = $("a-instagram").value.trim(), vi = ig && lire(ig);
    $("a-erreur").textContent = !v ? "Lien non reconnu. Il faut l’adresse complète d’une vidéo YouTube, Vimeo ou Instagram (instagram.com/reel/…)."
      : ig && vi?.site !== "Instagram" ? "Le second lien n’est pas une publication Instagram." : "";
    if ($("a-erreur").textContent) return;
    s.films.push({ lien: v.page, titre: $("a-titre").value.trim(), client: $("a-client").value.trim(), annee: $("a-annee").value.trim(), vues: $("a-vues").value.trim(), instagram: vi ? vi.page : "", vertical: v.vertical });
    e.target.reset(); tout(); avis("Film ajouté");
  };
  $("reprendre").onsubmit = (e) => {
    e.preventDefault(); const r = extraire($("r-lien").value), avant = s;
    $("r-erreur").textContent = r ? "" : "Ce lien ne contient pas de sélection complète.";
    if (r) { s = r; e.target.reset(); tout(); avis("Sélection reprise", () => { s = avant; tout(); }); }
  };
  $("vider").onclick = () => { const avant = s; s = { client: "", mot: "", films: [] }; tout(); avis("Nouvelle sélection", () => { s = avant; tout(); }); };
  $("apercu").onclick = () => window.open(adresse(), "_blank");
  $("copier").onclick = async () => {
    try { await navigator.clipboard.writeText(adresse()); avis("Lien copié"); }
    catch { $("r-lien").value = adresse(); $("reprendre").parentElement.open = true; $("r-lien").select(); avis("Copiez le lien affiché dans le champ."); }
  };
  tout();
}

if ($("sel-page")) {
  // Les liens internes (« Contact ») ne doivent pas effacer la sélection de l'adresse
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("a[href*='#']"), id = a && a.getAttribute("href").split("#")[1], cible = id && a.href.split("#")[0] === location.href.split("#")[0] && $(id);
    if (cible) { e.preventDefault(); cible.scrollIntoView(); cible.tabIndex = -1; cible.focus({ preventScroll: true }); }
  });
  addEventListener("hashchange", afficher); afficher();
} else composer();
})();
