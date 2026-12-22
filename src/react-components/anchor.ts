import { Box3, Matrix4, Object3D, Vector3, Vector4 } from "three";
import type { Camera, PerspectiveCamera } from "three";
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
 * Perspective division gives the same normalized device coordinates as Three.js
 * `Vector3.project(camera)`: the WebGL view volume maps to a cube spanning
 * -1..1 on every axis, with the origin at the centre of the viewport.
 * Screen pixels instead run 0..width from the left and 0..height from the *top*.
 * Each axis is rescaled from -1..1 to 0..1 and multiplied by the canvas
 * dimension. The y term is negated first because NDC's y grows upward while the
 * screen's grows downward.
 *
 * See https://threejs.org/docs/#api/en/math/Vector3.project and
 * https://learnopengl.com/Getting-started/Coordinate-Systems for background.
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

/**
 * The inverse camera transform maps world to view space, then the projection
 * matrix maps view to homogeneous clip space. Keep `w` so edges can be clipped
 * before perspective division. Carry all eight corners: projecting only
 * `box.min` and `box.max` can miss extrema after the camera rotates.
 */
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

/**
 * Each index refers to a corner in `readBoxClipCorners`, in min/max order
 * with Z varying fastest, then Y, then X. For example, [0, 1] changes only Z,
 * [0, 2] only Y, and [0, 4] only X. All edges change exactly one axis.
 */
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

/**
 * The clip-space plane is `z = planeNdcDepth * w`, before any division.
 * Subtracting its right side gives a signed plane value that changes linearly
 * along an edge. Opposite sides bracket a crossing; solving for the zero gives
 * the fraction of the edge from the start to that crossing.
 */
function findDepthPlaneIntersections(corners: Vector4[], planeNdcDepth: number): Vector4[] {
  const intersections: Vector4[] = [];
  for (const [startCorner, endCorner] of boxEdges) {
    const start = corners[startCorner];
    const end = corners[endCorner];
    const startPlaneValue = start.z - planeNdcDepth * start.w;
    const endPlaneValue = end.z - planeNdcDepth * end.w;
    const startBelowPlane = startPlaneValue < 0;
    const endBelowPlane = endPlaneValue < 0;
    if (startBelowPlane === endBelowPlane) continue;
    const fraction = startPlaneValue / (startPlaneValue - endPlaneValue);
    intersections.push(new Vector4().lerpVectors(start, end, fraction));
  }
  return intersections;
}

const nearNdcDepth = -1;
const farNdcDepth = 1;

/**
 * Keep box vertices inside the WebGL depth range and replace the cut ends of
 * crossing edges with their intersections, which can define the screen bounds.
 * Clip before dividing by `w`: perspective division can reflect points behind
 * the camera across the screen.
 */
function clipBoxDepth(corners: Vector4[]): Vector4[] {
  const retainedVertices: Vector4[] = [];
  let beforeNearPlane = 0;
  let beyondFarPlane = 0;
  for (const corner of corners) {
    const tooNear = corner.z < nearNdcDepth * corner.w;
    const tooFar = corner.z > farNdcDepth * corner.w;
    if (tooNear) beforeNearPlane++;
    if (tooFar) beyondFarPlane++;
    if (!tooNear && !tooFar) retainedVertices.push(corner);
  }
  if (beforeNearPlane === corners.length || beyondFarPlane === corners.length) return [];

  if (beforeNearPlane > 0)
    retainedVertices.push(...findDepthPlaneIntersections(corners, nearNdcDepth));
  if (beyondFarPlane > 0)
    retainedVertices.push(...findDepthPlaneIntersections(corners, farNdcDepth));
  return retainedVertices;
}

/**
 * Take the extrema after perspective division, then convert just those extrema
 * to pixels. The conversion is monotone on each axis; the largest NDC y
 * becomes the top edge because canvas y increases downward.
 */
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

type NodeProjection = {
  bounds: ProjectedNodeBounds;
  viewSpaceDepth: number;
  occlusionDepth: number;
};

/**
 * Return projected bounds in canvas pixels, or no projection if the box misses
 * the camera's depth range. Occlusion depth uses the object's transform origin,
 * not the bounding-box centre; view-space depth is clamped to the near plane
 * for perspective scaling.
 */
export function projectNode(
  object: Object3D,
  camera: Camera,
  canvasWidth: number,
  canvasHeight: number
): NodeProjection | undefined {
  const retainedVertices = clipBoxDepth(readBoxClipCorners(object, camera));
  if (retainedVertices.length === 0) return undefined;
  // Undo the camera projection at the near plane to recover its view-space
  // distance. The camera looks along negative z, so negate z to get depth.
  const nearDepth = -new Vector3(0, 0, nearNdcDepth).applyMatrix4(camera.projectionMatrixInverse).z;
  const occlusionDepth = readRawViewSpaceDepth(object, camera);
  return {
    bounds: projectCorners(retainedVertices, canvasWidth, canvasHeight),
    viewSpaceDepth: Math.max(nearDepth, occlusionDepth),
    occlusionDepth,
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
  camera: PerspectiveCamera,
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

/**
 * Projects the full world-space box into canvas pixels. The bounds consider
 * all eight corners, even those outside the camera's depth range, so the
 * anchor describes the full projection rather than just the visible portion.
 */
export function projectAnchor(
  object: Object3D,
  camera: Camera,
  canvasWidth: number,
  canvasHeight: number
): OverlayAnchor {
  const bounds = projectCorners(readBoxClipCorners(object, camera), canvasWidth, canvasHeight);
  return { bounds, canvasWidth, canvasHeight };
}
