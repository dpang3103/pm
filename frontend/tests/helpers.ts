import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

const seed = JSON.parse(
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
