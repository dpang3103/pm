import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

export const seed = JSON.parse(
  readFileSync(path.join(__dirname, "../../backend/app/seed.json"), "utf8")
);

export const signIn = async (page: Page) => {
  await page.goto("/");
  await page.getByLabel("Username").fill("user");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
};

export const openFreshBoard = async (page: Page) => {
  await signIn(page);
  await page.request.put("/api/board", { data: seed });
  await page.reload();
  await expect(page.getByTestId("card-card-1")).toBeVisible();
};

/** Run an action that changes the board, wait for its save, then refresh. */
export const saveAndReload = async (page: Page, action: () => Promise<void>) => {
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/board") &&
      response.request().method() === "PUT"
  );
  await action();
  expect((await saved).ok()).toBe(true);
  await page.reload();
};

/** Drag a card to a point on the page. */
export const dragTo = async (page: Page, cardId: string, x: number, y: number) => {
  const box = (await page.getByTestId(`card-${cardId}`).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 12 });
  await page.mouse.up();
};
