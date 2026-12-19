import { createElement, type ReactNode } from "react";
import type { World } from "koota";
import { WorldProvider } from "koota/react";

export function worldWrapper(world: World) {
  return function WorldWrapper({ children }: { children?: ReactNode }) {
    return createElement(WorldProvider, { world, children });
  };
}
