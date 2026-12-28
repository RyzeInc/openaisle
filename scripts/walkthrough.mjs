/**
 * Goes through scanning on a pretend iPhone and makes things go wrong: wrong
 * store, the same receipt twice, no match, a limit, no signal, a closed app.
 * Every one of them has to leave a way forward.
 *
 *   node scripts/walkthrough.mjs [address]      default http://localhost:3000
 *
 * The photo reader and the outside databases are played by this script, so it
 * costs nothing. Saves are real, so it refuses to run against the live data.
 * Pictures of every screen go to the folder in SHOTS, when that's set.
 */
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const only = process.env.ONLY?.split(",");
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const LIVE = "combative-coyote-767";

const photo = { name: "receipt.jpg", mimeType: "image/jpeg", buffer: await sharp({ create: { width: 600, height: 900, channels: 3, background: "#eee" } }).jpeg().toBuffer() };
const run = Math.floor(Math.random() * 90_000) + 10_000;
const today = new Date().toLocaleDateString("en-CA");

const line = (lineText, productName, totalPrice, over = {}) => ({
  lineText, brand: null, productName, barcode: null, quantity: 1, unit: null, unitPrice: totalPrice, totalPrice, regularPrice: null,
  discountLabel: null, sizeText: null, confidence: 0.9, isPromotion: false, searchQuery: productName, ...over,
});
const receipt = (over = {}) => ({
  storeName: "Publix", storeAddress: "1700 W Tharpe St", zipCode: "32303", receiptDate: today, receiptTime: "10:15", total: run / 100, transactionId: String(run), warnings: [],
  items: [line("WALKTHRU OATS", "Walkthrough Oats", 3.5), line("WALKTHRU TEA", "Walkthrough Tea", 4.25)], ...over,
});
const listed = [
  { code: "0099999000013", product_name: "Walkthrough Oats", brands: ["Test"], quantity: "18 oz" },
  { code: "0099999000020", product_name: "Walkthrough Tea", brands: ["Test"], quantity: "20 ct" },
];

const flags = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"];
const browser = await chromium
  .launch({ args: flags })
  .catch(() => chromium.launch({ args: flags, channel: "chrome" }))
  .catch(() => {
    console.error("There's no browser to use. Install one once with: npx playwright-core install chromium-headless-shell");
    process.exit(2);
  });

