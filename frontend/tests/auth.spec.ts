import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("requires sign-in, survives refresh, and signs out", async ({ page }) => {
  const board = page.locator('[data-testid^="column-"]');

  await page.goto("/");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(board).toHaveCount(0);

  await signIn(page);
  await expect(board).toHaveCount(5);

  await page.reload();
  await expect(board).toHaveCount(5);

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(board).toHaveCount(0);
});

test("rejects bad credentials", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Username").fill("user");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Incorrect username or password")).toBeVisible();
});
