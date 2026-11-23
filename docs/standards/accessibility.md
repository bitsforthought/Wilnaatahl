# Accessibility standards

This guide outlines accessibility expectations for Wilnaatahl. Apply it whenever
a change affects interactive controls, visual presentation, keyboard or pointer
input, screen-reader output, or information conveyed to users—even when the
underlying behaviour is implemented outside React components (for example in an
F# ECS system).

## What to check

- **Keyboard and alternative input:** Interactive controls should remain
  operable without a mouse, with predictable focus order and clear focus
  recovery when overlays, dialogs, or mode switches occur.
- **Semantic structure and labels:** Controls, buttons, and overlays need clear
  accessible names (such as `aria-label` on icon buttons) and semantic roles so
  assistive technologies announce their purpose accurately.
- **Non-colour cues:** Do not rely on colour alone to communicate state,
  selection, warnings, or errors. Pair colour changes with text, shape, icon, or
  structural indicators.
- **Visual clarity and motion:** Consider contrast, legibility of node labels
  and overlays in both light and dark modes, and whether animated transitions
  impair readability or control.

Relate accessibility findings to a specific user task and access need, backed by
source or interaction evidence. When visual or browser verification is needed to
confirm an issue, state that uncertainty directly rather than treating it as a
proven defect.
