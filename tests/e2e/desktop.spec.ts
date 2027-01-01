import { expect, test, type Page } from "@playwright/test";
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from "three";
import {
  clickNode,
  readMinimalLabelScene,
  readObserver,
  waitForFrameAfter,
  waitForNewObserverSession,
  waitForStableObserver,
  type LabelObservation,
  type LabelRect,
  type MinimalLabelScene,
} from "./observer";
import { importFixture } from "./test-utils";
import type { ObserverNode, ObserverSnapshot } from "../../src/testing/observer";

const familyFixture = "tests/e2e/fixtures/desktop-family.json";
const warningFixture = "tests/e2e/fixtures/desktop-warning.json";
const invalidFixture = "tests/e2e/fixtures/desktop-invalid.json";
const observerFieldOfViewDegrees = 50;
const observerNearPlane = 0.1;
const observerFarPlane = 1000;
const fixtureSphereRadius = 0.4;
const fixtureCubeSideLength = 0.6;
const sphereOutlineSampleCount = 720;

declare global {
  var __WILNAATAHL_LABEL_LIFECYCLE_PROBE__:
    | {
        stop(): {
          remounted: boolean;
          mountedVisibility: string | null;
          firstVisible: LabelRect | null;
          settled: LabelRect | null;
        };
      }
    | undefined;
}

function labelsByPerson(scene: MinimalLabelScene): ReadonlyMap<number, LabelObservation> {
  return new Map(scene.labels.map((label) => [label.personId, label]));
}

function measuredLabel(
  labels: ReadonlyMap<number, LabelObservation>,
  personId: number
): LabelObservation | undefined {
  const label = labels.get(personId);
  return label && label.rect.width > 0 && label.rect.height > 0 ? label : undefined;
}

async function waitForMeasuredLabels(
  page: Page,
  personIds: readonly number[]
): Promise<MinimalLabelScene> {
  let latest: MinimalLabelScene | undefined;
  await expect
    .poll(
      async () => {
        try {
          const scene = await readMinimalLabelScene(page);
          latest = scene;
          const labels = labelsByPerson(scene);
          return personIds.every((personId) => {
            const label = measuredLabel(labels, personId);
            return label?.visible === true;
          });
        } catch {
          return false;
        }
      },
      { timeout: 5_000, intervals: [50, 100, 200] }
    )
    .toBe(true);
  if (!latest) throw new Error("Measured labels were not observed.");
  return latest;
}

async function waitForMountedMeasuredLabels(
  page: Page,
  personIds: readonly number[]
): Promise<MinimalLabelScene> {
  let latest: MinimalLabelScene | undefined;
  await expect
    .poll(
      async () => {
        try {
          const scene = await readMinimalLabelScene(page);
          latest = scene;
          const labels = labelsByPerson(scene);
          return personIds.every((personId) => measuredLabel(labels, personId) !== undefined);
        } catch {
          return false;
        }
      },
      { timeout: 5_000, intervals: [50, 100, 200] }
    )
    .toBe(true);
  if (!latest) throw new Error("Mounted labels were not measured.");
  return latest;
}

function visiblePersonIds(scene: MinimalLabelScene): number[] {
  return scene.labels
    .filter((label) => label.visible)
    .map((label) => label.personId)
    .sort();
}

function createObserverCamera(snapshot: ObserverSnapshot): PerspectiveCamera {
  const camera = new PerspectiveCamera(
    observerFieldOfViewDegrees,
    snapshot.canvas.width / snapshot.canvas.height,
    observerNearPlane,
    observerFarPlane
  );
  camera.position.set(
    snapshot.camera.position.x,
    snapshot.camera.position.y,
    snapshot.camera.position.z
  );
  camera.lookAt(snapshot.camera.target.x, snapshot.camera.target.y, snapshot.camera.target.z);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return camera;
}

