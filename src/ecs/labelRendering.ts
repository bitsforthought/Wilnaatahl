import { Not, type Entity, type World } from "koota";
import {
  Mesh,
  PerspectiveCamera,
  SphereGeometry,
  Vector3,
  type Camera,
  type Object3D,
} from "three";
import {
  LabelLayout,
  LabelPlacementModule_layoutLabel,
  LabelPlacementModule_layoutSphereLabel,
  LabelSize,
  ProjectedNode,
  SphereProjection,
} from "../generated/ViewModel/LabelPlacement";
import type { Person } from "../generated/Model";
import { unwrap } from "../generated/fable-library/Option";
import { projectNode, readPixelsPerWorldUnit } from "../react-components/anchor";
import { IWorld, toKootaWorld } from "./koota/kootaWrapper";
import {
  CameraRef,
  Hidden,
  LabelRef,
  MeshRef,
  PersonRef,
  WorldCanvasDimensions,
  type CanvasDimensions,
} from "./traits";

type RenderingContext = {
  camera: Camera;
  dimensions: CanvasDimensions;
};

type LabelRenderingFrame = RenderingContext & {
  projectedNodes: Map<Entity, ProjectedNode>;
};

const worldMatrixIndices = {
  xAxisX: 0,
  xAxisY: 1,
  xAxisZ: 2,
  yAxisX: 4,
  yAxisY: 5,
  yAxisZ: 6,
  zAxisX: 8,
  zAxisY: 9,
  zAxisZ: 10,
} as const;

function readRenderingContext(world: World): RenderingContext {
  const cameraEntity = world.query(CameraRef)[0];
  const camera = cameraEntity?.get(CameraRef);
  const dimensions = world.get(WorldCanvasDimensions);

  if (!camera || !dimensions) {
    throw new Error(
      "Cannot render labels without a camera reference and canvas dimensions in the rendering context."
    );
  }

  return { camera, dimensions };
}

function readLabelSize(element: HTMLElement | null | undefined): LabelSize | undefined {
  if (!element) return undefined;

  const width = element.offsetWidth;
  const height = element.offsetHeight;
  const hasUsableSize =
    Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;

  return hasUsableSize ? new LabelSize(width, height) : undefined;
}

function readProjectedNode(
  mesh: Object3D,
  element: HTMLElement | null | undefined,
  camera: Camera,
  dimensions: CanvasDimensions
): ProjectedNode | undefined {
  const projection = projectNode(mesh, camera, dimensions.Width, dimensions.Height);
  if (!projection) return undefined;
  return new ProjectedNode(
    projection.bounds,
    projection.viewSpaceDepth,
    projection.occlusionDepth,
    readPixelsPerWorldUnit(projection.viewSpaceDepth, camera, dimensions.Height),
    readLabelSize(element)
  );
}

function readSphereProjection(
  mesh: Mesh,
  camera: PerspectiveCamera,
  dimensions: CanvasDimensions
): SphereProjection | undefined {
  if (!(mesh.geometry instanceof SphereGeometry)) {
    throw new Error("Cannot project a sphere label without spherical mesh geometry.");
  }

  const matrix = mesh.matrixWorld.elements;
  const xAxisX = matrix[worldMatrixIndices.xAxisX];
  const xAxisY = matrix[worldMatrixIndices.xAxisY];
  const xAxisZ = matrix[worldMatrixIndices.xAxisZ];
  const yAxisX = matrix[worldMatrixIndices.yAxisX];
  const yAxisY = matrix[worldMatrixIndices.yAxisY];
  const yAxisZ = matrix[worldMatrixIndices.yAxisZ];
  const zAxisX = matrix[worldMatrixIndices.zAxisX];
  const zAxisY = matrix[worldMatrixIndices.zAxisY];
  const zAxisZ = matrix[worldMatrixIndices.zAxisZ];
  const scaleX = Math.hypot(xAxisX, xAxisY, xAxisZ);
  const scaleY = Math.hypot(yAxisX, yAxisY, yAxisZ);
  const scaleZ = Math.hypot(zAxisX, zAxisY, zAxisZ);
  const largestScale = Math.max(scaleX, scaleY, scaleZ);
  const relativeScaleTolerance = 1e-9;
  const tolerance = largestScale * relativeScaleTolerance;
  const xyDot = xAxisX * yAxisX + xAxisY * yAxisY + xAxisZ * yAxisZ;
  const xzDot = xAxisX * zAxisX + xAxisY * zAxisY + xAxisZ * zAxisZ;
  const yzDot = yAxisX * zAxisX + yAxisY * zAxisY + yAxisZ * zAxisZ;
  const orthogonalityTolerance = largestScale * tolerance;
  const hasZeroOrNonFiniteWorldScale =
    scaleX === 0 ||
    scaleY === 0 ||
    scaleZ === 0 ||
    !Number.isFinite(scaleX) ||
    !Number.isFinite(scaleY) ||
    !Number.isFinite(scaleZ);
  if (hasZeroOrNonFiniteWorldScale) return undefined;

  // Equal-length orthogonal columns preserve a sphere; unequal or non-orthogonal columns do not.
  if (
    Math.abs(scaleX - scaleY) > tolerance ||
    Math.abs(scaleX - scaleZ) > tolerance ||
    Math.abs(xyDot) > orthogonalityTolerance ||
    Math.abs(xzDot) > orthogonalityTolerance ||
    Math.abs(yzDot) > orthogonalityTolerance
  ) {
    throw new Error("Cannot project a sphere label with non-uniform world scale or shear.");
  }

  const centre = mesh.getWorldPosition(new Vector3()).applyMatrix4(camera.matrixWorldInverse);
  const verticalPerspectiveScaleIndex = 5;
  const verticalProjectionOffsetIndex = 9;
  const verticalPerspectiveScale = camera.projectionMatrix.elements[verticalPerspectiveScaleIndex];
  const verticalProjectionOffset = camera.projectionMatrix.elements[verticalProjectionOffsetIndex];
  const halfCanvasHeight = dimensions.Height / 2;
  // On the camera axis, normalized device coordinate Y is -verticalProjectionOffset;
  // CSS Y is down-positive, giving halfCanvasHeight * (1 + verticalProjectionOffset).
  return new SphereProjection(
    centre.y,
    mesh.geometry.parameters.radius * scaleX,
    camera.near,
    halfCanvasHeight * verticalPerspectiveScale,
    halfCanvasHeight * (1 + verticalProjectionOffset)
  );
}

