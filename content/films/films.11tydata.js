const net = (s) => String(s || "").replace(/\s+/g, " ").trim();
export default {
  layout: "layouts/film.njk",
  permalink: (d) => (d.visible === false ? false : `/films/${d.page.fileSlug}/`),
  eleventyComputed: {
    titrePage: (d) => `${d.titre}${d.client ? ", " + d.client : ""} | Lumento`,
    description: (d) => d.description || net(`${d.titre}. ${d.format}, ${d.annee}${d.client ? ", " + d.client : ""}. Réalisation : ${d.realisation}. Production Lumento.`),
    image: (d) => d.vignette || (d.photos && d.photos[0] && d.photos[0].image) || "",
  },
};