function sphereOutlineBottom(snapshot: ObserverSnapshot, node: ObserverNode): number {
  const camera = createObserverCamera(snapshot);
  const centre = new Vector3(
    node.renderedPosition.x,
    node.renderedPosition.y,
    node.renderedPosition.z
  ).applyMatrix4(camera.matrixWorldInverse);
  const radius = fixtureSphereRadius * Math.abs(node.renderedScale.y);
  let bottom = Number.NEGATIVE_INFINITY;

  // This is an independent test oracle for the production analytic projection:
  // sampling the vertical great circle approximates the lowest projected point
  // without duplicating the production tangent formula.
  for (let index = 0; index < sphereOutlineSampleCount; index += 1) {
    const angle = (2 * Math.PI * index) / sphereOutlineSampleCount;
    const point = new Vector3(
      centre.x,
      centre.y + radius * Math.sin(angle),
      centre.z + radius * Math.cos(angle)
    ).applyMatrix4(camera.projectionMatrix);
    bottom = Math.max(bottom, ((1 - point.y) / 2) * snapshot.canvas.height);
  }

  return bottom;
}

function cubeOutlineBounds(snapshot: ObserverSnapshot, node: ObserverNode) {
  const camera = createObserverCamera(snapshot);
  const worldPosition = new Vector3(
    node.renderedPosition.x,
    node.renderedPosition.y,
    node.renderedPosition.z
  );
  const worldRotation = new Quaternion(
    node.renderedQuaternion.x,
    node.renderedQuaternion.y,
    node.renderedQuaternion.z,
    node.renderedQuaternion.w
  );
  const worldScale = new Vector3(node.renderedScale.x, node.renderedScale.y, node.renderedScale.z);
  const worldTransform = new Matrix4().compose(worldPosition, worldRotation, worldScale);
  const halfCubeSideLength = fixtureCubeSideLength / 2;
  const cubeCornerCoordinates = [-halfCubeSideLength, halfCubeSideLength];
  const worldAxisAlignedBounds = {
    minimumX: Number.POSITIVE_INFINITY,
    maximumX: Number.NEGATIVE_INFINITY,
    minimumY: Number.POSITIVE_INFINITY,
    maximumY: Number.NEGATIVE_INFINITY,
    minimumZ: Number.POSITIVE_INFINITY,
    maximumZ: Number.NEGATIVE_INFINITY,
  };
  // Project the axis-aligned box rather than the oriented cube corners.
  for (const x of cubeCornerCoordinates) {
    for (const y of cubeCornerCoordinates) {
      for (const z of cubeCornerCoordinates) {
        const transformedCorner = new Vector3(x, y, z).applyMatrix4(worldTransform);
        worldAxisAlignedBounds.minimumX = Math.min(
          worldAxisAlignedBounds.minimumX,
          transformedCorner.x
        );
        worldAxisAlignedBounds.maximumX = Math.max(
          worldAxisAlignedBounds.maximumX,
          transformedCorner.x
        );
        worldAxisAlignedBounds.minimumY = Math.min(
          worldAxisAlignedBounds.minimumY,
          transformedCorner.y
        );
        worldAxisAlignedBounds.maximumY = Math.max(
          worldAxisAlignedBounds.maximumY,
          transformedCorner.y
        );
        worldAxisAlignedBounds.minimumZ = Math.min(
          worldAxisAlignedBounds.minimumZ,
          transformedCorner.z
        );
        worldAxisAlignedBounds.maximumZ = Math.max(
          worldAxisAlignedBounds.maximumZ,
          transformedCorner.z
        );
      }
    }
  }
  const worldAxisAlignedCornerCoordinates = {
    x: [worldAxisAlignedBounds.minimumX, worldAxisAlignedBounds.maximumX],
    y: [worldAxisAlignedBounds.minimumY, worldAxisAlignedBounds.maximumY],
    z: [worldAxisAlignedBounds.minimumZ, worldAxisAlignedBounds.maximumZ],
  };
  const normalizedDeviceCoordinateToCanvasScale = 0.5;
  const normalizedDeviceCoordinateToCanvasOffset = 0.5;
  const bounds = {
    left: Number.POSITIVE_INFINITY,
    right: Number.NEGATIVE_INFINITY,
    top: Number.POSITIVE_INFINITY,
    bottom: Number.NEGATIVE_INFINITY,
  };

  for (const worldX of worldAxisAlignedCornerCoordinates.x) {
    for (const worldY of worldAxisAlignedCornerCoordinates.y) {
      for (const worldZ of worldAxisAlignedCornerCoordinates.z) {
        const projectedCorner = new Vector3(worldX, worldY, worldZ).project(camera);
        const canvasX =
          (projectedCorner.x * normalizedDeviceCoordinateToCanvasScale +
            normalizedDeviceCoordinateToCanvasOffset) *
          snapshot.canvas.width;
        const canvasY =
          (-projectedCorner.y * normalizedDeviceCoordinateToCanvasScale +
            normalizedDeviceCoordinateToCanvasOffset) *
          snapshot.canvas.height;
        bounds.left = Math.min(bounds.left, canvasX);
        bounds.right = Math.max(bounds.right, canvasX);
        bounds.top = Math.min(bounds.top, canvasY);
        bounds.bottom = Math.max(bounds.bottom, canvasY);
      }
    }
  }

  return bounds;
}

