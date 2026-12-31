import { expect, test } from "@playwright/test";
import { openFreshBoard, saveAndReload } from "./helpers";

test.beforeEach(async ({ page }) => {
  await openFreshBoard(page);
});

test("loads the kanban board", async ({ page }) => {
  await expect(page.getByRole("heading", { name: "Kanban Studio" })).toBeVisible();
  await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
});

test("adds a card to a column", async ({ page }) => {
  const column = page.getByTestId("column-col-backlog");
  await saveAndReload(page, async () => {
    await column.getByRole("button", { name: /add a card/i }).click();
    await column.getByPlaceholder("Card title").fill("Playwright card");
    await column.getByPlaceholder("Details").fill("Added via e2e.");
    await column.getByRole("button", { name: /add card/i }).click();
  });
  await expect(column.getByText("Playwright card")).toBeVisible();
});

test("edits a card", async ({ page }) => {
  const card = page.getByTestId("card-card-1");
  await saveAndReload(page, async () => {
    await card.getByRole("button", { name: /^Edit/ }).click();
    await card.getByPlaceholder("Card title").fill("Edited title");
    await card.getByPlaceholder("Details").fill("Edited details");
    await card.getByRole("button", { name: "Save" }).click();
  });
  await expect(card.getByText("Edited title")).toBeVisible();
  await expect(card.getByText("Edited details")).toBeVisible();
});

test("removes a card", async ({ page }) => {
  const card = page.getByTestId("card-card-1");
  await saveAndReload(page, () =>
    card.getByRole("button", { name: /^Delete/ }).click()
  );
  await expect(page.getByTestId("card-card-2")).toBeVisible();
  await expect(card).toHaveCount(0);
});

test("renames a column", async ({ page }) => {
  const title = page.getByTestId("column-col-review").getByLabel("Column title");
  await saveAndReload(page, async () => {
    await title.fill("Checking");
    await title.press("Enter");
  });
  await expect(title).toHaveValue("Checking");
});

test("moves a card between columns", async ({ page }) => {
  const card = page.getByTestId("card-card-1");
  const targetColumn = page.getByTestId("column-col-review");
  await saveAndReload(page, async () => {
    const cardBox = (await card.boundingBox())!;
    const columnBox = (await targetColumn.boundingBox())!;
    await page.mouse.move(
      cardBox.x + cardBox.width / 2,
      cardBox.y + cardBox.height / 2
    );
    await page.mouse.down();
    await page.mouse.move(
      columnBox.x + columnBox.width / 2,
      columnBox.y + 120,
      { steps: 12 }
    );
    await page.mouse.up();
  });
  await expect(targetColumn.getByTestId("card-card-1")).toBeVisible();
});
