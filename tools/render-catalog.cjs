// With Vite running, run this script with Playwright to refresh the catalog.
const { chromium } = require("playwright");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const page = await browser.newPage();
    await page.route("**/catalog-render", route => route.fulfill({
      contentType:"text/html", body:'<script type="module" src="/SpaceFoundry/tools/render-catalog.js"></script>'
    }));
    page.on("pageerror",console.error);
    await page.goto("http://127.0.0.1:5173/SpaceFoundry/catalog-render");
    await page.waitForFunction(() => window.catalog);
    const images = await page.evaluate(() => window.catalog);
    fs.mkdirSync("public/catalog",{recursive:true});
    for (const [id, data] of Object.entries(images)) {
      fs.writeFileSync("public/catalog/"+id+".webp",Buffer.from(data.split(",")[1],"base64"));
    }
    console.log("Rendered",Object.keys(images));
  } finally { await browser.close(); }
})();
