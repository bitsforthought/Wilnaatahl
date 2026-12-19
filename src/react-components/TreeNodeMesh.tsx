import React from "react";
import { useThree } from "@react-three/fiber";
import { Entity } from "koota";
import { useActions, useTrait } from "koota/react";
import { eventActions, NodeLabel, PersonRef, Size, useMeshRef } from "../ecs";
import { nodeLabelText } from "../i18n/format";
import { useLocale } from "../i18n/hooks";
import { useCanvasNodeLabel } from "./useCanvasNodeLabel";

export function TreeNodeMesh({ entity }: { entity: Entity }) {
  // HuwilpGroup guarantees that the traits are present.
  const person = useTrait(entity, PersonRef)!;
  const size = useTrait(entity, Size)!;
  // The presentation-neutral label view is built by the F# side and carried on the
  // NodeLabel trait; this component formats its dates (via Intl) and composes the
  // multi-line text for the active locale, so a locale change re-composes it.
  const labelView = useTrait(entity, NodeLabel);
  const locale = useLocale();
  const labelHost = useThree((state) =>
    state.events.connected instanceof HTMLElement ? state.events.connected : undefined
  );
  const ref = useMeshRef(entity);
  useCanvasNodeLabel(labelHost, entity, person.Id, nodeLabelText(labelView, locale));

  const { handleMeshClick } = useActions(eventActions);

  return (
    <mesh onClick={handleMeshClick(entity)} castShadow receiveShadow ref={ref}>
      {person.Shape === "cube" ? (
        <boxGeometry args={[size.x, size.y, size.z]} />
      ) : (
        <sphereGeometry args={[Math.min(size.x, size.y, size.z), 16, 16]} />
      )}
      <meshStandardMaterial
        color={"#888888"} // Neutral placeholder; Paint system will overwrite per-Wilp on first frame.
        metalness={0.3} // Slight metallic effect
        roughness={0.3} // Moderate roughness for better light scattering
      />
    </mesh>
  );
}
