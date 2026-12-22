import React, { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { useActions, useHas, useWorld } from "koota/react";
import { PerspectiveCamera } from "three";
import { FamilyGraph_FamilyGraph as FamilyGraph } from "../generated/Model";
import { Locale } from "../generated/ViewModel/Localization";
import { Transform_toJson } from "../generated/Persistence/Transform";
import Toolbar from "./Toolbar";
import TreeScene from "./TreeScene";
import { DetailOverlay } from "./DetailOverlay";
import type { OverlayAnchor } from "./anchor";
import { downloadJson, firstSelectedFile } from "./download";
import {
  CurrentLocale,
  eventActions,
  OpenFileRequested,
  SaveRequested,
  worldActions,
} from "../ecs";

const cameraFieldOfViewDegrees = 50;
const cameraAspectRatio = 1;
const cameraNearPlane = 0.1;
const cameraFarPlane = 1000;
const cameraInitialDistance = 8;

// Suggested filename for the downloaded JSON. The graph carries no Wilp name to
// derive one from, so this is a static default.
const SAVE_FILENAME = "wilnaatahl.json";

// Extension and MIME are both listed because mobile pickers are inconsistent
// about MIME types.
const FILE_ACCEPT = ".json,application/json";

interface VisualizerProps {
  /** The family graph to render into the current World. */
  graph: FamilyGraph;
  /** The active UI locale, mirrored onto the World for the in-scene consumers. */
  locale: Locale;
  /** Called with the file the user picks via the hidden file input. */
  onFileSelected: (file: File) => void;
}

/**
 * Renders one family graph as an interactive 3D scene with a toolbar, operating
 * on the World provided by context. On mount it spawns the controls and scene
 * into that World; teardown happens when App destroys the World, so there is no
 * per-entity cleanup here.
 *
 * The Open and Save toolbar buttons are ECS `Button` entities whose clicks a F#
 * system turns into `OpenFileRequested` / `SaveRequested` World signals; this
 * component is the bridge that fulfils those signals with browser IO (the OS
 * file picker and a Blob download) and clears them once consumed.
 */
export default function Visualizer({ graph, locale, onFileSelected }: VisualizerProps) {
  const world = useWorld();
  const { layoutNodes, spawnControls, spawnScene } = useActions(worldActions);
  const { handlePointerMissed } = useActions(eventActions);
  const inputRef = useRef<HTMLInputElement>(null);
  const spawned = useRef(false);
  const [camera] = useState(() => {
    const camera = new PerspectiveCamera(
      cameraFieldOfViewDegrees,
      cameraAspectRatio,
      cameraNearPlane,
      cameraFarPlane
    );
    camera.position.z = cameraInitialDistance;
    return camera;
  });

  // The projected on-screen anchor of the selected node's detail overlay,
  // computed inside the Canvas by TreeScene and consumed by the DOM-level
  // DetailOverlay. `null` whenever no overlay should show.
  const [overlayAnchor, setOverlayAnchor] = useState<OverlayAnchor | null>(null);

  // Spawn once into the current World. A ref guard keeps this idempotent under
  // StrictMode's development effect double-invocation (each World gets its own
  // Visualizer instance via the keyed provider, so the guard is per-World).
  useEffect(() => {
    if (spawned.current) return;
    spawned.current = true;
    spawnControls();
    spawnScene(graph);
    layoutNodes(graph);
  }, [graph, layoutNodes, spawnControls, spawnScene]);

  // Mirror the app-level locale onto the World so in-scene consumers read it reactively
  // through the CurrentLocale trait: React context does not cross the r3f Canvas boundary,
  // but Koota world state does. Adds the trait in case the F# seed has not run yet.
  useEffect(() => {
    if (!world.has(CurrentLocale)) world.add(CurrentLocale);
    world.set(CurrentLocale, locale);
  }, [world, locale]);

  // Fulfil an Open request by opening the OS file picker. Cleared immediately so
  // a later Open re-triggers even if the picker was cancelled.
  const openRequested = useHas(world, OpenFileRequested);
  useEffect(() => {
    if (!openRequested) return;
    world.remove(OpenFileRequested);
    inputRef.current?.click();
  }, [openRequested, world]);

  // Fulfil a Save request by serializing the current graph and downloading it.
  const saveRequested = useHas(world, SaveRequested);
  useEffect(() => {
    if (!saveRequested) return;
    world.remove(SaveRequested);
    downloadJson(Transform_toJson(graph), SAVE_FILENAME);
  }, [saveRequested, world, graph]);

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = firstSelectedFile(e.target);
    if (file) onFileSelected(file);
  };

  return (
    <div
      className="w-full h-screen"
      style={{
        width: "100vw",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept={FILE_ACCEPT}
        onChange={onInputChange}
        style={{ display: "none" }}
      />
      <Toolbar />
      <div style={{ flex: 1, width: "100%", height: "100%", position: "relative" }}>
        {/* Isolate the canvas and node labels so the detail overlay always renders above them. */}
        <div style={{ position: "absolute", inset: 0, zIndex: 0 }}>
          <Canvas camera={camera} shadows onPointerMissed={handlePointerMissed}>
            <TreeScene camera={camera} onOverlayAnchor={setOverlayAnchor} />
          </Canvas>
        </div>
        {/* Dismissing the overlay is a deselection, and raising a pointer-missed event is how
            the scene says "the user clicked the background" — the selection system already clears the
            selection on it, so the close button reuses it rather than adding a second path. */}
        <DetailOverlay graph={graph} anchor={overlayAnchor} onDismiss={handlePointerMissed} />
      </div>
    </div>
  );
}
