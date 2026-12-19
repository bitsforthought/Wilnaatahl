// @vitest-environment jsdom

import { cleanup, renderHook } from "@testing-library/react";
import { createWorld, type World } from "koota";
import { afterEach, beforeEach, expect, test } from "vitest";
import { LabelRef } from "../../../src/ecs";
import { useCanvasNodeLabel } from "../../../src/react-components/useCanvasNodeLabel";
import { worldWrapper } from "../worldWrapper";

let world: World;

beforeEach(() => {
  world = createWorld();
});

afterEach(() => {
  cleanup();
  world.destroy();
});

test("Strict Mode replay leaves one label and unmount removes it", () => {
  const host = document.createElement("div");
  const entity = world.spawn();
  const personId = 101;
  const text = "Ada North\nAda's title";
  const view = renderHook(() => useCanvasNodeLabel(host, entity, personId, text), {
    wrapper: worldWrapper(world),
    reactStrictMode: true,
  });

  expect(host.childElementCount).toBe(1);
  expect(entity.get(LabelRef)).toBe(host.firstElementChild);
  expect(host.textContent).toBe(text);

  view.unmount();

  expect(host.childElementCount).toBe(0);
  expect(entity.has(LabelRef)).toBe(false);
});

test("the label attaches when the host becomes available and is removed when text clears", () => {
  const host = document.createElement("div");
  const entity = world.spawn();
  const personId = 101;
  const text = "Ada North";
  const initialProps: { target: HTMLElement | undefined; labelText: string } = {
    target: undefined,
    labelText: text,
  };
  const view = renderHook(
    ({ target, labelText }) => useCanvasNodeLabel(target, entity, personId, labelText),
    { wrapper: worldWrapper(world), initialProps }
  );

  expect(entity.has(LabelRef)).toBe(false);

  view.rerender({ target: host, labelText: text });

  expect(host.textContent).toBe(text);
  expect(host.childElementCount).toBe(1);
  expect(entity.get(LabelRef)).toBe(host.firstElementChild);

  view.rerender({ target: host, labelText: "" });

  expect(host.childElementCount).toBe(0);
  expect(entity.has(LabelRef)).toBe(false);
});
