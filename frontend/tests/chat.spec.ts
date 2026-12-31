import { expect, test } from "@playwright/test";
import { openFreshBoard } from "./helpers";

test.beforeEach(async ({ page }) => {
  await openFreshBoard(page);
  await page.getByRole("button", { name: "Ask AI" }).click();
});

test("AI changes appear without a refresh", async ({ page }) => {
  await page.route("**/api/chat", async (route) => {
    const board = await (await page.request.get("/api/board")).json();
    board.columns[0].cardIds = ["card-2"];
    board.columns[4].cardIds.unshift("card-1");
    await route.fulfill({ json: { reply: "Moved it to Done.", board } });
  });
  await page.getByLabel("Message").fill("Finish the roadmap card");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Moved it to Done.")).toBeVisible();
  await expect(
    page.getByTestId("column-col-done").getByTestId("card-card-1")
  ).toBeVisible();
});

test("shows an error when the AI fails", async ({ page }) => {
  await page.route("**/api/chat", (route) =>
    route.fulfill({ status: 502, json: { detail: "The AI is unavailable." } })
  );
  await page.getByLabel("Message").fill("Hello");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("The AI is unavailable.")).toBeVisible();
  await expect(page.getByTestId("card-card-1")).toBeVisible();
});
