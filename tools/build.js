/* Makes the French, Arabic, Japanese and Korean pages, and sitemap.xml.
   Edit the English pages in the main folder and the texts in tools/text.json,
   then run from the main folder:   node tools/build.js
   Do not edit the files in fr/, ar/, ja/ and ko/ by hand: they are replaced. */
const fs = require("fs");
const SITE = "https://imaneferradj.github.io/";
const T = JSON.parse(fs.readFileSync("tools/text.json", "utf8"));
const PAGES = ["index", "medicine", "aesthetics", "mental-health", "publications"];
const LANGS = Object.keys(T);
const FONTS = {
  ar: "&amp;family=Noto+Naskh+Arabic:wght@500;600&amp;family=IBM+Plex+Sans+Arabic:wght@400;500",
  ja: "&amp;family=Shippori+Mincho:wght@500;600",
  ko: "&amp;family=Gowun+Batang&amp;family=IBM+Plex+Sans+KR:wght@400;500;600"
};
const attr = t => t.replace(/&(?!\w+;)/g, "&amp;").replace(/"/g, "&quot;");
const flat = t => t.replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const file = p => p === "index" ? "" : p + ".html";
const url = (l, p) => SITE + (l === "en" ? "" : l + "/") + file(p);

function person(l) {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": SITE + "#website", name: "Imane Ferradj", url: SITE, inLanguage: LANGS },
      { "@type": "ProfilePage", "@id": url(l, "index") + "#page", url: url(l, "index"), name: T[l].t114,
        description: T[l]["desc-index"], inLanguage: l, isPartOf: { "@id": SITE + "#website" },
        mainEntity: { "@id": SITE + "#imane" } },
      { "@type": "Person", "@id": SITE + "#imane", name: "Imane Ferradj", givenName: "Imane", familyName: "Ferradj",
        honorificSuffix: "PhD", url: SITE, jobTitle: "Researcher in soft and continuum robotics",
        description: T[l]["desc-index"], email: "mailto:imane_ferradj@naver.com",
        alumniOf: [{ "@type": "CollegeOrUniversity", name: "Arts et Métiers Institute of Technology" },
                   { "@type": "CollegeOrUniversity", name: "Sorbonne University" }],
        knowsAbout: ["Soft robotics", "Continuum robotics", "Continuum robots", "Smart materials", "Electroactive polymers",
          "Multiphysics modeling", "Nonlinear control", "Hysteresis compensation", "Model predictive control",
          "Design optimization", "Bio-inspired robotics", "Medical robotics", "Telecystoscopy",
          "Aesthetic soft robotics", "Robotics for mental healthcare"],
        memberOf: { "@type": "ResearchProject", name: "SENSAIR", parentOrganization: { "@type": "ResearchOrganization",
          name: "Laboratoire Génie de Production (LGP), UTTOP, Tarbes" } },
        knowsLanguage: ["ar", "fr", "en", "ja"],
        sameAs: ["https://orcid.org/0009-0004-0858-6509", "https://www.researchgate.net/profile/Imane-Ferradj",
          "https://scholar.google.com/citations?user=D3_EBEYAAAAJ", "https://github.com/ImaneFerradj"] }
    ]
  });
}

for (const p of PAGES) {
  let en = fs.readFileSync(p + ".html", "utf8");
  if (p === "index") {
    en = en.replace(/(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/, (m, a, b) => a + person("en") + b);
    fs.writeFileSync("index.html", en);
  }
  for (const l of LANGS) {
    const say = k => { if (T[l][k] == null) throw new Error(l + ": no text for " + k + " (" + p + ".html)"); return T[l][k]; };
    let h = en.replace(/<(\w+)([^>]*?) data-i18n="([\w-]+)"([^>]*)>([\s\S]*?)<\/\1>/g, (m, tag, a, k, b, old) => {
      if (l === "en" && flat(old) !== flat(T.en[k])) console.warn("differs from tools/text.json: " + p + ".html, " + k);
      return `<${tag}${a}${b}>${tag === "title" ? attr(say(k)) : say(k)}</${tag}>`;
    });
    h = h.replace(/<[^>]* data-i18n-(alt|content)="([\w-]+)"[^>]*>/g, (m, kind, k) =>
      m.replace(/ data-i18n-\w+="[^"]*"/, "")
       .replace(kind === "alt" ? / aria-label="[^"]*"/ : / content="[^"]*"/, () => (kind === "alt" ? " aria-label" : " content") + `="${attr(say(k))}"`));
    if (h.includes("data-i18n")) throw new Error("text left untranslated in " + p + ".html: " + h.match(/.{40}data-i18n.{40}/)[0]);
    if (l === "en") continue;                      // English was only checked
    h = h.replace('<html lang="en">', `<html${l === "ar" ? ' dir="rtl"' : ""} lang="${l}">`)
      .replace(/<link href="[^"]*" rel="canonical"\/>/, `<link href="${url(l, p)}" rel="canonical"/>`)
      .replace(/<meta content="[^"]*" property="og:url"\/>/, `<meta content="${url(l, p)}" property="og:url"/>`)
      .replace(/(fonts\.googleapis\.com\/css2\?[^"]*?)(&amp;display=swap)/, (m, a, b) => a + (FONTS[l] || "") + b)
      .replace(/(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/, (m, a, b) => a + person(l) + b)
      .replace(/(href|src)="(assets\/|apple-touch-icon)/g, '$1="../$2')
      .replace(' selected=""', "").replace(`<option value="${l}"`, `<option selected="" value="${l}"`)
      .replace(/<nav [^>]*class="footer-langs"[\s\S]*?<\/nav>/, m => m.replace(' aria-current="true"', "")
        .replace(/href="/g, 'href="../').replace(` lang="${l}">`, ` lang="${l}" aria-current="true">`));
    fs.mkdirSync(l, { recursive: true });
    fs.writeFileSync(`${l}/${p}.html`, h);
  }
}

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${LANGS.flatMap(l => PAGES.map(p => `  <url>\n    <loc>${url(l, p)}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`)).join("\n")}
</urlset>
`);
console.log("done: " + PAGES.length + " pages in " + LANGS.length + " languages");
