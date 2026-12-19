import { useLayoutEffect } from "react";
import type { Entity } from "koota";
import { useLabelRef } from "../ecs";

/** Attach plain label text without opening a nested React root during Strict Mode replay. */
export function useCanvasNodeLabel(
  host: HTMLElement | undefined,
  entity: Entity,
  personId: number,
  text: string
): void {
  const setLabelRef = useLabelRef(entity);

  useLayoutEffect(() => {
    if (!host || !text) return;

    const label = host.ownerDocument.createElement("div");
    label.className = "node-label";
    label.dataset.personId = String(personId);
    label.textContent = text;
    host.appendChild(label);
    setLabelRef(label);

    return () => {
      setLabelRef(null);
      label.remove();
    };
  }, [host, personId, setLabelRef, text]);
}