function expectLabelsBelowNodes(scene: MinimalLabelScene) {
  const { snapshot } = scene;
  const labels = labelsByPerson(scene);
  const spherePersonIds = new Set([101, 103]);
  const labelGapPixels = 8;
  const geometryRoundingTolerancePixels = 1;
  for (const node of snapshot.nodes) {
    const label = labels.get(node.personId)?.rect;
    expect(label).not.toBeNull();
    if (!label) continue;

    const canvas = snapshot.canvas;
    const isSphere = spherePersonIds.has(node.personId);
    const bounds = isSphere ? node.projectedBounds : cubeOutlineBounds(snapshot, node);
    expect(bounds).not.toBeNull();
    if (!bounds) continue;

    const nodeBottom =
      canvas.top + (isSphere ? sphereOutlineBottom(snapshot, node) : bounds.bottom);
    const nodeCenter = canvas.left + (bounds.left + bounds.right) / 2;
    const labelCenter = label.left + label.width / 2;
    const geometry = JSON.stringify({ personId: node.personId, bounds, label, nodeBottom });
    expect(label.width, geometry).toBeGreaterThan(0);
    expect(label.height, geometry).toBeGreaterThan(0);
    expect(label.top - nodeBottom, geometry).toBeCloseTo(labelGapPixels, 0);
    expect(Math.abs(labelCenter - nodeCenter), geometry).toBeLessThanOrEqual(
      geometryRoundingTolerancePixels
    );
  }
}

function expectLabelRectsToMatch(actual: LabelRect, expected: LabelRect, description: string) {
  const tolerancePixels = 1;
  expect(Math.abs(actual.width - expected.width), description).toBeLessThanOrEqual(tolerancePixels);
  expect(Math.abs(actual.height - expected.height), description).toBeLessThanOrEqual(
    tolerancePixels
  );
  expect(Math.abs(actual.left - expected.left), description).toBeLessThanOrEqual(tolerancePixels);
  expect(Math.abs(actual.top - expected.top), description).toBeLessThanOrEqual(tolerancePixels);
}

interface OcclusionEvidence {
  target: ObserverNode;
  nearer: ObserverNode;
}

function findOcclusionEvidence(scene: MinimalLabelScene): OcclusionEvidence | undefined {
  const { snapshot } = scene;
  const labels = labelsByPerson(scene);
  for (const target of snapshot.nodes) {
    const targetLabel = labels.get(target.personId);
    if (!targetLabel || targetLabel.visible) continue;
    const targetBounds = target.projectedBounds;
    const targetCentre = targetBounds && {
      x: snapshot.canvas.left + (targetBounds.left + targetBounds.right) / 2,
      y: snapshot.canvas.top + (targetBounds.top + targetBounds.bottom) / 2,
    };
    for (const nearer of snapshot.nodes) {
      if (nearer.personId === target.personId || nearer.viewSpaceDepth >= target.viewSpaceDepth) {
        continue;
      }
      const bounds = nearer.projectedBounds;
      if (!bounds) continue;
      const nearerBounds = {
        left: snapshot.canvas.left + bounds.left,
        right: snapshot.canvas.left + bounds.right,
        top: snapshot.canvas.top + bounds.top,
        bottom: snapshot.canvas.top + bounds.bottom,
      };
      const overlaps =
        targetLabel.rect.left < nearerBounds.right &&
        nearerBounds.left < targetLabel.rect.left + targetLabel.rect.width &&
        targetLabel.rect.top < nearerBounds.bottom &&
        nearerBounds.top < targetLabel.rect.top + targetLabel.rect.height;
      const containsTargetCentre =
        targetCentre &&
        targetCentre.x >= nearerBounds.left &&
        targetCentre.x <= nearerBounds.right &&
        targetCentre.y >= nearerBounds.top &&
        targetCentre.y <= nearerBounds.bottom;
      if (overlaps || containsTargetCentre) return { target, nearer };
    }
  }
  return undefined;
}

