import { Box3, Camera, Matrix4, Object3D, Vector3, Vector4 } from "three";
import { ProjectedNodeBounds } from "../generated/ViewModel/LabelPlacement";

/**
 * The projected on-screen anchor of the selected node, in canvas pixels. It is
 * reprojected only when the selection, camera, or canvas changes, so an animating
 * selected node leaves the anchor behind — see the accepted gaps in
 * `specs/names-and-detail-overlay.md`.
 */
export type OverlayAnchor = {
  /** Projected screen-space bounds of the node in canvas pixels. */
  bounds: ProjectedNodeBounds;
  /** Canvas width in pixels. */
  canvasWidth: number;
  /** Canvas height in pixels. */
  canvasHeight: number;
};

/**
 * Converts a point in normalized device coordinates (NDC) to canvas pixels.
 *
 * The horizontal and vertical NDC axes span -1..1. The y axis is flipped
 * because canvas pixels grow downward from the top edge.
 */
function ndcToScreen(
  v: { x: number; y: number },
  width: number,
  height: number
): { x: number; y: number } {
  // One over the -1..1 span, then a shift of half a unit to move the origin from the
  // centre to the edge. Equal by coincidence: the NDC span is twice the unit range.
  const NDC_TO_UNIT_SCALE = 0.5;
  const NDC_TO_UNIT_OFFSET = 0.5;

  return {
    x: (v.x * NDC_TO_UNIT_SCALE + NDC_TO_UNIT_OFFSET) * width,
    y: (-v.y * NDC_TO_UNIT_SCALE + NDC_TO_UNIT_OFFSET) * height,
  };
}

const boxEdges = [
  [0, 1],
  [0, 2],
  [0, 4],
  [1, 3],
  [1, 5],
  [2, 3],
  [2, 6],
  [3, 7],
  [4, 5],
  [4, 6],
  [5, 7],
  [6, 7],
] as const;

const nearNdcDepth = -1;
const farNdcDepth = 1;

type NodeProjection = {
  bounds: ProjectedNodeBounds;
  viewSpaceDepth: number;
};

function readBoxClipCorners(object: Object3D, camera: Camera): Vector4[] {
  const UPDATE_PARENTS = true;
  const UPDATE_CHILDREN = false;
  // Three.js names these positionally; the call reads as (updateParents, updateChildren).
  object.updateWorldMatrix(UPDATE_PARENTS, UPDATE_CHILDREN);
  camera.updateMatrixWorld();
  const box = new Box3().setFromObject(object);
  if (box.isEmpty()) return [];

  const worldToClip = new Matrix4().multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse
  );
  const corners = [
    new Vector4(box.min.x, box.min.y, box.min.z),
    new Vector4(box.min.x, box.min.y, box.max.z),
    new Vector4(box.min.x, box.max.y, box.min.z),
    new Vector4(box.min.x, box.max.y, box.max.z),
    new Vector4(box.max.x, box.min.y, box.min.z),
    new Vector4(box.max.x, box.min.y, box.max.z),
    new Vector4(box.max.x, box.max.y, box.min.z),
    new Vector4(box.max.x, box.max.y, box.max.z),
  ];
  for (const corner of corners) corner.applyMatrix4(worldToClip);
  return corners;
}

function addDepthPlaneIntersections(
  corners: Vector4[],
  planeNdcDepth: number,
  clippedCorners: Vector4[]
): void {
  for (const [startIndex, endIndex] of boxEdges) {
    const start = corners[startIndex];
    const end = corners[endIndex];
    const startDistance = start.z - planeNdcDepth * start.w;
    const endDistance = end.z - planeNdcDepth * end.w;
    const startBelowPlane = startDistance < 0;
    const endBelowPlane = endDistance < 0;
    if (startBelowPlane === endBelowPlane) continue;
    const fraction = startDistance / (startDistance - endDistance);
    clippedCorners.push(new Vector4().lerpVectors(start, end, fraction));
  }
}

