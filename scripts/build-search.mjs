import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DOMParser, parseHTML } from "linkedom";
import { createIndex, close } from "pagefind";

export async function buildSearch(buildDir = "build") {
  const root = path.resolve(buildDir);
  const { document: home } = parseHTML(
    await fs.readFile(path.join(root, "index.html"), "utf8"),
  );
  const base = new URL(
    home.querySelector('link[rel="canonical"]').getAttribute("href"),
  ).pathname;
  const sitemap = new DOMParser().parseFromString(
    await fs.readFile(path.join(root, "sitemap.xml"), "utf8"),
    "text/xml",
  );
  const urls = [...sitemap.querySelectorAll("url > loc")].map(
    (loc) => loc.textContent,
  );
  if (!urls.length) throw new Error("The docs sitemap has no URLs");
  const { index, errors } = await createIndex({
    excludeSelectors: [
      ".theme-doc-breadcrumbs",
      ".theme-doc-toc-mobile",
      ".theme-doc-toc-desktop",
      ".theme-doc-footer",
      ".pagination-nav",
    ],
  });
  if (!index || errors.length) throw new Error(errors.join("\n"));
  const indexed = [];
  try {
    for (const location of urls) {
      const url = new URL(location);
      if (!url.pathname.startsWith(base))
        throw new Error(`URL outside docs base: ${location}`);
      const relative = decodeURIComponent(url.pathname.slice(base.length));
      const filename = path.resolve(
        root,
        relative.endsWith("/") || !relative
          ? relative + "index.html"
          : relative,
      );
      if (!filename.startsWith(root + path.sep))
        throw new Error(`URL outside build directory: ${location}`);
      const { document } = parseHTML(await fs.readFile(filename, "utf8"));
      if (
        document.querySelector('meta[http-equiv="refresh" i]') ||
        /noindex/i.test(
          document.querySelector('meta[name="robots"]')?.getAttribute("content") ||
            "",
        )
      ) {
        throw new Error(`Non-indexable URL in docs sitemap: ${location}`);
      }
      const main = document.querySelector("main");
      if (!main || !main.textContent.trim())
        throw new Error(`No main content: ${location}`);
      main.setAttribute("data-pagefind-body", "");
      main.setAttribute("data-pagefind-filter", "section:Docs");
      const result = await index.addHTMLFile({
        url: "/" + relative,
        content: document.toString(),
      });
      if (result.errors.length || !result.file)
        throw new Error(
          `Could not index ${location}: ${result.errors.join("; ")}`,
        );
      indexed.push(location);
    }
    const output = await index.writeFiles({
      outputPath: path.join(root, "pagefind"),
    });
    if (output.errors.length) throw new Error(output.errors.join("\n"));
    console.log(
      `Pagefind indexed all ${indexed.length} docs sitemap URLs; redirects and Markdown mirrors excluded.`,
    );
    return indexed;
  } finally {
    await close();
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await buildSearch(process.argv[2]);
}