async function waitForVisiblePeople(
  page: Page,
  expectedPersonIds: readonly number[]
): Promise<MinimalLabelScene> {
  let latest: MinimalLabelScene | undefined;
  await expect
    .poll(
      async () => {
        latest = await readMinimalLabelScene(page);
        return visiblePersonIds(latest).join(",");
      },
      { timeout: 5_000, intervals: [50, 100, 200] }
    )
    .toBe(expectedPersonIds.join(","));
  if (!latest) throw new Error("Visible labels were not observed.");
  return latest;
}

async function orbitBy(page: Page, snapshot: ObserverSnapshot, delta: { x: number; y: number }) {
  const start = {
    x: snapshot.canvas.left + snapshot.canvas.width / 2,
    y: snapshot.canvas.top + snapshot.canvas.height / 2,
  };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + delta.x, start.y + delta.y, { steps: 8 });
  await page.mouse.up();
}

async function startLabelLifecycleProbe(page: Page, personId: number) {
  await page.evaluate((id) => {
    const selector = `.node-label[data-person-id="${id}"]`;
    const initial = document.querySelector<HTMLElement>(selector);
    if (!initial) throw new Error(`Could not find label for person ${id}.`);

    const readRect = (element: HTMLElement): LabelRect => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    };
    let firstVisible: LabelRect | null = null;
    let mountedVisibility: string | null = null;
    let remounted = false;
    let frame = 0;
    const mutationObserver = new MutationObserver(() => {
      const current = document.querySelector<HTMLElement>(selector);
      if (current && current !== initial && mountedVisibility === null) {
        mountedVisibility = getComputedStyle(current).visibility;
      }
    });
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    const sample = () => {
      const current = document.querySelector<HTMLElement>(selector);
      if (current && current !== initial) {
        remounted = true;
        if (!firstVisible && getComputedStyle(current).visibility !== "hidden") {
          firstVisible = readRect(current);
        }
      }
      // Schedule the next browser frame asynchronously so sampling cannot grow the call stack.
      frame = requestAnimationFrame(sample);
    };

    frame = requestAnimationFrame(sample);
    globalThis.__WILNAATAHL_LABEL_LIFECYCLE_PROBE__ = {
      stop() {
        cancelAnimationFrame(frame);
        mutationObserver.disconnect();
        const current = document.querySelector<HTMLElement>(selector);
        return {
          remounted,
          mountedVisibility,
          firstVisible,
          settled: current ? readRect(current) : null,
        };
      },
    };
  }, personId);
}

async function readLabelLifecycleProbe(page: Page) {
  return page.evaluate(() => {
    const probe = globalThis.__WILNAATAHL_LABEL_LIFECYCLE_PROBE__;
    if (!probe) throw new Error("Label lifecycle probe is not installed.");
    const result = probe.stop();
    delete globalThis.__WILNAATAHL_LABEL_LIFECYCLE_PROBE__;
    return result;
  });
}

test("initial import renders every visible node label before interaction", async ({ page }) => {
  await page.goto("/");
  await waitForStableObserver(page);
  await importFixture(page, familyFixture);

  await expect(page.getByText("Ben's title")).toBeVisible();
  await expect(page.getByText("Cora's title")).toBeVisible();
  await expect(page.getByText("Ada's title")).toBeVisible();
  const benLabelLineCount = await page.getByText("Ben's title").evaluate((label) => {
    const text = document.createRange();
    text.selectNodeContents(label);
    return Array.from(text.getClientRects()).filter((rect) => rect.width > 0).length;
  });
  expect(benLabelLineCount, "Ben's label fits on its two explicit lines").toBe(2);

  const scene = await waitForMeasuredLabels(
    page,
    (await waitForStableObserver(page, { requireProjectedBounds: true })).nodes.map(
      (node) => node.personId
    )
  );
  const snapshot = scene.snapshot;
  expect(snapshot.nodes.map((node) => node.personId).sort()).toEqual([101, 102, 103]);
  expectLabelsBelowNodes(scene);

  await clickNode(page, 101);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Dismiss detail" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Ada's title")).toBeVisible();
  await expect(page.getByText("Ben's title")).toBeVisible();
  await expect(page.getByText("Cora's title")).toBeVisible();
  const afterDismiss = await waitForStableObserver(page, { requireProjectedBounds: true });
  expect(afterDismiss.camera).toEqual(snapshot.camera);
  expect(afterDismiss.nodes).toEqual(snapshot.nodes);
});