function applyLabelLayout(element: HTMLElement, layout: LabelLayout): void {
  // Translate by half the label width to centre it on the anchor; the top-centre
  // origin keeps that anchor fixed while the label scales.
  element.style.transform = `translate3d(${layout.Placement.X}px, ${layout.Placement.Y}px, 0px) translateX(-50%) scale(${layout.Placement.Scale})`;
  element.style.visibility = layout.Visible ? "visible" : "hidden";
}

function hideStaleLabel([element]: [HTMLElement | null | undefined], entity: Entity): void {
  if (element && (entity.has(Hidden) || !entity.has(PersonRef) || !entity.has(MeshRef))) {
    element.style.visibility = "hidden";
  }
}

function readProjectedNodeForQuery(
  frame: LabelRenderingFrame,
  [mesh]: [Mesh],
  entity: Entity
): void {
  const projectedNode = readProjectedNode(
    mesh,
    entity.get(LabelRef),
    frame.camera,
    frame.dimensions
  );
  if (projectedNode) {
    frame.projectedNodes.set(entity, projectedNode);
  }
}

function layoutLabelForQuery(
  frame: LabelRenderingFrame,
  [person, mesh]: [Person, Mesh],
  entity: Entity
): void {
  const element = entity.get(LabelRef);
  if (!element) return;

  const projectedNode = frame.projectedNodes.get(entity);
  if (!projectedNode) {
    element.style.visibility = "hidden";
    return;
  }
  let layout: LabelLayout | undefined;
  if (person.Shape === "sphere") {
    if (!(frame.camera instanceof PerspectiveCamera)) {
      throw new Error("Cannot project a sphere label without a perspective camera.");
    }
    const sphereProjection = readSphereProjection(mesh, frame.camera, frame.dimensions);
    if (!sphereProjection) {
      element.style.visibility = "hidden";
      return;
    }
    layout = unwrap(
      LabelPlacementModule_layoutSphereLabel(
        frame.projectedNodes.values(),
        projectedNode,
        sphereProjection
      )
    );
  } else {
    layout = LabelPlacementModule_layoutLabel(frame.projectedNodes.values(), projectedNode);
  }
  if (!layout) {
    element.style.visibility = "hidden";
    return;
  }
  applyLabelLayout(element, layout);
}

export function renderLabels(world: IWorld): IWorld {
  const kootaWorld = toKootaWorld(world);
  const query = kootaWorld.query(PersonRef, MeshRef, Not(Hidden));
  if (query.length === 0) {
    kootaWorld.query(LabelRef).readEach(hideStaleLabel);
    return world;
  }

  const frame: LabelRenderingFrame = {
    ...readRenderingContext(kootaWorld),
    projectedNodes: new Map(),
  };
  query.select(MeshRef).readEach(readProjectedNodeForQuery.bind(undefined, frame));
  query.select(PersonRef, MeshRef).readEach(layoutLabelForQuery.bind(undefined, frame));
  kootaWorld.query(LabelRef).readEach(hideStaleLabel);
  return world;
}
