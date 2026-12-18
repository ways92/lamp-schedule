import { test, expect } from "../fixtures";
import { abstractSnippet, summarizeAbstract } from "../../src/lib/panduan/journals";

// Halaman Panduan Budidaya (/panduan). ID test case: TC-PB-xxx

// Contoh abstrak untuk test logika rangkuman (TC-PB-004)
const abstract =
  "Dragon fruit is an important crop in Indonesia. This study aimed to evaluate potassium doses on fruit weight (Tang et al. 2024). " +
  "Plants were grown in pots for one season. Potassium at 200 g per plant increased fruit weight by 18% compared with control. " +
  "Soluble solids were also higher. We conclude that potassium improves fruit size.";

test.describe("Panduan Budidaya", () => {
  test("TC-PB-001: [Positif] abstrak OpenAlex disusun ulang sesuai urutan kata dan dipotong", () => {
    expect(abstractSnippet({ fruit: [1], Dragon: [0], yield: [2] })).toBe("Dragon fruit yield");
    expect(abstractSnippet({ a: [0, 2], b: [1, 3] }, 3)).toBe("a b a…");
    expect(abstractSnippet(null)).toBeNull();
    expect(abstractSnippet({})).toBeNull();
  });

  test("TC-PB-003: [Positif] halaman panduan tampil dengan bagian jurnal terbaru", async ({ page }) => {
    await page.goto("/panduan");
    await expect(page.getByRole("heading", { name: "Panduan Budidaya" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Jurnal terbaru" })).toBeVisible();
  });

  test("TC-PB-004: [Positif] rangkuman memilih tujuan, hasil, dan kesimpulan dari abstrak", () => {
    const s = summarizeAbstract(abstract);
    expect(s.aim).toBe("This study aimed to evaluate potassium doses on fruit weight (Tang et al. 2024).");
    expect(s.results).toEqual([
      "Potassium at 200 g per plant increased fruit weight by 18% compared with control.",
      "Soluble solids were also higher.",
    ]);
    expect(s.conclusion).toBe("We conclude that potassium improves fruit size.");
  });

  test("TC-PB-005: [Edge] abstrak kosong atau sangat pendek tetap aman", () => {
    expect(summarizeAbstract(null)).toEqual({ aim: null, results: [], conclusion: null });
    expect(summarizeAbstract("Only one sentence.")).toEqual({ aim: "Only one sentence.", results: [], conclusion: null });
  });

  test("TC-PB-006: [Positif] klik jurnal membuka halaman rangkuman", async ({ page }) => {
    await page.goto("/panduan");
    const firstSummaryLink = page.getByRole("link", { name: "Baca rangkuman →" }).first();
    test.skip(!(await firstSummaryLink.isVisible()), "OpenAlex sedang tidak bisa dihubungi");
    await firstSummaryLink.click();
    await expect(page).toHaveURL(/\/panduan\/jurnal\/W\d+\?bahasa=id$/);
    await expect(page.getByRole("heading", { name: "Rangkuman" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Buka jurnal asli" })).toBeVisible();
  });

  test("TC-PB-007: [Negatif] id jurnal tidak valid menampilkan halaman tidak ditemukan", async ({ page }) => {
    const res = await page.goto("/panduan/jurnal/bukan-id");
    expect(res?.status()).toBe(404);
  });

  test("TC-PB-008: [Edge] singkatan tidak memotong kalimat & kalimat metode ber-persen bukan hasil utama", () => {
    const s = summarizeAbstract(
      "We aimed to identify the pathogen. Tissues were dipped in 75% ethanol. BLASTn revealed 92% identity with accession no. PZ516039 of A. niger. This is the first report of the disease.",
    );
    expect(s.results).toEqual(["BLASTn revealed 92% identity with accession no. PZ516039 of A. niger.", "Tissues were dipped in 75% ethanol."]);
  });

  test("TC-PB-009: [Positif] rangkuman bisa dibaca dalam Bahasa Indonesia dan English", async ({ page }) => {
    await page.goto("/panduan");
    const firstSummaryLink = page.getByRole("link", { name: "Baca rangkuman →" }).first();
    test.skip(!(await firstSummaryLink.isVisible()), "OpenAlex sedang tidak bisa dihubungi");
    await firstSummaryLink.click();

    const languageSwitch = page.getByRole("navigation", { name: "Bahasa rangkuman" });
    await expect(languageSwitch.getByRole("link", { name: "Indonesia" })).toHaveAttribute("aria-current", "true");

    await languageSwitch.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/bahasa=en/);
    await expect(languageSwitch.getByRole("link", { name: "English" })).toHaveAttribute("aria-current", "true");
    await expect(page.getByText("Key sentences taken from the abstract, in English.")).toBeVisible();
  });

  test("TC-PB-010: [Positif] daftar jurnal terbaru bisa diganti ke English dan bahasanya terbawa ke rangkuman", async ({ page }) => {
    await page.goto("/panduan");
    const languageSwitch = page.getByRole("navigation", { name: "Bahasa daftar jurnal" });
    await expect(languageSwitch.getByRole("link", { name: "Indonesia" })).toHaveAttribute("aria-current", "true");

    await languageSwitch.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/bahasa=en/);
    await expect(page.getByText("The latest dragon fruit cultivation research worldwide, updated daily.")).toBeVisible();

    const firstSummaryLink = page.getByRole("link", { name: "Read summary →" }).first();
    test.skip(!(await firstSummaryLink.isVisible()), "OpenAlex sedang tidak bisa dihubungi");
    await firstSummaryLink.click();
    await expect(page.getByRole("navigation", { name: "Bahasa rangkuman" }).getByRole("link", { name: "English" })).toHaveAttribute("aria-current", "true");
  });
});