test("an unbroken node label wraps within its measured bounds", async ({ page }) => {
  const longName = "Wide".repeat(20);
  await page.goto("/");
  const { session } = await waitForStableObserver(page);
  await page.locator('input[type="file"]').setInputFiles({
    name: "long-label.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        people: [{ id: 101, name: longName, wilp: 0, birthOrder: 0, gender: "F" }],
        couples: [],
        huwilp: [{ id: 0, name: "North House", pdeek: "Ganeda" }],
        names: [],
        namesHeld: [],
      })
    ),
  });
  await waitForNewObserverSession(page, session);

  const label = page.locator(".node-label").filter({ hasText: longName });
  await expect(label).toBeVisible();
  const { lines, labelWidthInEm, widestLine } = await label.evaluate((element) => {
    const labelBounds = element.getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(element);
    const lines = Array.from(text.getClientRects()).filter((rect) => rect.width > 0);
    return {
      lines: lines.length,
      labelWidthInEm: element.clientWidth / parseFloat(getComputedStyle(element).fontSize),
      widestLine: Math.max(...lines.map(({ width }) => width)) / labelBounds.width,
    };
  });
  expect(labelWidthInEm).toBeCloseTo(20, 1);
  expect(lines).toBeGreaterThan(1);
  expect(widestLine).toBeLessThanOrEqual(1);
});

test("orbited labels remain below their nodes", async ({ page }) => {
  await page.goto("/");
  await importFixture(page, familyFixture);

  const before = await waitForStableObserver(page);
  const orbitStart = {
    x: before.canvas.left + before.canvas.width / 2,
    y: before.canvas.top + before.canvas.height / 2,
  };
  await page.mouse.move(orbitStart.x, orbitStart.y);
  await page.mouse.down();
  await page.mouse.move(orbitStart.x + 120, orbitStart.y + 35, { steps: 6 });
  await page.mouse.up();

  const stable = await waitForStableObserver(page, {
    requireRenderedState: false,
    requireProjectedBounds: true,
  });
  await waitForFrameAfter(page, stable);
  const after = await waitForMountedMeasuredLabels(
    page,
    stable.nodes.map((node) => node.personId)
  );
  expect(after.snapshot.camera.position).not.toEqual(before.camera.position);
  expectLabelsBelowNodes(after);
});

test("orbiting can occlude a farther label and reversing the orbit restores it", async ({
  page,
}) => {
  await page.goto("/");
  await importFixture(page, familyFixture);

  const initial = await waitForMeasuredLabels(
    page,
    (await waitForStableObserver(page, { requireProjectedBounds: true })).nodes.map(
      (node) => node.personId
    )
  );
  const initiallyVisible = visiblePersonIds(initial);
  expect(initiallyVisible.length).toBeGreaterThan(1);

  const orbitDeltas = [
    { x: 180, y: 0 },
    { x: 180, y: 30 },
    { x: 180, y: -30 },
    { x: 180, y: 30 },
    { x: 180, y: -30 },
    { x: 180, y: 30 },
  ];
  const appliedDeltas: { x: number; y: number }[] = [];
  let latest = initial;
  let evidence: OcclusionEvidence | undefined;
  for (const delta of orbitDeltas) {
    await orbitBy(page, latest.snapshot, delta);
    const stable = await waitForStableObserver(page, {
      requireRenderedState: false,
      requireProjectedBounds: true,
    });
    appliedDeltas.push(delta);
    latest = await waitForMountedMeasuredLabels(
      page,
      stable.nodes.map((node) => node.personId)
    );
    evidence = findOcclusionEvidence(latest);
    if (evidence) break;
  }

  expect(evidence).toBeDefined();
  if (!evidence) throw new Error("Expected an occlusion evidence pair.");

  for (const delta of appliedDeltas.reverse()) {
    await orbitBy(page, latest.snapshot, { x: -delta.x, y: -delta.y });
    const stable = await waitForStableObserver(page, {
      requireRenderedState: false,
      requireProjectedBounds: true,
    });
    latest = await waitForMountedMeasuredLabels(
      page,
      stable.nodes.map((node) => node.personId)
    );
  }

  await waitForVisiblePeople(page, initiallyVisible);
});