/** A fresh phone. `say` changes what the outside world answers. */
async function phone({ at, ...say } = {}) {
  const context = await browser.newContext({ viewport: { width: 428, height: 926 }, isMobile: true, hasTouch: true, permissions: at ? ["camera", "geolocation"] : ["camera"], geolocation: at, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const broken = [];
  page.on("pageerror", (err) => broken.push(err.message));
  let live = false;
  await page.routeWebSocket(/convex/, (ws) => {
    if (ws.url().includes(LIVE)) {
      live = true;
      return void ws.close();
    }
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      if (!world.noSignal) server.send(message);
    });
    server.onMessage((message) => {
      if (!world.noSignal) ws.send(message);
    });
  });
  const world = { receipt: receipt(), listed, noSignal: false, reader: 200, search: 200, tag: 502, ...say };
  const answer = (route, make) => (world.noSignal ? route.abort("internetdisconnected") : route.fulfill(make()));
  const refusal = { status: 429, json: { error: "That's the limit for reading photos right now. Try again in 5 minutes, or type it in.", code: "limit", retryAfter: 300 } };
  await page.route("**/api/receipt/parse-image", (r) =>
    answer(r, () => (world.reader === 200 ? { json: { success: true, model: "test", timeMs: 1, tokens: { prompt: 1, completion: 1 }, parsed: world.receipt } } : world.reader === 429 ? refusal : { status: world.reader, json: { error: "busy", code: "busy" } })),
  );
  await page.route("**/api/receipt/check-matches", (r) => answer(r, () => ({ json: { checks: r.request().postDataJSON().lines.map(({ n }) => ({ n, verdict: "right", reason: "" })) } })));
  await page.route("**/api/ml/ocr-image", (r) => (r.request().method() === "GET" ? answer(r, () => ({ json: { available: true } })) : answer(r, () => (world.tag === 429 ? refusal : { status: 502, json: { error: "The photo reader didn't answer.", code: "busy" } }))));
  await page.route("**/api/training/**", (r) => answer(r, () => ({ json: { success: true } })));
  await page.route("**/api/products/listings**", (r) => answer(r, () => ({ json: { products: [] } })));
  await page.route(/open(food|beauty|petfood|products)facts\.org/, (r) => {
    const words = (new URL(r.request().url()).searchParams.get("q") ?? "").toLowerCase();
    const hits = world.listed.filter((p) => words && words.split(/\s+/).every((w) => p.product_name.toLowerCase().includes(w)));
    return answer(r, () => (world.search === 200 ? { json: { hits, products: [] } } : { status: world.search, json: {} }));
  });
  await page.route("**/api/products?**", (r) => (world.noSignal ? r.abort() : world.ours === undefined ? r.continue() : r.fulfill(world.ours)));

  const look = async (name) => shots && (await page.screenshot({ path: `${shots}/${name}.png` }));
  return {
    page, world, look, context, broken,
    isLive: () => live,
    async open() {
      await page.goto(`${base}/scan`, { waitUntil: "domcontentloaded", timeout: 60_000 });
      // Buttons are drawn before they work. The camera only runs once they do.
      await page.waitForFunction(() => document.querySelector("video")?.srcObject, null, { timeout: 60_000 });
    },
    async pickStore(name) {
      await page.getByLabel("Switch to list view").click();
      await page.getByPlaceholder("Search stores...").fill(name);
      await page.locator("button", { hasText: name }).last().click();
    },
    async openStore(name) {
      await this.open();
      await page.getByRole("button", { name: "Choose your store" }).click();
      await this.pickStore(name);
    },
    async scanReceipt() {
      const receiptMode = page.getByRole("button", { name: /^Receipt/ });
      await receiptMode.click();
      await page.setInputFiles("#receipt-gallery-input", photo);
      await page.getByText("Use Photo").click();
    },
    async typeBarcode(barcode) {
      await page.getByRole("button", { name: "Type barcode" }).click();
      await page.getByPlaceholder("e.g., 012345678905").fill(barcode);
      await page.getByRole("button", { name: "Look Up" }).click();
    },
    async confirmAll() {
      await page.getByLabel(/^Confirm /).first().waitFor();
      for (let n = await page.getByLabel(/^Confirm /).count(); n > 0; n--) await page.getByLabel(/^Confirm /).first().click();
    },
  };
}

const must = async (locator, what) => locator.waitFor({ timeout: 15_000 }).catch(() => { throw new Error(`expected ${what}`); });

