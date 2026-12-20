// @vitest-environment jsdom

import { createWorld, type Entity, type World } from "koota";
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  SphereGeometry,
  type Camera,
} from "three";
import { afterEach, describe, expect, test } from "vitest";
import { Hidden, LabelRef, MeshRef, PersonRef, Position } from "../../../src/ecs/traits";
import { renderLabels } from "../../../src/ecs/labelRendering";
import { syncRenderingContext } from "../../../src/ecs/renderingContext";
import { fromKootaWorld } from "../../../src/ecs/koota/kootaWrapper";
import { Person, Person_get_Empty, type NodeShape } from "../../../src/generated/Model";
import { runSystems as runGeneratedSystems } from "../../../src/generated/Systems/Runner";
import { spawnControls } from "../../../src/generated/EntityLifeCycle";

const canvasWidth = 800;
const canvasHeight = 600;
const sphereWidthSegments = 16;
const sphereHeightSegments = 16;
const unitWorldScale = 1;
const doubledWorldScale = 2;
const verticalFieldOfViewDegrees = 55;
const aspectRatio = 1;
const rightAngleVerticalFieldOfViewDegrees = 90;
const rightAngleAspectRatio = canvasWidth / canvasHeight;
const cameraNear = 0.1;
const cameraFar = 100;
const nodeSideLength = 2;
// This distance keeps the entire origin-centred cube in front of the camera
// and between its clipping planes; it is a fixture choice, not a product constraint.
const perspectiveCameraDistance = 5;
const doubledCameraZoom = 2;
const measuredLabelWidthPixels = 40;
const measuredLabelHeightPixels = 20;
const clippingTestNearPlaneDepth = 1;
const clippingTestNodeDepthScale = 1.5;

function createPerspectiveCamera(): PerspectiveCamera {
  const camera = new PerspectiveCamera(
    rightAngleVerticalFieldOfViewDegrees,
    rightAngleAspectRatio,
    cameraNear,
    cameraFar
  );
  camera.position.z = perspectiveCameraDistance;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return camera;
}

function createMesh(): Mesh {
  return new Mesh(
    new BoxGeometry(nodeSideLength, nodeSideLength, nodeSideLength),
    new MeshBasicMaterial()
  );
}

function createLabel(width: number, height: number): HTMLElement {
  const label = document.createElement("div");
  Object.defineProperty(label, "offsetWidth", { configurable: true, value: width });
  Object.defineProperty(label, "offsetHeight", { configurable: true, value: height });
  label.style.visibility = "hidden";
  return label;
}

function readLabelTransform(label: HTMLElement): { x: number; y: number; scale: number } {
  const match = /^translate3d\(([^,]+)px, ([^,]+)px, 0px\).*scale\(([^)]+)\)$/.exec(
    label.style.transform
  );
  if (!match) throw new Error(`Unexpected label transform: ${label.style.transform}`);
  return { x: Number(match[1]), y: Number(match[2]), scale: Number(match[3]) };
}

function createPerson(shape: NodeShape): Person {
  const person = Person_get_Empty();
  return new Person(
    person.Id,
    person.ColonialName,
    person.Kinship,
    person.BirthWilp,
    shape,
    person.BirthOrder,
    person.DateOfBirth,
    person.DateOfDeath,
    person.DateOfBirthText,
    person.DateOfDeathText
  );
}

function spawnNode(world: World, mesh: Mesh, label?: HTMLElement): Entity {
  const shape = mesh.geometry instanceof SphereGeometry ? "sphere" : "cube";
  const entity = world.spawn(PersonRef(createPerson(shape)), MeshRef(mesh));
  if (label) entity.add(LabelRef(label));
  return entity;
}

function renderLabelFrame(world: World, camera: Camera, width: number, height: number): void {
  syncRenderingContext(world, camera, width, height);
  renderLabels(fromKootaWorld(world));
}