/** Clips to the WebGL depth range before division by w, which would reflect points behind the camera. */
function clipBoxDepth(corners: Vector4[]): Vector4[] {
  const clippedCorners: Vector4[] = [];
  let beforeNearPlane = 0;
  let beyondFarPlane = 0;
  for (const corner of corners) {
    const tooNear = corner.z < nearNdcDepth * corner.w;
    const tooFar = corner.z > farNdcDepth * corner.w;
    if (tooNear) beforeNearPlane++;
    if (tooFar) beyondFarPlane++;
    if (!tooNear && !tooFar) clippedCorners.push(corner);
  }
  if (beforeNearPlane === corners.length || beyondFarPlane === corners.length) return [];

  // Clipping an edge can create an extremum that was not at a corner.
  if (beforeNearPlane > 0) addDepthPlaneIntersections(corners, nearNdcDepth, clippedCorners);
  if (beyondFarPlane > 0) addDepthPlaneIntersections(corners, farNdcDepth, clippedCorners);
  return clippedCorners;
}

function projectCorners(
  corners: Vector4[],
  canvasWidth: number,
  canvasHeight: number
): ProjectedNodeBounds {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const point of corners) {
    const x = point.x / point.w;
    const y = point.y / point.w;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }

  const topLeft = ndcToScreen({ x: minX, y: maxY }, canvasWidth, canvasHeight);
  const bottomRight = ndcToScreen({ x: maxX, y: minY }, canvasWidth, canvasHeight);
  return new ProjectedNodeBounds(topLeft.x, bottomRight.x, topLeft.y, bottomRight.y);
}

/** Projects the depth-clipped node, or returns no projection if it is fully clipped. */
export function projectNode(
  object: Object3D,
  camera: Camera,
  canvasWidth: number,
  canvasHeight: number
): NodeProjection | undefined {
  const corners = clipBoxDepth(readBoxClipCorners(object, camera));
  if (corners.length === 0) return undefined;
  const nearDepth = -new Vector3(0, 0, nearNdcDepth).applyMatrix4(camera.projectionMatrixInverse).z;
  return {
    bounds: projectCorners(corners, canvasWidth, canvasHeight),
    viewSpaceDepth: Math.max(nearDepth, readRawViewSpaceDepth(object, camera)),
  };
}

function readRawViewSpaceDepth(object: Object3D, camera: Camera): number {
  const viewSpaceCenter = new Vector3();
  object.getWorldPosition(viewSpaceCenter);
  viewSpaceCenter.applyMatrix4(camera.matrixWorldInverse);
  // Front-facing points have negative camera-space z; positive z is behind the camera.
  return -viewSpaceCenter.z;
}

export function readPixelsPerWorldUnit(
  viewSpaceDepth: number,
  camera: Camera,
  canvasHeight: number
): number {
  // The projection maps normalized device coordinates (NDC) across a full span.
  // Three.js stores Matrix4 elements in column-major order; zero-based index 5
  // is the row 1/column 1 vertical perspective scale (zoom / tan(fov / 2)).
  // See https://threejs.org/docs/#api/en/cameras/PerspectiveCamera.
  const verticalPerspectiveScaleIndex = 5;
  const verticalPerspectiveScale = camera.projectionMatrix.elements[verticalPerspectiveScaleIndex];
  const fullNdcSpan = 2;
  return (canvasHeight * verticalPerspectiveScale) / (fullNdcSpan * viewSpaceDepth);
}

/** Uses the full box to anchor a detail card to a node selected in the viewport. */
export function projectAnchor(
  object: Object3D,
  camera: Camera,
  canvasWidth: number,
  canvasHeight: number
): OverlayAnchor {
  const bounds = projectCorners(readBoxClipCorners(object, camera), canvasWidth, canvasHeight);
  return { bounds, canvasWidth, canvasHeight };
}
