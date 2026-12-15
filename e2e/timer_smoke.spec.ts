import { test, expect } from "@playwright/test";

test.describe("Timer Lifecycle & Session Recovery Smoke Test", () => {
  test("starts a lane, survives browser reload with timer persistence, and logs session", async ({
    page,
  }) => {
    // 1. Open the focus page in its idle state
    await page.goto("/focus");
    const stage = page.getByRole("region", { name: "Focus timer" });
    await expect(stage).toBeVisible();
    await expect(stage.getByLabel("Elapsed time")).toHaveText("00:00:00");
    await expect(stage.getByRole("status")).toHaveText("Ready");

    // 2. Start the selected lane
    const startButton = stage.getByRole("button", { name: "Start", exact: true });
    await expect(startButton).toBeEnabled();
    await startButton.click();

    // 3. Verify timer is running
    await expect(stage.getByRole("status")).toHaveText("Running");
    await expect(stage.getByRole("button", { name: "Pause" })).toBeVisible();

    // Wait 2 seconds for timer to tick
    await page.waitForTimeout(2200);

    // 4. Simulate page reload / recovery
    await page.reload();

    // 5. Verify session survived reload and is still running
    await expect(stage.getByRole("status")).toHaveText("Running");

    // 6. Record a session note
    const noteInput = stage.getByLabel("Session note");
    await expect(noteInput).toBeEnabled();
    await noteInput.fill("Smoke test deliverable verified");

    // 7. Log the session
    const logButton = stage.getByRole("button", { name: "Log session" });
    await expect(logButton).toBeEnabled();
    await logButton.click();

    // 8. Verify timer returns to idle
    await expect(stage.getByRole("status")).toHaveText("Ready");
    await expect(stage.getByLabel("Elapsed time")).toHaveText("00:00:00");
  });
});
