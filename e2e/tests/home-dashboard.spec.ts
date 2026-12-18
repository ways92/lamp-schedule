import { test, expect } from "../fixtures";
import { getLampStatus } from "../../src/lib/jadwal/lampStatus";

// Halaman depan (/dashboard). ID test case: TC-HD-xxx

// Jadwal contoh: nyala 1–20 Jan 2001, istirahat 21–30 Jan 2001 (disimpan 00:00 WIB = 17:00 UTC hari sebelumnya)
const wib = (date: string) => new Date(`${date}T00:00:00+07:00`);
const schedule = { startLive: wib("2001-01-01"), endLive: wib("2001-01-20"), startOff: wib("2001-01-21"), endOff: wib("2001-01-30") };
const at = (date: string, time = "09:00") => new Date(`${date}T${time}:00+07:00`);

test.describe("Halaman depan · status lampu (logika)", () => {
  test("TC-HD-001: [Edge] hari pertama & terakhir fase nyala", () => {
    expect(getLampStatus([schedule], at("2001-01-01"))).toMatchObject({ phase: "on", day: 1, totalDays: 20 });
    expect(getLampStatus([schedule], at("2001-01-20", "23:59"))).toMatchObject({ phase: "on", day: 20, totalDays: 20 });
  });

  test("TC-HD-002: [Positif] fase istirahat", () => {
    expect(getLampStatus([schedule], at("2001-01-21", "00:30"))).toMatchObject({ phase: "rest", day: 1, totalDays: 10 });
    expect(getLampStatus([schedule], at("2001-01-30"))).toMatchObject({ phase: "rest", day: 10, totalDays: 10 });
  });

  test("TC-HD-003: [Edge] sebelum jadwal → terjadwal, sesudah jadwal → kosong", () => {
    expect(getLampStatus([schedule], at("2000-12-31")).phase).toBe("upcoming");
    expect(getLampStatus([schedule], at("2001-01-31")).phase).toBe("none");
    expect(getLampStatus([], at("2001-01-10")).phase).toBe("none");
  });
});

test.describe("Halaman depan · tampilan", () => {
  test("TC-HD-004: [Positif] sapaan, ringkasan, dan kartu menu tampil", async ({ homePage }) => {
    await homePage.goto();
    await expect(homePage.greeting).toContainText(/^Selamat (pagi|siang|sore|malam)/);
    await expect(homePage.lampTile).toBeVisible();
    await expect(homePage.profitTile).toContainText(/Rp/);
    await expect(homePage.lampScheduleCard).toHaveAttribute("href", "/lamp-schedule");
    await expect(homePage.newLampScheduleCard).toHaveAttribute("href", "/jadwal-lampu");
    await expect(homePage.financeCard).toHaveAttribute("href", "/keuangan");
  });

  test("TC-HD-005: [Positif] kartu Keuangan membuka halaman Keuangan Kebun", async ({ page, homePage, dashboardPage }) => {
    await homePage.goto();
    await homePage.financeCard.click();
    await expect(page).toHaveURL(/\/keuangan/);
    await expect(dashboardPage.heading).toBeVisible();
  });

  test("TC-HD-006: [Edge] tampilan ponsel 375px tidak melebar ke samping", async ({ page, homePage }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await homePage.goto();
    await expect(homePage.greeting).toBeVisible();
    expect(await homePage.horizontalOverflow()).toBeLessThanOrEqual(1);
  });

  test("TC-HD-007: [Positif] kartu Jadwal Lampu Naga (Baru) membuka halaman Jadwal Lampu baru", async ({ page, homePage }) => {
    await homePage.goto();
    await homePage.newLampScheduleCard.click();
    await expect(page).toHaveURL(/\/jadwal-lampu$/);
    await expect(page.getByRole("heading", { name: "Jadwal Lampu", level: 1 })).toBeVisible();
  });
});