describe("DOM label rendering", () => {
  let world: World | undefined;

  afterEach(() => {
    world?.destroy();
    world = undefined;
  });

  test("places a sphere label below its projected outline", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    const radius = 1;
    const mesh = new Mesh(
      new SphereGeometry(radius, sphereWidthSegments, sphereHeightSegments),
      new MeshBasicMaterial()
    );
    spawnNode(world, mesh, label);

    renderLabelFrame(world, createPerspectiveCamera(), canvasWidth, canvasHeight);

    const transform = readLabelTransform(label);
    expect(transform.x).toBeCloseTo(canvasWidth / 2);
    expect(transform.y).toBeCloseTo(369.23724357);
    expect(transform.scale).toBeCloseTo(0.75);
    expect(label.style.visibility).toBe("visible");
  });

  test("places an off-axis sphere label after orbiting and zooming", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    const radius = 1;
    const mesh = new Mesh(
      new SphereGeometry(radius, sphereWidthSegments, sphereHeightSegments),
      new MeshBasicMaterial()
    );
    mesh.position.set(1, 2, 0);
    spawnNode(world, mesh, label);
    const camera = new PerspectiveCamera(
      verticalFieldOfViewDegrees,
      aspectRatio,
      cameraNear,
      cameraFar
    );
    camera.position.set(4, 3, 9);
    camera.lookAt(0, 0, 0);
    camera.zoom = doubledCameraZoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    expect(readLabelTransform(label).y).toBeCloseTo(210.19001261);
  });

  test("honours a shifted perspective projection for a sphere label", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    const radius = 1;
    const mesh = new Mesh(
      new SphereGeometry(radius, sphereWidthSegments, sphereHeightSegments),
      new MeshBasicMaterial()
    );
    mesh.position.set(1, 2, 0);
    spawnNode(world, mesh, label);
    const camera = new PerspectiveCamera(
      verticalFieldOfViewDegrees,
      aspectRatio,
      cameraNear,
      cameraFar
    );
    camera.position.set(4, 3, 9);
    camera.lookAt(0, 0, 0);
    camera.zoom = doubledCameraZoom;
    camera.setViewOffset(1600, 1200, 0, 0, 800, 600);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    expect(readLabelTransform(label).y).toBeCloseTo(412.38002521);
  });

  test("accounts for the rendered sphere's uniform world scale", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    const radius = 1;
    const mesh = new Mesh(
      new SphereGeometry(radius, sphereWidthSegments, sphereHeightSegments),
      new MeshBasicMaterial()
    );
    mesh.scale.setScalar(doubledWorldScale);
    spawnNode(world, mesh, label);

    renderLabelFrame(world, createPerspectiveCamera(), canvasWidth, canvasHeight);

    expect(readLabelTransform(label).y).toBeCloseTo(438.93073414);
  });

  test.each([
    { name: "zero", scaleX: 0, scaleY: 0, scaleZ: 0 },
    { name: "NaN", scaleX: Number.NaN, scaleY: 1, scaleZ: 1 },
    { name: "infinite", scaleX: Number.POSITIVE_INFINITY, scaleY: 1, scaleZ: 1 },
  ])(
    "hides and recovers a sphere label with $name world scale without interrupting other labels",
    ({ scaleX, scaleY, scaleZ }) => {
      const currentWorld = createWorld();
      world = currentWorld;
      const sphereRadius = 1;
      const sphereMesh = new Mesh(
        new SphereGeometry(sphereRadius, sphereWidthSegments, sphereHeightSegments),
        new MeshBasicMaterial()
      );
      const sphereLabel = createLabel(40, 20);
      spawnNode(currentWorld, sphereMesh, sphereLabel);

      const otherMesh = createMesh();
      otherMesh.position.x = 1;
      const otherLabel = createLabel(40, 20);
      spawnNode(currentWorld, otherMesh, otherLabel);
      const camera = createPerspectiveCamera();

      renderLabelFrame(currentWorld, camera, canvasWidth, canvasHeight);
      expect(sphereLabel.style.visibility).toBe("visible");
      expect(otherLabel.style.visibility).toBe("visible");
      const initialOtherTransform = readLabelTransform(otherLabel);

      sphereMesh.scale.set(scaleX, scaleY, scaleZ);
      otherMesh.position.x = 2;

      expect(() => renderLabelFrame(currentWorld, camera, canvasWidth, canvasHeight)).not.toThrow();
      expect(sphereLabel.style.visibility).toBe("hidden");
      expect(otherLabel.style.visibility).toBe("visible");
      expect(readLabelTransform(otherLabel).x).not.toBe(initialOtherTransform.x);

      sphereMesh.scale.setScalar(unitWorldScale);
      renderLabelFrame(currentWorld, camera, canvasWidth, canvasHeight);

      expect(sphereLabel.style.visibility).toBe("visible");
    }
  );

  test("rejects a non-uniformly scaled sphere instead of treating it as round", () => {
    const currentWorld = createWorld();
    world = currentWorld;
    const label = createLabel(40, 20);
    const radius = 1;
    const mesh = new Mesh(
      new SphereGeometry(radius, sphereWidthSegments, sphereHeightSegments),
      new MeshBasicMaterial()
    );
    mesh.scale.set(unitWorldScale, doubledWorldScale, unitWorldScale);
    spawnNode(currentWorld, mesh, label);

    expect(() =>
      renderLabelFrame(currentWorld, createPerspectiveCamera(), canvasWidth, canvasHeight)
    ).toThrowError(
      new Error("Cannot project a sphere label with non-uniform world scale or shear.")
    );
  });

  test("rejects a sheared sphere even when its extracted scales are equal", () => {
    const currentWorld = createWorld();
    world = currentWorld;
    const label = createLabel(40, 20);
    const radius = 1;
    const mesh = new Mesh(
      new SphereGeometry(radius, sphereWidthSegments, sphereHeightSegments),
      new MeshBasicMaterial()
    );
    const group = new Group();
    group.scale.set(doubledWorldScale, unitWorldScale, unitWorldScale);
    const equalScaleShearYRotation = Math.asin(1 / Math.sqrt(3));
    const quarterTurnRadians = Math.PI / 4;
    mesh.rotation.set(0, equalScaleShearYRotation, quarterTurnRadians);
    group.add(mesh);
    spawnNode(currentWorld, mesh, label);

    expect(() =>
      renderLabelFrame(currentWorld, createPerspectiveCamera(), canvasWidth, canvasHeight)
    ).toThrowError(
      new Error("Cannot project a sphere label with non-uniform world scale or shear.")
    );
  });

  test("rejects a sphere label without spherical mesh geometry", () => {
    const currentWorld = createWorld();
    world = currentWorld;
    currentWorld.spawn(
      PersonRef(createPerson("sphere")),
      MeshRef(createMesh()),
      LabelRef(createLabel(40, 20))
    );

    expect(() =>
      renderLabelFrame(currentWorld, createPerspectiveCamera(), canvasWidth, canvasHeight)
    ).toThrowError(new Error("Cannot project a sphere label without spherical mesh geometry."));
  });

  test("rejects a sphere label without a perspective camera", () => {
    const currentWorld = createWorld();
    world = currentWorld;
    const radius = 1;
    const mesh = new Mesh(
      new SphereGeometry(radius, sphereWidthSegments, sphereHeightSegments),
      new MeshBasicMaterial()
    );
    spawnNode(currentWorld, mesh, createLabel(40, 20));
    const camera = new OrthographicCamera(-5, 5, 5, -5, cameraNear, cameraFar);
    camera.position.z = perspectiveCameraDistance;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    expect(() => renderLabelFrame(currentWorld, camera, canvasWidth, canvasHeight)).toThrowError(
      new Error("Cannot project a sphere label without a perspective camera.")
    );
  });

  test("hides a sphere label at the near plane and restores it when clear", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    const radius = 1;
    const mesh = new Mesh(
      new SphereGeometry(radius, sphereWidthSegments, sphereHeightSegments),
      new MeshBasicMaterial()
    );
    spawnNode(world, mesh, label);
    const camera = createPerspectiveCamera();
    camera.near = 0.5;
    camera.updateProjectionMatrix();

    renderLabelFrame(world, camera, canvasWidth, canvasHeight);
    expect(label.style.visibility).toBe("visible");
    const visibleTransform = label.style.transform;

    camera.position.z = 1.5;
    renderLabelFrame(world, camera, canvasWidth, canvasHeight);
    expect(label.style.visibility).toBe("hidden");
    expect(label.style.transform).toBe(visibleTransform);

    camera.position.z = 1.6;
    renderLabelFrame(world, camera, canvasWidth, canvasHeight);
    expect(label.style.visibility).toBe("visible");
    expect(readLabelTransform(label).y).toBeCloseTo(548.19223071);
  });

  test("applies the generated placement after reading the mounted label size", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    spawnNode(world, createMesh(), label);

    renderLabelFrame(world, createPerspectiveCamera(), canvasWidth, canvasHeight);

    const transform = readLabelTransform(label);
    expect(transform.x).toBeCloseTo(400);
    expect(transform.y).toBeCloseTo(383);
    expect(transform.scale).toBeCloseTo(0.75);
    expect(label.style.transform).toContain("translateX(-50%)");
    expect(label.style.visibility).toBe("visible");
  });

  test("fails clearly when projected nodes have no rendering context", () => {
    const currentWorld = createWorld();
    world = currentWorld;
    spawnNode(currentWorld, createMesh(), createLabel(40, 20));

    expect(() => renderLabels(fromKootaWorld(currentWorld))).toThrowError(
      new Error(
        "Cannot render labels without a camera reference and canvas dimensions in the rendering context."
      )
    );
  });

  test.each([
    { name: "zero-width", width: 0, height: 20 },
    { name: "zero-height", width: 40, height: 0 },
  ])("keeps a mounted label hidden for a $name label", ({ width, height }) => {
    world = createWorld();
    const label = createLabel(width, height);
    spawnNode(world, createMesh(), label);

    renderLabelFrame(world, createPerspectiveCamera(), canvasWidth, canvasHeight);

    expect(label.style.visibility).toBe("hidden");
  });

  test("lets an unlabelled nearer node occlude a measured target label", () => {
    world = createWorld();
    const targetLabel = createLabel(40, 20);
    const target = createMesh();
    const nearer = createMesh();
    nearer.position.z = 2;
    spawnNode(world, target, targetLabel);
    spawnNode(world, nearer);

    renderLabelFrame(world, createPerspectiveCamera(), canvasWidth, canvasHeight);

    expect(targetLabel.style.visibility).toBe("hidden");
  });

  test("restores a label on the first clear orbit frame when an offscreen node crosses the near plane", () => {
    const currentWorld = createWorld();
    world = currentWorld;
    const targetLabel = createLabel(measuredLabelWidthPixels, measuredLabelHeightPixels);
    const target = createMesh();
    const nearer = target.clone();
    const occluderZ = 3;
    nearer.position.z = occluderZ;
    const aboveViewport = target.clone();
    const xThatCrossesNearPlaneDuringOrbit = 9;
    const yAboveViewport = 20;
    const offscreenNodePosition = { x: xThatCrossesNearPlaneDuringOrbit, y: yAboveViewport, z: 0 };
    aboveViewport.position.copy(offscreenNodePosition);
    spawnNode(currentWorld, target, targetLabel);
    spawnNode(currentWorld, nearer);
    spawnNode(currentWorld, aboveViewport);

    const camera = createPerspectiveCamera();
    const orbitRadius = 8;
    const clearAngle = Math.PI / 3;
    const visibility = [-clearAngle, 0, clearAngle].map((angle) => {
      camera.position.set(orbitRadius * Math.sin(angle), 0, orbitRadius * Math.cos(angle));
      camera.lookAt(0, 0, 0);
      renderLabelFrame(currentWorld, camera, canvasWidth, canvasHeight);
      return targetLabel.style.visibility;
    });

    expect(visibility).toEqual(["visible", "hidden", "visible"]);
  });

  test.each([
    { plane: "near", partialCentre: [0.5, 0, 4.75], fullyClippedZ: 6.5, labelX: 541, labelY: 368 },
    {
      plane: "far",
      partialCentre: [0.9, 0.9, -2],
      fullyClippedZ: -4.5,
      labelX: 442.5,
      labelY: 278,
    },
  ])(
    "positions a label while its node crosses the $plane plane and hides it once fully clipped",
    ({ partialCentre: [x, y, z], fullyClippedZ, labelX, labelY }) => {
      world = createWorld();
      const label = createLabel(measuredLabelWidthPixels, measuredLabelHeightPixels);
      const mesh = createMesh();
      const narrowNodeScale = { x: 0.2, y: 0.2, z: 1 };
      mesh.scale.copy(narrowNodeScale);
      mesh.position.set(x, y, z);
      spawnNode(world, mesh, label);
      const camera = createPerspectiveCamera();
      const clippingTestFarPlaneDepth = 7;
      camera.near = clippingTestNearPlaneDepth;
      camera.far = clippingTestFarPlaneDepth;
      camera.updateProjectionMatrix();

      renderLabelFrame(world, camera, canvasWidth, canvasHeight);

      expect(label.style.visibility).toBe("visible");
      const transform = readLabelTransform(label);
      expect(transform.x).toBeCloseTo(labelX);
      expect(transform.y).toBeCloseTo(labelY);

      mesh.position.z = fullyClippedZ;
      renderLabelFrame(world, camera, canvasWidth, canvasHeight);

      expect(label.style.visibility).toBe("hidden");
    }
  );

  test.each([
    { centre: "in front of the camera", nodeZ: 4.75 },
    { centre: "at the camera", nodeZ: 5 },
    { centre: "behind the camera", nodeZ: 5.25 },
  ])("limits the label scale to its near-plane size with the centre $centre", ({ nodeZ }) => {
    world = createWorld();
    const label = createLabel(measuredLabelWidthPixels, measuredLabelHeightPixels);
    const mesh = createMesh();
    mesh.scale.z = clippingTestNodeDepthScale;
    mesh.position.z = nodeZ;
    spawnNode(world, mesh, label);
    const camera = createPerspectiveCamera();
    camera.near = clippingTestNearPlaneDepth;
    camera.updateProjectionMatrix();

    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    expect(label.style.visibility).toBe("visible");
    expect(readLabelTransform(label).scale).toBeCloseTo(3.75);
  });

  test("lets a partially clipped node occlude labels even when its centre is behind the camera", () => {
    world = createWorld();
    const label = createLabel(measuredLabelWidthPixels, measuredLabelHeightPixels);
    const nearer = createMesh();
    const partiallyClippedOccluderZ = 5.25;
    const fullyClippedOccluderZ = 6;
    nearer.scale.z = clippingTestNodeDepthScale;
    nearer.position.z = partiallyClippedOccluderZ;
    spawnNode(world, createMesh(), label);
    spawnNode(world, nearer);
    const camera = createPerspectiveCamera();
    camera.near = clippingTestNearPlaneDepth;
    camera.updateProjectionMatrix();

    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    expect(label.style.visibility).toBe("hidden");

    nearer.position.z = fullyClippedOccluderZ;
    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    expect(label.style.visibility).toBe("visible");
  });

  test("lets the nearer of two near-clipped nodes occlude a farther label", () => {
    world = createWorld();
    const label = createLabel(measuredLabelWidthPixels, measuredLabelHeightPixels);
    const target = createMesh();
    const nearer = createMesh();
    target.scale.z = clippingTestNodeDepthScale;
    nearer.scale.z = clippingTestNodeDepthScale;
    target.position.z = 5.1;
    nearer.position.z = 5.3;
    spawnNode(world, target, label);
    spawnNode(world, nearer);
    const camera = createPerspectiveCamera();
    camera.near = clippingTestNearPlaneDepth;
    camera.updateProjectionMatrix();

    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    expect(label.style.visibility).toBe("hidden");
  });

  test("rendering labels in one world does not affect another", () => {
    const firstWorld = createWorld();
    const secondWorld = createWorld();
    try {
      const firstLabel = createLabel(40, 20);
      const secondLabel = createLabel(40, 20);
      spawnNode(firstWorld, createMesh(), firstLabel);
      spawnNode(secondWorld, createMesh(), secondLabel);

      renderLabelFrame(firstWorld, createPerspectiveCamera(), canvasWidth, canvasHeight);

      expect(firstLabel.style.visibility).toBe("visible");
      expect(secondLabel.style.visibility).toBe("hidden");
    } finally {
      firstWorld.destroy();
      secondWorld.destroy();
    }
  });

  test("hides a mounted label when its entity becomes hidden", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    const entity = spawnNode(world, createMesh(), label);
    const camera = createPerspectiveCamera();

    renderLabelFrame(world, camera, canvasWidth, canvasHeight);
    expect(label.style.visibility).toBe("visible");

    entity.add(Hidden);
    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    expect(label.style.visibility).toBe("hidden");
  });

  test("hides a mounted label when its person reference is removed", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    const entity = spawnNode(world, createMesh(), label);
    const camera = createPerspectiveCamera();

    renderLabelFrame(world, camera, canvasWidth, canvasHeight);
    entity.remove(PersonRef);
    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    expect(label.style.visibility).toBe("hidden");
  });

  test("hides a mounted label when its mesh reference is removed", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    const entity = spawnNode(world, createMesh(), label);
    const camera = createPerspectiveCamera();

    renderLabelFrame(world, camera, canvasWidth, canvasHeight);
    entity.remove(MeshRef);
    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    expect(label.style.visibility).toBe("hidden");
  });

  test("uses the oblique perspective projection for the DOM transform", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    const mesh = new Mesh(
      new BoxGeometry(nodeSideLength, nodeSideLength, nodeSideLength),
      new MeshBasicMaterial()
    );
    mesh.position.x = 1;
    spawnNode(world, mesh, label);
    const camera = new PerspectiveCamera(
      verticalFieldOfViewDegrees,
      aspectRatio,
      cameraNear,
      cameraFar
    );
    camera.position.set(4, 3, 9);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    const transform = readLabelTransform(label);
    expect(transform.x).toBeCloseTo(467.869, 2);
    expect(transform.y).toBeCloseTo(402.131, 2);
    // CSS serialization can round to six significant digits (six decimals here).
    expect(transform.scale).toBeCloseTo(0.7271221135, 6);
  });

  test("reprojects and rescales a label across perspective zoom frames", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    const mesh = new Mesh(
      new BoxGeometry(nodeSideLength, nodeSideLength, nodeSideLength),
      new MeshBasicMaterial()
    );
    spawnNode(world, mesh, label);
    const camera = createPerspectiveCamera();

    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    const firstFrameTransform = readLabelTransform(label);
    expect(firstFrameTransform.x).toBeCloseTo(400);
    expect(firstFrameTransform.y).toBeCloseTo(383);
    expect(firstFrameTransform.scale).toBeCloseTo(0.75);

    camera.zoom = doubledCameraZoom;
    camera.updateProjectionMatrix();
    renderLabelFrame(world, camera, canvasWidth, canvasHeight);

    const zoomedTransform = readLabelTransform(label);
    expect(zoomedTransform.x).toBeCloseTo(400);
    expect(zoomedTransform.y).toBeCloseTo(458);
    expect(zoomedTransform.scale).toBeCloseTo(1.5);
  });

  test("generated Runner renders labels after mesh positions are synchronized", () => {
    world = createWorld();
    const label = createLabel(40, 20);
    const mesh = new Mesh(
      new BoxGeometry(nodeSideLength, nodeSideLength, nodeSideLength),
      new MeshStandardMaterial()
    );
    const node = world.spawn(
      PersonRef(createPerson("cube")),
      MeshRef(mesh),
      Position({ x: 0, y: 0, z: 0 }),
      LabelRef(label)
    );
    const camera = createPerspectiveCamera();
    syncRenderingContext(world, camera, canvasWidth, canvasHeight);
    spawnControls(fromKootaWorld(world));

    runGeneratedSystems(fromKootaWorld(world), 0);
    const initialTransform = readLabelTransform(label);

    node.set(Position, { x: 2, y: 0, z: 0 });
    runGeneratedSystems(fromKootaWorld(world), 0);
    const movedTransform = readLabelTransform(label);

    expect(movedTransform.x).toBeGreaterThan(initialTransform.x);
    expect(movedTransform.x).not.toBe(initialTransform.x);
  });
});