const walks = {
  async "draws the map, with OpenStreetMap's credit"(phone) {
    const p = await phone();
    const answers = [];
    p.page.on("response", (r) => {
      if (/tiles\.versatiles\.org|\/map\/icons/.test(r.url())) answers.push([r.status(), r.url()]);
    });
    await p.open();
    await p.page.getByRole("button", { name: "Choose your store" }).click();
    const credit = p.page.locator(".leaflet-control-attribution");
    await must(credit.getByText("OpenStreetMap"), "the map's credit");
    await p.page.waitForTimeout(4_000);
    for (const [what, part] of [["map", "/tiles/"], ["lettering", "/glyphs/"], ["icons", "/map/icons"]]) {
      if (!answers.some(([status, url]) => status === 200 && url.includes(part))) throw new Error(`the ${what} didn't load`);
    }
    await p.look("map");
  },
  async "saves a receipt, then notices the same one again"(phone) {
    const p = await phone();
    await p.open();
    await p.scanReceipt();
    await must(p.page.getByText("0 / 2 items"), "the list of items");
    await p.look("list");
    await p.confirmAll();
    await p.page.getByRole("button", { name: "Save 2 prices" }).click();
    await must(p.page.getByText("Saved 2 items"), "a saved message");
    await p.scanReceipt();
    await must(p.page.getByText("You already saved this receipt"), "a note that it's saved already");
    await p.look("same-receipt");
    await p.page.getByRole("button", { name: "Go through it again" }).click();
    await p.confirmAll();
    await p.page.getByRole("button", { name: "Save 2 prices" }).click();
    await must(p.page.getByText("Saved 2 items").last(), "the second save");
  },
  async "asks which store a receipt is from when it can't tell"(phone) {
    const p = await phone({ receipt: receipt({ storeName: "CVS Pharmacy", storeAddress: "9999 Walkthrough Rd", total: (run + 1) / 100, transactionId: String(run + 1) }) });
    await p.open();
    await p.scanReceipt();
    await must(p.page.getByText("Which store is this from?"), "the question");
    await must(p.page.getByRole("button", { name: "Add CVS Pharmacy" }), "an offer to add it");
    await p.look("which-store");
    await p.confirmAll();
    const save = p.page.getByRole("button", { name: "Choose the store first" });
    await must(save, "saving to wait for the store");
    await save.click();
    await p.page.getByLabel("Choose a store").selectOption({ label: "Publix, Mahan Drive" });
    await must(p.page.getByText("Publix, Mahan Drive").first(), "the chosen store");
    await must(p.page.getByRole("button", { name: "Save 2 prices" }), "saving to work again");
  },
  async "lets the store of a receipt be corrected"(phone) {
    const p = await phone({ receipt: receipt({ total: (run + 6) / 100, transactionId: String(run + 6) }) });
    await p.open();
    await p.scanReceipt();
    await must(p.page.locator("span", { hasText: /^Publix, West Tharpe Street$/ }), "the store, read off the receipt");
    await p.look("store-from-receipt");
    await p.page.getByLabel("Change store").selectOption({ label: "Publix, Ocala Road" });
    await must(p.page.locator("span", { hasText: /^Publix, Ocala Road$/ }), "the corrected store");
  },
  async "picks a receipt up where it was when the app closes"(phone) {
    const p = await phone({ receipt: receipt({ total: (run + 2) / 100, transactionId: String(run + 2) }) });
    await p.open();
    await p.scanReceipt();
    await p.page.getByLabel(/^Confirm /).first().click();
    await must(p.page.getByText("1 / 2 items"), "one item checked");
    await p.page.waitForTimeout(700);
    await p.page.reload({ waitUntil: "domcontentloaded" });
    await must(p.page.getByText("1 / 2 items"), "the same place in the list");
    // Put aside, it waits under Receipt and the camera opens instead.
    await p.page.getByRole("button", { name: "Leave this receipt" }).click();
    await p.page.getByRole("button", { name: "Finish it later" }).click();
    const card = p.page.getByRole("button", { name: /^Finish your Publix receipt/ });
    await must(card, "an offer to finish it");
    await p.look("finish-later");
    await p.page.reload({ waitUntil: "domcontentloaded" });
    await must(p.page.getByRole("button", { name: "Type barcode" }), "the shelf camera");
    await p.page.waitForFunction(() => document.querySelector("video")?.srcObject);
    await p.page.getByRole("button", { name: /^Receipt/ }).click();
    await card.click();
    await must(p.page.getByText("1 / 2 items"), "the same place again");
  },
  async "leaves a receipt for later even if the app closes at once"(phone) {
    const p = await phone({ receipt: receipt({ total: (run + 3) / 100, transactionId: String(run + 3) }) });
    await p.open();
    await p.scanReceipt();
    await p.page.getByLabel(/^Confirm /).first().click();
    await must(p.page.getByText("1 / 2 items"), "one item checked");
    await p.page.waitForTimeout(700);
    await p.page.getByRole("button", { name: "Leave this receipt" }).click();
    const later = p.page.getByRole("button", { name: "Finish it later" });
    await must(later, "the choice to finish it later");
    // Closed in the same moment, before the receipt can be saved again.
    await Promise.all([
      p.page.waitForEvent("load"),
      later.evaluate((button) => {
        button.click();
        location.reload();
      }),
    ]);
    await p.page.waitForFunction(() => document.querySelector("video")?.srcObject);
    await p.page.waitForTimeout(1000);
    if (await p.page.getByText("1 / 2 items").count()) throw new Error("The receipt opened by itself");
    await p.page.getByRole("button", { name: /^Receipt/ }).click();
    await p.page.getByRole("button", { name: /^Finish your Publix receipt/ }).click();
    await must(p.page.getByText("1 / 2 items"), "the same place again");
  },
  async "switches between shelf and receipt at once"(phone) {
    const p = await phone();
    await p.open();
    // In Low Power Mode, iPhones put play and pause buttons over a video with this.
    if (await p.page.locator("video[autoplay]").count()) throw new Error("the camera picture would get play and pause buttons");
    const slowest = await p.page.evaluate(async () => {
      const button = (name) => [...document.querySelectorAll('[aria-label="What to scan"] button')].find((b) => b.textContent.startsWith(name));
      let worst = 0;
      for (const name of ["Receipt", "Shelf", "Receipt", "Shelf", "Receipt"]) {
        let last = performance.now();
        button(name).click();
        for (const end = last + 700; last < end; ) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          // Reading barcodes takes a moment. Nothing should in receipt mode.
          if (name === "Receipt") worst = Math.max(worst, performance.now() - last);
          last = performance.now();
        }
      }
      return Math.round(worst);
    });
    if (slowest > 150) throw new Error(`the screen froze for ${slowest} ms`);
    await p.look("receipt-camera");
  },
  async "knows the store from where the phone is"(phone) {
    const p = await phone({ at: { latitude: 30.4628, longitude: -84.2845, accuracy: 20 } });
    await p.open();
    await must(p.page.getByRole("button", { name: "Publix. Change store" }), "the store they're in");
    await must(p.page.getByText("West Tharpe Street"), "which Publix it is");
    await p.look("shelf");
  },
  // The first run on a database adds the store, and really looks up where it is.
  async "recognizes a store that was added from a receipt"(phone) {
    const from = { storeName: "TRADER JOE'S", storeAddress: "3888 TOWNSFAIR WAY", city: "COLUMBUS", state: "OH", zipCode: "43219" };
    const p = await phone({ receipt: receipt({ ...from, total: (run + 7) / 100, transactionId: String(run + 7) }) });
    await p.open();
    await p.scanReceipt();
    await must(p.page.getByText("0 / 2 items"), "the list of items");
    const add = p.page.getByRole("button", { name: "Add TRADER JOE'S" });
    const added = p.page.locator("span:not(:has(*))", { hasText: "TOWNSFAIR WAY" });
    await must(add.or(added).first(), "the store, or an offer to add it");
    if (await add.count()) await add.click();
    await must(added, "the store it's from");
    await p.look("added-store");
    const other = await phone({ at: { latitude: 40.0493, longitude: -82.918, accuracy: 20 } });
    await other.open();
    await must(other.page.getByRole("button", { name: "Trader Joe's. Change store" }), "the added store, from where the phone is");
    await other.look("in-added-store");
    await p.page.context().close();
  },
  async "asks about the last store when the phone can't tell"(phone) {
    const p = await phone();
    await p.openStore("Winn-Dixie");
    await p.page.reload({ waitUntil: "domcontentloaded" });
    await must(p.page.getByRole("button", { name: "Choose your store" }), "only a small button at first");
    await p.page.waitForTimeout(1_500);
    if (await p.page.getByText("At Winn-Dixie?").count()) throw new Error("it asked before anything was scanned");
    await p.look("opened");
    await p.typeBarcode("0099999000013");
    await must(p.page.getByText("At Winn-Dixie?"), "the question, once something is scanned");
    await p.look("ask-store");
    await p.page.getByRole("button", { name: "Yes" }).click();
    await must(p.page.getByRole("button", { name: "Winn-Dixie. Change store" }), "the store settled");
  },
  async "saves a price as soon as the store is picked"(phone) {
    const p = await phone();
    await p.open();
    await p.typeBarcode("0099999000013");
    await p.page.getByRole("button", { name: "Type the price" }).click({ timeout: 30_000 });
    await p.page.getByLabel("Price", { exact: true }).fill("3.59");
    await p.page.getByRole("button", { name: "Save price" }).click();
    await must(p.page.getByText("Which store has this price?"), "the question");
    await p.look("store-for-price");
    await p.pickStore("Winn-Dixie");
    await must(p.page.getByText("Price saved!"), "the price saved without tapping again");
  },
  async "keeps a scan while the store is changed"(phone) {
    const p = await phone();
    await p.openStore("Winn-Dixie");
    await p.typeBarcode("0099999000013");
    await must(p.page.getByRole("button", { name: "Type the price" }), "the scanned product");
    await p.look("card");
    await p.page.getByRole("button", { name: "Winn-Dixie. Change store" }).click();
    await p.pickStore("Trader Joe's");
    await must(p.page.getByRole("button", { name: "Trader Joe's. Change store" }), "the new store");
    await must(p.page.getByRole("button", { name: "Type the price" }), "the product still there");
  },
  async "saves something no database has, by name"(phone) {
    const p = await phone({ listed: [], receipt: receipt({ total: (run + 3) / 100, transactionId: String(run + 3), items: [line("ZQX WDGT", `Zqx Widget ${run}`, 2)] }) });
    await p.open();
    await p.scanReceipt();
    await p.page.getByText("No barcode found").click();
    await must(p.page.getByRole("button", { name: "Name is right" }), "a way to save it by name");
    await p.look("no-match");
    await p.page.getByRole("button", { name: "Name is right" }).click();
    await must(p.page.getByRole("button", { name: "Save 1 price" }), "saving to be possible");
  },
  async "says so when the search is down, and can try again"(phone) {
    const p = await phone({ search: 503, listed: [], ours: { status: 502, json: { products: [] } }, receipt: receipt({ total: (run + 4) / 100, transactionId: String(run + 4), items: [line("ZQX JAM", `Zqx Jam ${run}`, 3), line("ZQX RICE", `Zqx Rice ${run}`, 2)] }) });
    await p.open();
    await p.scanReceipt();
    await p.page.getByText("Couldn't search. Tap to try again").first().click({ timeout: 40_000 });
    await must(p.page.getByText("Not every product database answered"), "an honest message");
    await p.look("search-down");
    const jam = { code: "0099999000037", product_name: `Zqx Jam ${run}`, brands: ["Test"], quantity: "12 oz" };
    Object.assign(p.world, { search: 200, listed: [jam], ours: undefined });
    await p.page.getByLabel("Product name or barcode number").fill(jam.product_name);
    await p.page.getByLabel("Product name or barcode number").press("Enter");
    await p.page.locator("button", { hasText: "Test · 12 oz" }).first().click();
    await must(p.page.getByText("1 / 2 items"), "the found product to be linked");
  },
  async "explains a reading limit, and keeps the photo"(phone) {
    const p = await phone({ reader: 429 });
    await p.open();
    await p.scanReceipt();
    await must(p.page.getByText("That's the limit for reading photos"), "the limit explained");
    await p.look("limit");
    p.world.reader = 200;
    await p.page.getByRole("button", { name: "Try again" }).click();
    await must(p.page.getByText("0 / 2 items"), "the receipt read after all");
  },
  async "keeps a receipt when the signal drops before saving"(phone) {
    const p = await phone({ receipt: receipt({ total: (run + 5) / 100, transactionId: String(run + 5) }) });
    await p.open();
    await p.scanReceipt();
    await p.confirmAll();
    const save = p.page.getByRole("button", { name: "Save 2 prices" });
    await must(save, "the save button");
    p.world.noSignal = true;
    await save.click();
    await p.page.getByText("No signal to save it").waitFor({ timeout: 32_000 });
    await must(save, "the save button still there");
    await p.look("no-signal-save");
  },
  async "offers a way on when there's no signal to read a receipt"(phone) {
    const p = await phone();
    await p.open();
    p.world.noSignal = true;
    await p.scanReceipt();
    await must(p.page.getByText("We couldn't read it"), "an explanation");
    await p.look("no-signal-receipt");
    await p.page.getByRole("button", { name: "Finish it later" }).click();
    await must(p.page.getByRole("button", { name: /^Read your receipt/ }), "the photo kept for later");
  },
  async "lets a price be typed when the tag can't be read"(phone) {
    const p = await phone({ tag: 429 });
    await p.openStore("Publix");
    await p.typeBarcode("0099999000013");
    await p.page.getByRole("button", { name: "Read the price" }).click({ timeout: 30_000 });
    await must(p.page.getByText("That's the limit for reading photos"), "the limit explained");
    await p.look("tag-limit");
    await p.page.getByRole("button", { name: "Type the price" }).click();
    await p.page.getByLabel("Price", { exact: true }).fill("3.79");
    await p.look("type-price");
    await p.page.getByRole("button", { name: "Save price" }).click();
    await must(p.page.getByText("Price saved!"), "the typed price to be saved");
  },
  async "sends a price later when it was saved without signal"(phone) {
    const p = await phone();
    await p.openStore("Publix");
    await p.typeBarcode("0099999000020");
    await p.page.getByRole("button", { name: "Type the price" }).click({ timeout: 30_000 });
    await p.page.getByLabel("Price", { exact: true }).fill("4.29");
    await p.page.getByRole("button", { name: "Save", exact: true }).click();
    // Changed again, and saved with the big button only.
    await p.page.getByRole("button", { name: "Edit details" }).click();
    await p.page.getByRole("button", { name: "Edit price" }).last().click();
    await p.page.getByLabel("Price", { exact: true }).fill("oops");
    await p.page.getByRole("button", { name: "Save price" }).click();
    await must(p.page.getByText("Type a price, like 3.79."), "a word about what's wrong");
    await p.page.getByLabel("Price", { exact: true }).fill("4.39");
    await p.look("edit-price");
    p.world.noSignal = true;
    await p.page.getByRole("button", { name: "Save price" }).click();
    await must(p.page.getByText("No signal yet"), "a note that it's kept");
    const kept = await p.page.evaluate(() => localStorage.getItem("oa_prices_waiting"));
    if (!/"priceCents":439\b/.test(kept ?? "")) throw new Error("Saved a price other than the one typed");
    p.world.noSignal = false;
    await p.page.reload({ waitUntil: "domcontentloaded" });
    await must(p.page.getByText("Your waiting price is saved"), "the price to arrive after all");
  },
  async "keeps a pasted list free of any store"(phone) {
    const p = await phone();
    await p.openStore("Publix"); // Scanning somewhere must not decide where the basket is priced.
    await p.page.goto(`${base}/scan#basket`, { waitUntil: "domcontentloaded" });
    await p.page.reload({ waitUntil: "domcontentloaded" });
    const box = p.page.getByLabel("Add to your list");
    await box.fill("1. Eggs\n2. Whole milk\n3. 2 bread\n4. Zqx fruit");
    await p.page.getByRole("button", { name: "Add", exact: true }).click();
    await must(p.page.locator("article").nth(3), "four items on the list");
    await must(p.page.getByRole("group", { name: "How many: Bread" }).getByText("2", { exact: true }), "two of the bread");
    const chosen = p.page.getByRole("group", { name: "Show prices at" }).locator("[aria-pressed=true]");
    if ((await chosen.count()) && (await chosen.innerText()) !== "All stores") throw new Error("A store was chosen for the basket");
    await p.look("basket-list");
    // One item nobody has priced, so no store may be called the cheapest.
    await p.page.getByRole("button", { name: "Compare stores" }).click();
    if (await p.page.getByText("is cheapest for the whole list").count()) throw new Error("Named a cheapest store with a price missing");
    await p.look("basket-stores");
    await p.page.getByRole("button", { name: "My list" }).click();
    await p.page.locator("article").last().locator("button").first().click();
    await must(p.page.getByRole("dialog").getByText("Nobody has added a price for this yet"), "the item's sheet");
    await p.page.getByRole("button", { name: "Remove from basket" }).click();
    await p.page.locator("article").nth(3).waitFor({ state: "detached" });
  },
  async "doesn't call a product new when the lookup failed"(phone) {
    const p = await phone();
    await p.openStore("Publix");
    await must(p.page.getByRole("button", { name: "Type barcode" }), "the scanner");
    p.world.noSignal = true;
    await p.typeBarcode("0099999000099");
    await must(p.page.getByText("We couldn't look it up"), "an honest message");
    await must(p.page.getByRole("button", { name: "Name it myself" }), "a way to go on");
    await p.look("lookup-failed");
  },
};

const names = Object.keys(walks).filter((name) => !only || only.some((part) => name.includes(part)));
let failed = 0;
async function worker() {
  for (let name = names.shift(); name; name = names.shift()) {
    const from = Date.now();
    let p;
    try {
      await walks[name](async (say) => (p = await phone(say)));
      if (p.isLive()) throw new Error("this site uses the LIVE data");
      if (p.broken.length) throw new Error(`the page broke: ${p.broken[0]}`);
      console.log(`✓ ${name} (${Math.round((Date.now() - from) / 1000)} s)`);
    } catch (err) {
      failed++;
      console.log(`✗ ${name}: ${err.message.split("\n").slice(0, 3).join(" ")}`);
      if (shots) await p?.page.screenshot({ path: `${shots}/failed-${failed}.png` }).catch(() => {});
    } finally {
      await p?.context.close();
    }
  }
}
await Promise.all([worker(), worker(), worker()]);
await browser.close();
console.log(failed ? `${failed} went wrong` : "Every walkthrough found a way forward");
process.exit(failed ? 1 : 0);
