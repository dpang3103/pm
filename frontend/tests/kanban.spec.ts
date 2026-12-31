import { expect, test, type Page } from "@playwright/test";
import { dragTo, openFreshBoard, saveAndReload, seed } from "./helpers";

// Tall enough to show whole columns, so drags do not scroll the page
test.use({ viewport: { width: 1280, height: 1100 } });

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

const expectOrder = (page: Page, columnId: string, cardIds: string[]) =>
  expect
    .poll(() =>
      page
        .getByTestId(`column-${columnId}`)
        .locator("article")
        .evaluateAll((cards) => cards.map((card) => card.dataset.testid))
    )
    .toEqual(cardIds.map((id) => `card-${id}`));

// Done holds card-7 then card-8. The offset is from the vertical middle of a card.
for (const { place, target, offset, order } of [
  { place: "above the first card", target: "card-7", offset: -20, order: ["card-1", "card-7", "card-8"] },
  { place: "between two cards", target: "card-7", offset: 20, order: ["card-7", "card-1", "card-8"] },
  { place: "on the lower half of the last card", target: "card-8", offset: 20, order: ["card-7", "card-8", "card-1"] },
  { place: "below the last card", target: "card-8", offset: 120, order: ["card-7", "card-8", "card-1"] },
]) {
  test(`moves a card to another column, ${place}`, async ({ page }) => {
    await saveAndReload(page, async () => {
      const box = (await page.getByTestId(`card-${target}`).boundingBox())!;
      await dragTo(
        page,
        "card-1",
        box.x + box.width / 2,
        box.y + box.height / 2 + offset
      );
    });
    await expectOrder(page, "col-done", order);
    await expectOrder(page, "col-backlog", ["card-2"]);
  });
}

test("moves a card to the top of an empty column", async ({ page }) => {
  const board = structuredClone(seed);
  board.columns[1].cardIds.push(...board.columns[2].cardIds.splice(0));
  await page.request.put("/api/board", { data: board });
  await page.reload();
  await saveAndReload(page, async () => {
    const box = (await page.getByTestId("column-col-progress").boundingBox())!;
    await dragTo(page, "card-1", box.x + box.width / 2, box.y + 130);
  });
  await expectOrder(page, "col-progress", ["card-1"]);
});

test("reorders cards within a column", async ({ page }) => {
  await saveAndReload(page, async () => {
    const box = (await page.getByTestId("card-card-2").boundingBox())!;
    await dragTo(page, "card-1", box.x + box.width / 2, box.y + box.height + 20);
  });
  await expectOrder(page, "col-backlog", ["card-2", "card-1"]);
});

test("cancels a drag dropped outside the board", async ({ page }) => {
  await dragTo(page, "card-1", 900, 60);
  await page.reload();
  await expectOrder(page, "col-backlog", ["card-1", "card-2"]);
  await expectOrder(page, "col-review", ["card-6"]);
});

test("moves a card with the keyboard", async ({ page }) => {
  const status = page.getByRole("status");
  const drag = async (key: string, over: string) => {
    await page.getByTestId("card-card-1").focus();
    await page.keyboard.press("Space");
    await expect(status).toContainText("card-1");
    // dnd-kit starts listening for arrow keys just after pickup
    await page.waitForTimeout(100);
    await page.keyboard.press(key);
    await expect(status).toContainText(`over droppable area ${over}`);
    await page.keyboard.press("Space");
  };
  await saveAndReload(page, () => drag("ArrowDown", "card-2"));
  await expectOrder(page, "col-backlog", ["card-2", "card-1"]);
  await saveAndReload(page, () => drag("ArrowRight", "card-3"));
  await expectOrder(page, "col-discovery", ["card-1", "card-3"]);
});

test("opens a card's edit form with the keyboard", async ({ page }) => {
  const card = page.getByTestId("card-card-1");
  await card.getByRole("button", { name: /^Edit/ }).press("Enter");
  await expect(card.getByLabel("Card title")).toBeVisible();
});