test("node labels declare non-selectability and stay unselectable during gestures", async ({
  page,
}) => {
  await page.goto("/");
  await importFixture(page, familyFixture);

  const label = page.getByText("Ada's title");
  await expect(label).toBeVisible();
  // Pointer-transparent labels cannot produce DOM selection by gesture alone, so the computed
  // style assertion distinguishes missing user-select from the existing pointer passthrough.
  const labelStyles = await label.evaluate((element) => {
    const styles = getComputedStyle(element);
    return {
      color: styles.color,
      textAlign: styles.textAlign,
      whiteSpace: styles.whiteSpace,
      pointerEvents: styles.pointerEvents,
      userSelect: styles.userSelect,
      webkitUserSelect: styles.webkitUserSelect,
    };
  });
  expect(labelStyles).toEqual({
    color: "rgb(255, 255, 255)",
    textAlign: "center",
    whiteSpace: "pre-line",
    pointerEvents: "none",
    userSelect: "none",
    webkitUserSelect: "none",
  });

  const labelBox = await label.boundingBox();
  if (!labelBox) throw new Error("Node label did not have a layout box.");
  const labelPoint = {
    x: labelBox.x + labelBox.width / 2,
    y: labelBox.y + labelBox.height / 2,
  };

  await page.mouse.click(labelPoint.x, labelPoint.y, { clickCount: 3 });
  expect(await page.evaluate(() => window.getSelection()?.toString() ?? "")).toBe("");

  await page.mouse.move(labelBox.x + 2, labelPoint.y);
  await page.mouse.down();
  await page.mouse.move(labelBox.x + labelBox.width - 2, labelPoint.y, { steps: 4 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.getSelection()?.toString() ?? "")).toBe("");
});

