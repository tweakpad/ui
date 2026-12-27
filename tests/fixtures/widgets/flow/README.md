# Flow fixture

Browser verification of `tp-flow`, driven only through the Chrome DevTools MCP tools (never
another driver). The record lives in `plans/widgets/flow/implementation-checklist.md`.

1. `npm run dev` (Vite on port 5173), then open
   `http://localhost:5173/tests/fixtures/widgets/flow/` with `new_page` or `navigate_page`;
   `?built` loads `dist/` instead of `src/` after `npm run build`. Never open the page with the
   `#large` instance already generated at 1000 nodes in a tab you keep: generate, measure, then
   close the tab (`close_page`) to keep the browser's memory low.
2. `wait_for` the text `After flow`; `html[data-fixture-ready]` marks the bootstrap.
3. `take_snapshot` lists every flow as an application region named by its `label`, its nodes as
   groups (roledescription "node"), the ports as buttons named "Node: Port input/output", the
   edge focus proxies as groups ("Edge from A to B, label"), the controls toolbar, the minimap
   image with its pan buttons, the palette, the inspector tabs and fields, and the context menu
   items while one is open. Use `click`, `drag` (node, port, waypoint, resizer handle, pane),
   `press_key` and `fill` on those uids for real input; use `evaluate_script` only for the
   helpers and for synthetic mid-gesture steps (`PointerEvent` on the pane for Escape or
   `pointercancel` during a drag, two-pointer sequences for pinch) and record them as synthetic.
   Vite reloads the page on source edits: browser calls first, file edits last, and a fresh
   snapshot after every reload (uids change).
