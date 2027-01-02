import fs from "node:fs";
import path from "node:path";
import * as yaml from "js-yaml";
import Image from "@11ty/eleventy-img";
import { HtmlBasePlugin } from "@11ty/eleventy";

const RUBRIQUES = ["Art et culture", "Histoires humaines", "Documentaires de marque"];
const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function videoInfo(url) {
  if (!url) return null;
  let m = String(url).match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/);
  if (m) return { embed: `https://player.vimeo.com/video/${m[1]}?${m[2] ? "h=" + m[2] + "&" : ""}autoplay=1&dnt=1` };
  m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  if (m) return { embed: `https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0` };
  return { embed: "" };
}

async function picture(src, alt = "", sizes = "100vw", eager = false) {
  const file = src ? path.join(".", src.replace(/^\//, "")) : "";
  if (!file || !fs.existsSync(file)) return `<span class="vide"></span>`;
  const meta = await Image(file, {
    widths: [480, 960, 1600], formats: ["webp", "jpeg"], outputDir: "./_site/img/", urlPath: "/img/",
    sharpJpegOptions: { quality: 80, mozjpeg: true }, sharpWebpOptions: { quality: 78 },
  });
  return Image.generateHTML(meta, { alt: esc(alt), sizes, loading: eager ? "eager" : "lazy", decoding: "async", ...(eager ? { fetchpriority: "high" } : {}) });
}

// Rangées de photos : chaque image garde son format, les rangées s'ajustent en largeur
async function galerie(photos) {
  const figures = await Promise.all((photos || []).filter((p) => p.image).map(async (p) => {
    const file = path.join(".", p.image.replace(/^\//, ""));
    if (!fs.existsSync(file)) return "";
    const { width, height } = (await Image(file, { widths: ["auto"], formats: ["jpeg"], dryRun: true })).jpeg[0];
    const r = (width / height).toFixed(3);
    return `<figure style="--r:${r}">${await picture(p.image, p.legende || "Photographie de Lumento", `(max-width: 760px) 100vw, ${Math.round(r * 420)}px`)}${p.legende || p.auteur ? `<figcaption>${esc(p.legende)}${p.auteur ? `<span class="auteur">© ${esc(p.auteur)}</span>` : ""}</figcaption>` : ""}</figure>`;
  }));
  return `<div class="galerie">${figures.join("")}</div>`;
}

export default function (cfg) {
  cfg.addPlugin(HtmlBasePlugin);
  cfg.addDataExtension("yml,yaml", (c) => yaml.load(c));
  cfg.addPassthroughCopy("assets");
  cfg.addPassthroughCopy({ static: "/" });
  ["README.md", "GUIDE.md"].forEach((f) => cfg.ignores.add(f));

  const tous = (api) => api.getFilteredByGlob("content/films/*.md");
  const visibles = (api) => tous(api).filter((f) => f.data.visible !== false).sort((a, b) => (a.data.ordre ?? 99) - (b.data.ordre ?? 99));
  cfg.addCollection("films", visibles);
  cfg.addCollection("accueil", (api) => visibles(api).filter((f) => f.data.accueil).sort((a, b) => Number(b.data.annee) - Number(a.data.annee) || a.data.accueil - b.data.accueil));
  cfg.addCollection("rubriques", (api) => RUBRIQUES.map((nom) => ({ nom, films: visibles(api).filter((f) => f.data.rubrique === nom && f.data.selection) })).filter((r) => r.films.length));
  // Films hors sélection : en liste, sous les vignettes de la page Films
  cfg.addCollection("autres", (api) => {
    const reste = visibles(api).filter((f) => !f.data.selection);
    const art = (f) => f.data.rubrique === "Art et culture";
    return [{ titre: "Expositions et artistes", films: reste.filter(art) }, { titre: "Documentaires et séries", films: reste.filter((f) => !art(f)) }].filter((g) => g.films.length);
  });
  cfg.addFilter("adresseFilm", (films, slug) => (films.find((f) => f.fileSlug === slug) || {}).url);
  // Anciennes adresses de lumento.fr : vers la fiche si elle est visible, sinon vers la liste des films
  cfg.addCollection("redirections", (api) => [
    ...tous(api).flatMap((f) => (f.data.anciennes_urls || []).map((de) => ({ de, vers: f.data.visible !== false ? f.data.page.url || f.url : "/films/" }))),
    ...yaml.load(fs.readFileSync("_data/redirections.yml", "utf8")),
  ]);

  cfg.addFilter("enCours", (a) => Boolean(a && a.titre && (!a.fin || new Date(`${a.fin}T23:59:59`) >= new Date())));
  cfg.addFilter("video", videoInfo);
  cfg.addFilter("domaine", (u) => String(u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""));
  cfg.addFilter("sansProtocoleTel", (t) => "+33" + String(t).replace(/\D/g, "").replace(/^0/, ""));
  cfg.addFilter("voisins", (films, url, rubrique) => {
    // Les films qui suivent dans la même rubrique, puis les autres
    const n = films.findIndex((f) => f.url === url);
    const autres = [...films.slice(n + 1), ...films.slice(0, Math.max(n, 0))].filter((f) => f.data.selection);
    return [...autres.filter((f) => f.data.rubrique === rubrique), ...autres.filter((f) => f.data.rubrique !== rubrique)].slice(0, 3);
  });
  cfg.addFilter("paragraphes", (s) => String(s || "").trim().split(/\n\s*\n/).map((p) => `<p>${esc(p)}</p>`).join("\n"));
  cfg.addFilter("insecables", (s) => String(s || "").replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"));
  cfg.addTransform("typo", function (html) {
    if (!(this.page.outputPath || "").endsWith(".html")) return html;
    return html.split(/(<(?:script|style)[\s\S]*?<\/(?:script|style)>|<[^>]+>)/).map((t, i) => (i % 2 ? t : t.replace(/ ([:;?!»×])/g, "\u00a0$1").replace(/([«×]) /g, "$1\u00a0"))).join("");
  });
  cfg.addFilter("absolu", (u, base) => (u && !/^https?:/.test(u) ? base.replace(/\/$/, "") + u : u));
  cfg.addShortcode("annee", () => String(new Date().getFullYear()));
  cfg.addAsyncShortcode("picture", picture);
  cfg.addAsyncShortcode("galerie", galerie);
  cfg.addAsyncShortcode("cartes", async (films) => (await Promise.all(films.map(async (f) => `<a class="carte" href="${f.url}">
${await picture(f.data.vignette || f.data.photos?.[0]?.image, "", "(max-width: 760px) 100vw, 400px")}
<span><span class="gris">${esc(f.data.client || "Production indépendante")}</span><span class="nom">${esc(f.data.titre)}</span><span class="gris">${esc(f.data.format)}, ${esc(f.data.annee)}</span></span>
</a>`))).join("\n"));
  // Films proposés dans /selection/composer/ : ceux qui ont une vidéo YouTube, Vimeo ou Instagram
  cfg.addAsyncShortcode("catalogue", async (films, enligne) => {
    const insta = (d) => [d.video, ...(d.regarder || []).map((r) => r.lien)].find((l) => /instagram\.com\//.test(l || "")) || "";
    const duSite = await Promise.all([...films].sort((a, b) => Number(b.data.annee) - Number(a.data.annee)).map(async (f) => {
      const d = f.data, src = d.vertical ? d.photos?.[0]?.image : d.vignette || d.photos?.[0]?.image, lien = d.video || insta(d);
      if (!lien) return null;
      const file = src ? path.join(".", src.replace(/^\//, "")) : "";
      const image = file && fs.existsSync(file) ? (await Image(file, { widths: [960], formats: ["webp"], outputDir: "./_site/img/", urlPath: "/img/", sharpWebpOptions: { quality: 78 } })).webp[0].url.slice(1) : "";
      return { cle: f.fileSlug, titre: d.titre, client: d.client || "", annee: String(d.annee), lien, instagram: insta(d), vues: d.vues || "", vertical: Boolean(d.vertical), image, fiche: f.url.slice(1) };
    }));
    const autres = enligne.groupes.flatMap((g) => g.films).map((f) => ({ cle: f.lien, titre: f.titre, client: f.client || "", annee: "", lien: f.lien, instagram: "", vues: "", vertical: false, image: "", fiche: "" }));
    return `<script type="application/json" id="catalogue-films">${JSON.stringify([...duSite.filter(Boolean), ...autres]).replace(/</g, "\\u003c")}</script>`;
  });
  cfg.addAsyncShortcode("ogimage", async (src, base) => {
    const file = path.join(".", String(src || "").replace(/^\//, ""));
    if (!src || !fs.existsSync(file)) return "";
    const m = await Image(file, { widths: [1200], formats: ["jpeg"], outputDir: "./_site/img/", urlPath: "/img/" });
    return base.replace(/\/$/, "") + m.jpeg[0].url;
  });

  return {
    dir: { input: ".", includes: "_includes", data: "_data", output: "_site" },
    pathPrefix: process.env.PATH_PREFIX || "/",
    markdownTemplateEngine: false, htmlTemplateEngine: "njk", templateFormats: ["njk", "md"],
  };
}