test("view-mode projected node input opens and dismisses the matching detail card", async ({
  page,
}) => {
  await page.goto("/");
  await importFixture(page, familyFixture);

  // This fixture does not exercise detail placement at viewport edges.
  await clickNode(page, 101);
  await expect(page.getByRole("dialog")).toContainText("Ada North");
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.getByRole("button", { name: "Dismiss detail" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect((await readObserver(page)).selectedPersonIds).toEqual([]);
});

test("detail overlay isolates card input and suppresses camera wheel gestures", async ({
  page,
}) => {
  await page.goto("/");
  await importFixture(page, familyFixture);
  await clickNode(page, 101);
  await expect(page.getByRole("dialog")).toContainText("Ada North");

  const before = await readObserver(page);
  await page.getByRole("dialog").getByText("Ada North").click();
  await page.mouse.move(before.canvas.left + 24, before.canvas.top + 24);
  await page.mouse.wheel(0, 500);
  const after = await waitForStableObserver(page);

  expect(after.camera).toEqual(before.camera);
  expect(after.selectedPersonIds).toEqual([101]);
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("View and Move controls clear selection and expose mode-specific history controls", async ({
  page,
}) => {
  await page.goto("/");
  await importFixture(page, familyFixture);
  await clickNode(page, 101);

  await page.getByRole("button", { name: "Move" }).click();
  await expect(page.getByRole("button", { name: "View" })).toBeVisible();
  expect((await waitForStableObserver(page)).selectedPersonIds).toEqual([]);
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Multi-select" })).toBeVisible();

  await page.getByRole("button", { name: "View" }).click();
  await expect(page.getByRole("button", { name: "Move" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Redo" })).toBeHidden();
  expect((await waitForStableObserver(page)).selectedPersonIds).toEqual([]);
});

test("Move-mode projected clicks select multiple nodes through their labels", async ({ page }) => {
  await page.goto("/");
  await importFixture(page, familyFixture);
  await clickNode(page, 101);
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.getByRole("button", { name: "Move" }).click();
  await expect(page.getByRole("button", { name: "View" })).toBeVisible();
  expect((await waitForStableObserver(page)).selectedPersonIds).toEqual([]);

  await page.getByRole("button", { name: "Multi-select" }).click();
  await expect(page.getByRole("button", { name: "Single-select" })).toBeVisible();
  const projectedNode = (await readObserver(page)).nodes.find(
    (candidate) => candidate.personId === 102
  );
  if (!projectedNode) throw new Error("Projected fixture node was not rendered.");
  const hitTarget = await page.evaluate(({ x, y }) => {
    const element = document.elementFromPoint(x, y);
    return element?.tagName;
  }, projectedNode.cssPosition);
  expect(hitTarget).toBe("CANVAS");
  await clickNode(page, 102);
  await clickNode(page, 103);
  expect((await waitForStableObserver(page)).selectedPersonIds).toEqual([102, 103]);
});

test("Move-mode label remounts preserve first-visible and settled geometry", async ({ page }) => {
  await page.goto("/");
  await importFixture(page, familyFixture);
  await page.getByRole("button", { name: "Move" }).click();
  await expect(page.getByRole("button", { name: "View" })).toBeVisible();

  const before = await waitForStableObserver(page, { requireProjectedBounds: true });
  const beforeNode = before.nodes.find((node) => node.personId === 102);
  const beforeScene = await waitForMeasuredLabels(page, [102]);
  const beforeLabel = beforeScene.labels.find((label) => label.personId === 102)?.rect;
  if (!beforeNode || !beforeLabel)
    throw new Error("Projected label was not rendered before selection.");

  await startLabelLifecycleProbe(page, 102);
  await clickNode(page, 102);
  const afterSelect = await waitForStableObserver(page, { requireProjectedBounds: true });
  const selectedNode = afterSelect.nodes.find((node) => node.personId === 102);
  const selectedLabel = (await waitForMeasuredLabels(page, [102])).labels.find(
    (label) => label.personId === 102
  )?.rect;
  const selectedProbe = await readLabelLifecycleProbe(page);
  if (!selectedNode || !selectedLabel || !selectedProbe.firstVisible || !selectedProbe.settled) {
    throw new Error("Selection did not produce complete label lifecycle evidence.");
  }
  expect(afterSelect.selectedPersonIds).toEqual([102]);
  expect(selectedProbe.remounted).toBe(true);
  expect(selectedProbe.mountedVisibility).toBe("hidden");
  expectLabelRectsToMatch(selectedProbe.firstVisible, beforeLabel, "first selection");
  expectLabelRectsToMatch(selectedProbe.settled, beforeLabel, "settled selection");
  expect(afterSelect.camera).toEqual(before.camera);
  expect(selectedNode.logicalPosition).toEqual(beforeNode.logicalPosition);
  expectLabelRectsToMatch(selectedLabel, beforeLabel, "selection");

  await startLabelLifecycleProbe(page, 102);
  await clickNode(page, 102);
  const afterDeselect = await waitForStableObserver(page, { requireProjectedBounds: true });
  const deselectedNode = afterDeselect.nodes.find((node) => node.personId === 102);
  const deselectedLabel = (await waitForMeasuredLabels(page, [102])).labels.find(
    (label) => label.personId === 102
  )?.rect;
  const deselectedProbe = await readLabelLifecycleProbe(page);
  if (
    !deselectedNode ||
    !deselectedLabel ||
    !deselectedProbe.firstVisible ||
    !deselectedProbe.settled
  ) {
    throw new Error("Deselection did not produce complete label lifecycle evidence.");
  }
  expect(afterDeselect.selectedPersonIds).toEqual([]);
  expect(deselectedProbe.remounted).toBe(true);
  expect(deselectedProbe.mountedVisibility).toBe("hidden");
  expectLabelRectsToMatch(deselectedProbe.firstVisible, beforeLabel, "first deselection");
  expectLabelRectsToMatch(deselectedProbe.settled, beforeLabel, "settled deselection");
  expect(afterDeselect.camera).toEqual(before.camera);
  expect(deselectedNode.logicalPosition).toEqual(beforeNode.logicalPosition);
  expectLabelRectsToMatch(deselectedLabel, beforeLabel, "deselection");
});

test("selected-node drag changes logical position and undo restores it", async ({ page }) => {
  await page.goto("/");
  await importFixture(page, familyFixture);
  await page.getByRole("button", { name: "Move" }).click();
  await expect(page.getByRole("button", { name: "View" })).toBeVisible();
  await page.getByRole("button", { name: "Multi-select" }).click();
  await expect(page.getByRole("button", { name: "Single-select" })).toBeVisible();

  const before = await readObserver(page);
  const node = before.nodes.find((candidate) => candidate.personId === 102);
  if (!node) throw new Error("Projected fixture node was not rendered.");
  await clickNode(page, 102);
  expect((await readObserver(page)).selectedPersonIds).toEqual([102]);
  await page.mouse.move(node.cssPosition.x, node.cssPosition.y);
  await page.mouse.down();
  await page.mouse.move(node.cssPosition.x + 40, node.cssPosition.y, { steps: 4 });
  await page.mouse.up();

  const after = await waitForFrameAfter(page, before);
  const beforeNode = before.nodes.find((candidate) => candidate.personId === 102);
  const afterNode = after.nodes.find((candidate) => candidate.personId === 102);
  if (!beforeNode || !afterNode) throw new Error("Dragged fixture node was not observed.");
  expect(after.selectedPersonIds).toEqual([102]);
  expect(afterNode.logicalPosition).not.toEqual(beforeNode.logicalPosition);
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect
    .poll(
      async () =>
        (await readObserver(page)).nodes.find((candidate) => candidate.personId === 102)
          ?.logicalPosition,
      { timeout: 10_000, intervals: [100, 200, 500] }
    )
    .toEqual(beforeNode.logicalPosition);
});

test("background drag orbits the camera without changing logical node positions", async ({
  page,
}) => {
  await page.goto("/");
  await importFixture(page, familyFixture);
  const before = await readObserver(page);
  const logicalBefore = before.nodes.map((node) => [node.personId, node.logicalPosition]);
  const x = before.canvas.left + 40;
  const y = before.canvas.top + 40;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 20, { steps: 4 });
  await page.mouse.up();
  const after = await waitForFrameAfter(page, before);

  expect(after.camera.position).not.toEqual(before.camera.position);
  expect(after.nodes.map((node) => [node.personId, node.logicalPosition])).toEqual(logicalBefore);
});

test("wheel zoom changes the camera without changing logical node positions", async ({ page }) => {
  await page.goto("/");
  await importFixture(page, familyFixture);
  const before = await readObserver(page);
  const logicalBefore = before.nodes.map((node) => [node.personId, node.logicalPosition]);

  await page.mouse.move(
    before.canvas.left + before.canvas.width / 2,
    before.canvas.top + before.canvas.height / 2
  );
  await page.mouse.wheel(0, -500);
  const after = await waitForStableObserver(page);

  expect(after.camera.position).not.toEqual(before.camera.position);
  expect(after.nodes.map((node) => [node.personId, node.logicalPosition])).toEqual(logicalBefore);
});

test("save download can be reimported with representative graph data intact", async ({ page }) => {
  await page.goto("/");
  await importFixture(page, familyFixture);
  const before = await readObserver(page);
  const downloadPromise = page.waitForEvent("download");

  await page.getByRole("button", { name: "Save" }).click();
  const download = await downloadPromise;
  const savedPath = await download.path();
  if (!savedPath) throw new Error("Save did not provide a downloadable file path.");

  await importFixture(page, savedPath);
  const after = await readObserver(page);
  expect(after.nodes.map((node) => node.personId).sort()).toEqual(
    before.nodes.map((node) => node.personId).sort()
  );
  await clickNode(page, 101);
  await expect(page.getByRole("dialog")).toContainText("Ada North");
  await expect(page.getByRole("dialog")).toContainText("January 2, 1940");
});

test("warning and invalid imports use the real browser messages without replacing the scene on error", async ({
  page,
}) => {
  await page.goto("/");

  await importFixture(page, warningFixture);
  const sessionBeforeInvalid = (await readObserver(page)).session;
  await expect(page.getByRole("status")).toContainText("Imported with warnings");
  await page.getByRole("button", { name: "Dismiss warnings" }).click();
  await expect(page.getByRole("status")).toBeHidden();

  await page.locator('input[type="file"]').setInputFiles(invalidFixture);
  await expect(page.getByRole("alert")).toBeVisible();
  expect((await readObserver(page)).session).toBe(sessionBeforeInvalid);
  await page.getByRole("button", { name: "Dismiss error" }).click();
  await expect(page.getByRole("alert")).toBeHidden();
});