4. `window.flowAPI` exposes `api` (the widgets module), `samples` (schemas, documents,
   `sampleRun`, `sampleTrace`, `generateDocument`, `groupsSchema`, `groupsDocument`,
   `generateGroupedDocument`), `flows` (the instances by id), `events`
   (lane events recorded on the flows, `tp-path-change` included), `leaked` (constituent events
   that reached the document), `clear()`, `settle()`, `generate(count, kind?)` (fills `#large`),
   `generateGrouped(count, groupSize?)` (fills `#large` with groups), `create(attributes)` (a
   dynamic instance under `#dynamic`) and the assertion helpers of `api.ts`: `assertValueLane`,
   `assertControlledOwners`, `assertLateAndNeverOwners`, `assertNestedEventBoundary`,
   `assertDeclarativeAdoption`,
   `assertViewport`, `assertWheelLatching` (dispatched wheel streams over the pane, a node and
   scrollable node content; the MCP has no wheel input), `assertNodeDrag`, `assertConnection`, `assertEdgeHandles` (hit-tested
   presses on a selected edge's handles), `assertMarquee`,
   `assertSelectionAndDelete`, `assertClipboard`, `assertUndoRedo`, `assertRouting`,
   `assertLayout`, `assertVirtualization`, `assertRunState`, `assertInspector` (schema placement,
   double press, follow and close), `assertContextMenuDismiss`, `assertToolbars` (eight panel
   positions, authored bars, zoom field, Shift+digit shortcuts, history events), `assertPaletteSidebar`
   (the "+" trigger, category sections, chips, search, keyboard insert, click-to-place, drop, fit),
   `assertPaletteMenu` (the "Add node" Dialog, columns, keyboard insert and focus, placement and
   Escape, dispatched drag, drop and cancel), `assertRunRequests` (every run affordance's request,
   scope and node ids; nothing without `runnable`), `assertLiveRun` (`pushRunEvent` visuals,
   summary chips, announcements, scoped runs, the run graph after an edit), `assertProblems`
   (validation and supplied issues on nodes, ports and edges), `assertHeader` (the opt-in header,
   the layout below it, a menu Dialog over it), `assertDeleteConfirmation`, `assertModes`, `assertForms`,
   `assertCleanup`, `assertPerformance`, `assertGroups` (frame, nested frame and collapsed card
   parts, host states, names with state and member count, the `boundary-crossing` issue, the RTL
   twin), `assertGroupNavigation` (`enterGroup`, nested path, Breadcrumb crumbs, `exitGroup`,
   dispatched Escape and Alt+Arrow keys, double click on header, interior and collapsed card, a
   controlled `path`, truncation; confirm Escape and Alt+ArrowUp with `press_key` too),
   `assertGroupEditing` (group selection, undo and redo, ungroup, collapse and the C key, group
   ports, move out of group, read-only and view refusals), `assertGroupHitTesting` (frame
   interior, header and border strips, inner edges under a real pointer) and
   `assertGroupPerformance` (root, in-group and back pans on `generateGrouped(1000)`, then
   unloads `#large`). Each helper returns `{ checks, records, passed }`. Run
   them in file order on a fresh load: several helpers mutate the instance they target and later
   helpers read the state the earlier ones leave behind.
5. `take_screenshot` for visual evidence under `tmp/component-verification/flow/<run>/`;
   `emulate` for color scheme, reduced motion, viewport size and coarse pointers. Run
   `performance_start_trace` / `performance_stop_trace` around a pan of `#large` after
   `generate(1000)` for the frame budget (p95 ≤ 16.7 ms, hosts ≤ the visible set plus overscan).
   Run axe through the Storybook a11y page
   (`http://localhost:6006/?path=/story/widgets-flow--default`, Accessibility tab) and keep the
   accessibility-tree, keyboard and automated results as separate evidence.

Instances: `#monitor` (workflow schema, card nodes, `sampleRun` bound), `#lighting` (panel nodes
with Select, Slider, Color picker, Checkbox and NumberField controls, port labels, palette),
`#declarative` (authored `tp-flow-node` / `tp-flow-edge` children and a `top-end` corner
Button), `#pipeline` (vertical compact nodes, orthogonal edges, palette,
`inspector-commit="explicit"`), `#rtl`, `#groups` (`groupsDocument`: Audio cleanup with the
nested Noise reduction, the collapsed Show notes with a pass-through, the legacy crossing edge
`e-legacy-cross`; minimap, palette) and its RTL twin `#groups-rtl`, `#large` (empty until
`generate()` or `generateGrouped()`; minimap),
`#controlled` (owner write-back; set `window.rejectControlled = true` to veto proposals),
`#late-owner` (writes every accepted proposal back 40 ms later; `lateWrites` lists them),
`#never-owner` (accepts proposals and never writes them back),
`#readonly`, `#view` (`mode="view"`), `#disabled`, `#narrow` (320 px, `size="sm"`), `#field`
inside `tp-field` within `#form` (`required`; the `#reset` button and the `#submitted` output),
plus `#before` / `#after` focus stops.

## Direct minimap reconnection regression

Load a small nonempty graph with `await flowAPI.generate(12)`, fit the `large` graph,
then import `verifyMinimapReconnect` from `./minimap-reconnect.ts` in the page through
DevTools MCP and call it with `flowAPI.flows.large`. The check removes/reinserts the
minimap itself and requires changed canvas pixels after a viewport change. Parent
Flow reconnection and nonzero canvas dimensions are insufficient substitutes.
This failed on baseline before the minimap lifecycle fix. It must pass after the fix,
including repeated reconnection of the same element.

## Dense inline Slider mount (#61)

On the foreground fixture run `async () => (await import('./zoom.ts')).benchmarkSliderMount()`
through Chrome DevTools MCP. It mounts 90 panels with 225 inline Sliders in each inherited
direction with culling and detail changes disabled. After eight frames it checks the thumb
centers and fails on any Slider direction read or more than two updates per control on average.
Elapsed time is diagnostic. Use the connected zoom run below to check the same controls with wires.

## Dense authored zoom (#62)

On a fresh foreground fixture after bootstrap, run the following through DevTools MCP
`evaluate_script` without CPU throttling. Repeat under a performance trace for attribution.

```js
async () => (await import('./zoom.ts')).benchmarkZoom()
```

On the same page, run `async () => (await import('./zoom.ts')).checkCamera()`.
It checks grid coverage and phase for every background, selected-node toolbar placement,
wheel input after reconnect and stylesheet cleanup.

The 900 × 700 graph starts at 20% with 90 panels, 225 default inline sliders with inherited direction
and 137 authored Bézier edges. Check the first wire shown on every frame while panels mount. Both endpoints must
already be measured. Every path must keep its first geometry throughout the run and after settling,
including after culling and re-entry. Expect zero measurement changes and 137 restored paths.
The connected test also sends two 96-event synthetic wheel streams at the hit-tested element.
Check frame gaps, slot changes, and return to the initial zoom. These exercise the wheel handler
and latch but do not simulate native scrolling or input delivery delays.

Full detail is the default (detailZoom 0), with virtualization on. The fifth run combines
virtualization and opt-in detail changes. For the issue's original four
edge-free timings run `benchmarkZoom(false)` on the same module.

Compare each changed run to its preceding full-detail baseline over 128 moves from 20% to
100% and back. Inspect p95, worst gap and count over 33.3 ms in addition to slot changes.
A reversal within the rendered area can reuse all assignments. A sustained change in view should still cull and restore hosts. Neither slot changes nor crossing 45%
should stall the whole graph. Timings vary by machine. Outside the timed loop the helper
requires all authored hosts and the same 225 editors throughout the last detail change.
The compact view must show one decorative skeleton per hidden field. Returning to full
detail must make all editors available on the first frame with zero host bounds reads.
Check both directions and a mid-fade reversal. Unless motion is reduced, all editor groups
must pass through intermediate opacity values together while their contents still paint.
The skeleton layer must crossfade with the editors and match the measured row heights.
The outer halves of the ports must remain clickable. Zooming to 100% must cull nodes without
discarding nearby paths. Panning far away must release the wires. Returning must restore
their geometry without rewriting unchanged port offsets. A 41.5 px editor must retain its
height and the next port position at both levels. A separate row resize must move the
connected input by 15 units even with the host height fixed.
