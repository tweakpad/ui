# Flow implementation and evidence record

The [groups record](archive/2026-11-24-groups.md) preserves the previous delivery and links to earlier evidence.

## Delivery and source record

- Component(s) / public identity: Flow (`tp-flow`, `tp-flow-node`), nested Slider and shared environment observation.
- Requested work / claim: Fix dense graph zoom stalls and add a reproducible benchmark.
- Scope source: [tweakpad/ui#62](https://github.com/tweakpad/ui/issues/62), the latest issue requested by the user.
- In-scope changes and existing gaps: Authored slot churn and detail transitions. Preserve the creation budget, API and geometry. The wheel follow-up also covers repeated Slider direction reads, overlapping issue #61. The user requested full detail by default after the opt-in demo. Use 0 for detailZoom, previously 0.3, a deliberate exception to the unchanged live table (0.5). Preserve virtualize true. Follow-up requires connections and stable paths when zooming.
- Repository baseline / unrelated changes: clean development at 20c649bd, 0.5.3.
- Live project / document IDs and revisions: direct MCP, UI Library prj_c5a403a0-d1d5-4487-ac78-f4e545f46483, 0.78.0 at 747c9907, Foundation doc_cd3c4721-9f9b-4531-abab-a8bfdbac75f1 §12.2, Component Library doc_8077bf7c-0361-48f3-ac87-53b983bd89b3 req-cl-71-foundation, Widgets doc_0d98facc-5a5d-4de2-bccb-7317abea0b9f uwg-sec-performance and §6.3.
- Owning contracts / dependencies / vocabulary: uwg-fl-req-def-2/3, ana-1/2, prop-2/3, evt-1, key-2, a11y-1, pres-1/2/3. Preserve Root, Public part, Structure, Geometry output and State marker boundaries.
- Local reference evidence: clean graph checkout 3d35b5731 and panel checkout 4bbe6512 in library/external as identified by uwg-fl-par-up-1. The sibling external widget reference at 50a18c3d (clean) implements a numeric monitor in monitor-binding/number/view/graph-log.ts, unrelated to node graphs.
- Tool readiness: direct Spec Blocks after local service startup and Chrome DevTools MCP.
- Browser / server / build under test: Chrome 159 macOS, foreground Vite http://localhost:5173/tests/fixtures/widgets/flow/ on source.
- Evidence directory: `tmp/component-verification/flow/issue-62/` (local only). Chrome trace export denied by MCP, metrics read in page.
- Baseline: issue loop worst intervals 68/479/59/1468 ms. Trace repeat 179/1487 ms for virtual/detail, CLS 0. Separate Chrome timing wrapped NodeLayer.update and ComposedEnvironmentObserver.connect. At step 58 nine hosts left, update took 0.2 ms with zero port measurements. A repeat recorded 225 reconnects costing 131 ms of 162 ms. Step 68 added nine hosts with nine measurements and 180 reconnects on the repeat. Detail crossing at step 33 took 1544 ms with no added hosts.

## Capability and interface mapping

| ID | Capability | Authority | Source symbol | Lit interface / implementation | Docs | Scenario IDs | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| C-01 | virtualize true, visible authored identity, release and re-entry | ana-2, def-3 | useVisibleNodeIds | NodeLayer.update, slot.assign, visibleNodeIds | flow.mdx Nodes | V-01, V-03 | passed | Chrome |
| C-02 | Only changed manual assignments refresh a control's inheritance | Foundation §12.2 | composedParent | ComposedEnvironmentObserver, Slider | internal | V-01, V-04 | passed | unit and Chrome |
| C-03 | detailZoom both directions, even with virtualize false, rapid reversal | pres-3, props r15/16 | renderShellShape | Flow frame and host lod | flow.mdx API | V-01, V-02 | passed | Chrome |
| C-04 | Stable box, row ports and flow coordinates, unchanged value | def-2, pres-2/3 | useNodeObserver | NodeLayer.position/measure, FlowModel, indices.measureChanges | flow.mdx Nodes | V-02, V-03 | passed | Chrome |
| C-05 | Focus pin, keyboard navigation, connected lifetime | a11y-1, uwg-sec-performance | NodeWrapper | Flow focusNode, Scheduler | flow.mdx API | V-03, V-05 | passed | Chrome |
| C-06 | Connected overview at initial zoom and repeated zoom | def-2, ana-2, pres-3 | useNodeObserver and FlowModel.endpoints | NodeLayer, EdgeLayer.update | flow.mdx Edges | V-06 | passed | connected fixture |
| C-07 | Stable header and reserved field sizes in opt-in overview | uwg-fl-tab-anatomy-r5-c1-p, ucl22-skeleton-q1/q2, uwg-req-176 | base/ui/skeleton.tsx | renderPanelShape, observeResize | existing parts | V-07 | passed | user follow-up |
| C-08 | Full detail by default, explicit compact view, mount directly into real rows | user override of props r15, pres-3 | useNodeObserver | Flow.detailZoom, NodeLayer, panel rows | generated property row | V-08 | passed | Chrome |
| C-09 | Measure row anchors on geometry changes | def-2, ana-2 | useNodeObserver, shared ResizeObserver | NodeLayer, observeResize and row placement | internal | V-09 | passed | Chrome |
| C-10 | First displayed paths already use real anchors, moving the camera reuses current coverage | ana-2, def-2/3 | useNodeObserver, useVisibleNodeIds | Flow, NodeLayer | internal | V-10 | passed | cold and wheel |
| C-11 | Slider thumb and tick positions follow inherited direction without repeated style reads | Foundation §12.2 | thumb/SliderThumb.tsx useDirection | Slider, ComposedEnvironmentObserver | internal | V-11 | passed | RTL |

## Architecture and reuse

Connected graphs reuse the same host and resize observation to learn real row and port geometry at rest even when starting below the detail threshold. Match the runtime representation of empty port lists in measureChanges. Normalize only DOM measurement noise before the model and edge memo keys. The engine continues to own exact document coordinates. The reference NodeWrapper/useNodeObserver also measures handle bounds. Built-in panels keep the same Card, port buttons and editors at both levels. Other connected shells get one budgeted measurement of their full body at rest.

- Component folder and responsibility boundaries: keep viewport, scheduling and culling in Flow, actual detail and measurement in NodeLayer. Reconcile existing hosts with the latest target in bounded slices after motion, with no second queue. Keep authored nodes and pooled nodes on the same path. Preserve manual assignment and the existing overscan.
- Supported exports / registration / constituent API impact: none.
- Framework bindings: no public property, event, method, slot or light DOM ownership change.
- Public vocabulary / tokens / parts / presentation review: retain current markers and panel recipes. The field-cover trial is superseded. Mount panels with real controls from the start. Keep built-in editors mounted across detail transitions. The explicit compact view changes field visibility together, independently of culling. Preserve template control of detail for custom bodies.

- Wheel follow-up. Same live project head 747c9907. Measure real panels before emitting their first paths. Reuse the current overscan rectangle inside its bounds. The supplied slider/thumb/SliderThumb.tsx consumes direction once from its context. Use the existing composed environment owner for inherited writing direction, keeping direct interaction semantics. No new controls or presentation changes.

### Family dependency map

| Responsibility | Reference path / symbol | Local owner | Decision | Consumers |
| --- | --- | --- | --- | --- |
| Culling and measurements | packages/react/src/container/NodeRenderer → hooks/useVisibleNodeIds → system getNodesInside, components/NodeWrapper/useNodeObserver | ViewportOwner, NodeLayer, observeResize | preserve visible set, cap deferred detail, keep previous measured ports for shells | authored, pooled and group hosts V-01–03 |
| Composed inheritance | manual assignment extends reference, uwg-fl-lis-up-i2-p | foundation/composed-environment.ts and focus.ts | check actual assignment before reconnecting. Keep ordinary slot and attribute handling | Slider, other observers in manual slots of Flow, Map, Description list, Overflow list, Tree item V-04 |

### Presentation source map

| Region | Base / preset | Source | Existing recipe | Decision | Scenarios |
| --- | --- | --- | --- | --- | --- |
| Zoom layer | graph default | packages/system/src/styles/init.css node absolute positioning and transform origin | viewport-owner.ts and node-layer.ts | CSSOM transforms unchanged | V-02 |
| Panel and title shell | panel default | packages/ui/src/components/node/node-panel/node-panel.tsx, node-panel.spec.tsx and node-panel.module.css .container column, border and fill | node/default-templates.ts and presentation/recipes/flow.ts flow-node-shell | keep Card, token fill and intrinsic panel layout | V-02, V-05 |
| Panel fields | sibling registry base, Nova at 63c1308d1 clean | ui/skeleton.tsx → style-nova.css .cn-skeleton muted rounded-md | existing editor wrappers | retain measured block size and skip compact contents, preserve panel position | V-07 |

### Implementation and composition reuse map

| Composition | Role | Owner | Integration | Native exception |
| --- | --- | --- | --- | --- |
| Issue fixture | property row | tp-flow-node, tp-card, tp-slider inline editableValue | existing widget registration, V-01, V-05 | manual slot is required anatomy |
| Panel | row editors | existing property controls | TpFlowNode, V-07, V-10 | none |

## Verification scenarios

| ID | Capabilities | Setup | Expectation | Result | Tool | Status | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| V-01 | C-01 C-02 C-03 | 90 panels, 225 sliders, four 128-frame runs | eliminate graph-wide rebuilds, report p95/max/count | No full rebind. Four runs finished with zero measurement events. See timing table below. | Chrome | passed | zoom benchmark |
| V-02 | C-03 C-04 | cross, reverse, settle both ways, property change | bounded work, stable geometry, controls restored | 90 hosts restored. ArrowRight edited 25 to 26 and the value persisted. Node move and undo moved the endpoint from 244,116.875 to 349,161.875 and back. | Chrome | passed | transitions |
| V-03 | C-01 C-04 C-05 | pan away and back, pooled and group fixtures, disconnect | identity, measured detail, cleanup | 1,000 nodes, 27 visible, 43 hosts after pan, 137 of 137 sampled shells at low detail. Authored host disconnected from slot only. Adoption, viewport, wheel latch, groups, group navigation and cleanup passed. | Chrome | passed | fixture helpers |
| V-04 | C-02 | sibling churn, reassignment, environment changes and teardown | selective notifications and correct inheritance | No sibling notification. Assigned LTR, moved RTL, inherited LTR, detached and reassigned, then silent after disconnect. Overflow list reflow kept slider value 63 and RTL. | unit and Chrome | passed | observer |
| V-05 | C-05 | panel and shell, keyboard, tree and axe | named groups, pinned focus, theme | Named group, port buttons, edges, slider and number input. Focus pinned across pan. Hiding an edited field returns focus to its host, ArrowRight moves to next host. See separate contrast finding. | Chrome | passed | accessibility |
| V-06 | C-06 C-04 | 137 authored connections, cold overview then detail, cull and return | identical endpoint coordinates and paths across zoom including rest | 137 paths restored, zero changed measurements or path coordinates. All 274 ends landed within the 0.5 CSS pixel tolerance. | Chrome | passed | Starting at 20% gave 177.65 units of endpoint movement. A warm graph showed 151 measurement commits and 487 path replacements. |
| V-07 | C-07 | cross both ways with connected panels and reduced motion | title and controls stay mounted, all fields switch together and accept edits immediately, hidden fields excluded from assistive technology, no wire jump | All 225 editors visible on first detailed frame. All 270 mixed fields switch in one frame. No per-field animation in either motion setting. No delayed reveal or wire movement. | Chrome | passed | visuals |
| V-08 | C-08 | dense zoom with no threshold, explicit threshold and culling both ways | full detail at minimum, no permanent placeholders, opt-in compact view | 270 controls visible at 35%, 0 skeletons. Focus moved from Slider to its node on compact entry. | Chrome | passed | mixed graph |
| V-09 | C-09 | stable zoom then resize a row | zero redundant reads and real port movement | Zero layout reads on reveal. Adding 15 px to one row moved the connected input 15 units inside a fixed 250 px host. | Chrome | passed | observer |
| V-10 | C-10 | inspect from first render and dispatch hit-tested wheel streams | stable first path and no redundant graph passes | 113 mixed-control wires and 137 fixture wires stable from first path. No slot changes within coverage. | Chrome | passed | mixed graph |
| V-11 | C-11 | change inherited direction and reassign | correct positions before and after | Value 37 with left 37%, 63% after changing to RTL while culled, 37% again after restoring LTR. Environment, geometry, core, composition, constraints, forms and controlled helpers passed. | Chrome | passed | Slider |

## Early integration checkpoint

| ID | Check | Status | Evidence |
| --- | --- | --- | --- |
| I-01 | Shared owners | passed | Diff inspected. Slider still uses ComposedEnvironmentObserver, NodeLayer owns host.lod for both host origins. Removed the synchronous all-host rebind and provisional queue. |
| I-02 | Default visual | passed | panel.jpg shows the Card header, edge port, two or three aligned inline Slider rows, muted surface and canvas controls at bottom start. |
| I-03 | Independent options | passed | 12 authored panels, 8 visible at 1x with virtualization, 12 compact at .35x without, 12 detailed at 1x. First box 216 × 138.625, out port at 210,50.828125 across levels. The intermediate skeleton.jpg experiment used a 196 × 24 cover per control. Removed those covers after profiling. Full-detail follow-up, at .15× and .6× the panel stayed 216 × 228.40625 with the same measured row anchors and zero mounted skeletons. Direct mount in Chrome. The mixed graph drew 113 wires with no path replacements or provisional panel bodies. Reversals inside the current coverage reused node assignments. |

## Gate record

| Gate | Status | Evidence |
| --- | --- | --- |
| 0. Sources and scope | passed | Live reads above and instrumented #62 repro |
| 1. Capability mapping | passed | C-01–11, default discrepancy independent |
| 2. Architecture and composition reuse | passed | Flow frame, shared observer and existing recipes mapped |
| 3. Behavior | passed | V-01–04 |
| 4. Presentation and customization | passed | V-02 |
| 5. Accessibility | passed | V-05 |
| 6. Visual and interaction inspection | passed | V-05 |
| 7. Documentation and demo reuse | passed | Generated detailZoom 0, virtualize true. Both builds and live previews verified. |
| 8. Regression and reconciliation | passed | project checks |

## Documentation synchronization

Keep the benchmark in the verification fixture only. The guide and previews retain the existing public controls. The page checker passed. Storybook and the isolated linked site each rendered 13 Flow previews. Opening FlowDocument and FlowNode left the respective table widths at 1000 and 736 px. The site build passed after clearing copied build caches in the temporary workspace.

## Completion / handoff

### Initial rendering and wheel follow-up

- The original timing loop began after mounting. A separate frame sampler on the private mixed-control demo observed all 113 wires before any node was measured, then 224 replacements and a maximum single endpoint displacement of 260 graph units. The new rendering path binds the real panel directly and admits its connections once both panel ends are measured. Repeated startup runs had zero replacements. All 90 nodes still take seconds to mount. One sample took 3.2 seconds from the first batch to the final path.
- The benchmark now rejects unmeasured endpoints or any change to a path after its first appearance. Two 96-event hit-tested synthetic wheel streams in the fixture had p95 / worst / over 33 ms of 24 / 64 / 2 with culling off and 18 / 19 / 0 with it on. Both kept the same assignments within coverage. The browser tool has no hardware wheel dispatch. The ignored local diagnostic page additionally records real wheel event delays, slot changes, frame gaps and settling in memory only.
- In the mixed demo with culling off, measuring dispatch apart from hit testing isolated around 2.3 ms per event, mostly the inline transform write. Sharing inherited attribute observations reduced dispatch to around 0.4 ms. In a repeated 185% to 36% zoom with pauses, 42 to 90 nodes and back, environment reconnects went from 384 to zero. Re-entry still involves real style and layout work. Two outward passes with culling on had p95 of 37 and 35 ms and peaks of 51 and 58 ms. The corresponding inward passes had p95 of 14 and 15 ms. With culling off all four passes were between 14 and 19 ms at p95.
- A separate prolonged run with culling off caught a 469 ms gap after a 0.7 ms dispatch. Chrome's trace attributed 176 ms across the entire trace to one extension. It did not attribute the whole pause to it. The same page had zero gaps above 40 ms in a 61 second idle control. Intermittent stalls remain unresolved. A simultaneous update of all 270 values reduced direction getter calls from 774 to 90, but still took 203–279 ms through node updateComplete on repeat. The style work can move to the next synchronous reader.

- Longer controls after the builds used the diagnostic page and sent a synthetic wheel to the pane on each frame with culling off. In a separate isolated Chrome context two 12.5-second passes peaked at 25 ms (1,053 events under tracing) and 23 ms (1,337 events). Fresh regular-context passes peaked at 34 ms (1,249 events) and 21 ms (1,337 events). A regular-context run had also shown spikes up to 398 ms during a culling cycle. The gap is intermittent and the runs cannot establish an extension as the cause. With culling enabled, restoring the 48 nodes still reached 49 ms in the isolated context.

### Earlier comparison before the wheel follow-up

- Chrome DevTools MCP, local mixed graph, 90 authored nodes, 113 wires, 270 controls. The prior cover experiment contained 15,321 light and shadow elements including 540 placeholder elements. A fixed-zoom change to the graph's detail marker cost about 0.1 ms to write. Reading a toolbar button's computed display immediately afterwards cost 47–84 ms. A neutral attribute took under 1 ms, as did isolating the node detail selector from the root marker. Actually switching field visibility still cost 62–97 ms in a separate trial. These measurements overlap and must not be summed.
- The toolbar now skips zoom-only rendering when it has no percentage field. A zoom-only update does not rebuild keyboard registrations. In the old experiment stopping above the threshold caused 90 panel updates and 450 host bounds reads, even though no wire moved. The default now avoids both. Observe real layout changes on hosts and rows, plus structural port changes. Skip form serialization for runtime measurements.
- On 80 moves between 24% and 100%, full detail with culling gave 13 ms p95, 30 ms worst. With culling off, p95 was 23 ms and 14 ms on repeat, worst 37 ms and 19 ms. With a 45% threshold and culling off, p95 was 66 ms, worst 111 ms, and stopping above the threshold caused 90 detail updates with zero host reads. No measurement commits or path changes in any run.
- For comparison, one model.apply batch changing all three values on each node took 3.5–3.8 ms synchronously on repeat, 218–229 ms through node updateComplete, 270–284 ms to the next animation callback. Across the update and settling interval the inherited direction getter ran 774 times, taking 96–113 ms including browser style resolution. These intervals are inclusive. Editing one node's three properties took 4.2–4.5 ms through node updateComplete. Neither case read host geometry. These timings preceded the Slider direction change.

### Zoom results

Chrome DevTools MCP, source fixture, 128 moves per run, 20% to 100% and back. The columns show the 95th percentile and maximum frame interval in milliseconds, and the count above 33.3 ms. Initial mounting and settling are excluded. The connected benchmark also checks all path strings during motion and settling, editor identity and visibility on the first frame above the threshold, and actual button positions at the final stop.

| Culling | Detail threshold | Without connections | With 137 connections |
| --- | --- | --- | --- |
| Off | 0 | 9 / 20 / 0 | 20 / 37 / 1 |
| On | 0 | 9 / 16 / 0 | 18 / 19 / 0 |
| Off, repeat | 0 | 9 / 15 / 0 | 17 / 19 / 0 |
| Off | 45% | 36 / 62 / 8 | 44 / 70 / 11 |
| On | 45% | — | 43 / 57 / 10 |

The connected run reported zero measurement changes and no host reads on the final reveal. Maximum wire endpoint error was below 0.00019 CSS pixels. All paths stayed stable. The separate 15 px row-resize check passed.

The old portless case emitted 18 measurement updates on re-entry even with identical dimensions. An empty measurement now matches the missing runtime port entry. The model test also verifies removing actual ports still produces an update.

### Visual and accessibility evidence

- field-cover.jpg, field-fade.jpg and field-ready.jpg document the intermediate cover experiment, superseded because simultaneous visibility changes still stalled zoom. compact-opt-in.jpg shows the explicit compact view with labels, ports and wires. A focused Slider returned focus to its host. Switching back at 35% revealed all 270 controls together. The default never hides mounted fields.
- Chrome accessibility tree and real ArrowRight input verified the names and focus changes in V-05. No screen-reader session. Local axe found no violations under the covers (17 passes) or with the tested custom card and muted-foreground colors (20 passes). Default dark compact inline Slider labels over the fill measured 3.73:1 in six cases. Reproduced on a standalone Slider, separate from this fix. No rule suppression.
- The scoped repair preserves the documented virtualize default. Built-in panels pay the cost of retaining editors while visible, including at low zoom. Cold creation remains budgeted with virtualization. Custom templates still control their own content. A downstream editor explicitly enables virtualization and separately schedules one panel per frame after a 100 ms delay. That checkout was not modified.
- Explicit compact mode can still stall at the threshold. The default avoids the visibility change. Initial creation, culling re-entry and bulk value edits still have a cost.
- Run logs and screenshots are in the evidence directory. The unit suite (6,637 passed, 3 skipped), library and docs build, Storybook build, type and framework checks, lint, standalone fixture type check, diff and gate checks passed. No binding changes. Chrome logged development mode and a post-update scheduling warning for Flow, with no console errors. This record covers issue #62 only.

### Style recalculation follow-up

Live head 747c9907 unchanged. C-07 and V-07 rechecked for the opt-in panel switch. The opacity and inherited visibility transition is superseded after profiling. Preserve the Card, inline and trailing editors, public row parts and button geometry, with no per-field animation. Use the existing shared resize observer and actual content box for reserved sizes. Keep the natural layout until measured. Verify the compact first frame, focus transfer, mixed field heights, repeated crossings, first-frame editing and connected paths. No change to public properties or shared control implementations.

Early integration in Chrome on the isolated mixed demo measured 270 rows at 24 px. At 62%, 34% and 65%, respectively 270, 0 and 270 editors passed checkVisibility. Focus moved from the Slider to its host, hidden input focus was suppressed, and the same input accepted focus on return. All 113 cached paths retained identity at each stop.

The connected fixture kept 137 paths stable from first paint with zero additional measurements and maximum endpoint error under 0.001 px. All 225 sliders kept their identity. The new 41.5 px row kept its height and the next port position through both detail levels. A deliberate 15 px row resize still moved that port 15 px. The mixed graph accessibility tree exposed 0 sliders in overview and 90 on return. The Blend panel kept its header, Result, Input and Mask rows in both screenshots. In detail, the Mode, Opacity and Invert controls returned. ArrowUp and Enter committed an opacity change from 37 to 38. These are Chrome checks only.

The local profile/ directory contains the per-event measurements. At fixed zoom, median forced style and layout time over twelve switches dropped from 32.7 to 12.25 ms for 270 editors. In isolated Chrome the paired transition comparison had p95 72.3 ms with the previous CSS emulation and 24.4 ms with reserved sizes (112 events each). Regular Chrome recorded p95 30.9 ms and three gaps over 33 ms in 112 events with compact enabled. A separate delayed pause up to 214 ms after wheel input remains in the regular context. No native trackpad timing claim.

### Grouped editor reveal and viewport writes

Reopened C-07, V-07 and V-10 on the same direct live head 747c9907. The local Background source in packages/react/src/additional-components/Background/Background.tsx anchors the repeating pattern to the viewport offset modulo scaled gap. Retain the existing pattern, colors and parts in TpFlowBackground. Apply geometry through a private CSSOM rule per shadow root where policy permits, with the inline CSSOM fallback. Preserve the pointer drag marker and keep wheel zoom free of drag-state writes. Use the panel Card and existing editor controls, grouping adjacent inline rows separately from port labels. Use the Card surface and shared motion timing to fade a noninteractive cover on reveal. Check actual intermediate frames, rapid reversals, variable heights, connected row anchors, keyboard editing, reduced motion, grid coverage, cleanup and wheel mutation counts. No public API changes.

The direct grouped opacity and cover trials were compared on the same mixed controls. A cover whose pseudo-element was skipped during compact mode did not reliably transition. Use one actual editor opacity per contiguous inline run through the existing Foundation registerProperty helper and shared motion role. The selected-node case also reads the pane for contextual toolbar placement. Move the existing toolbar anchor calculation before the camera writes, retaining the shared toolbar controller, positioner and flipping policy. Recheck placement at multiple zooms.

Regular Chrome placement test on this graph triggered delayed work from either inner div but not from either custom element. Keep the data-lod state marker on each corresponding Flow and FlowNode host. The root application role and flow parts stay on their existing elements. No published API or required part selector names the two private divs. Check the marker against the public lod at both levels and note the location change for users querying shadow internals.

Early integration in Chrome on the 90-panel graph confirmed a shared intermediate opacity across all 90 groups, 84 px sampled editor height through overview and back and 113 unchanged paths. The grouped version keeps built-in editors in their own rows and changes no public part. With camera styles and state markers on the intended surfaces, full-detail and compact wheel trials no longer showed a recurring long pause in the regular profile.

Selected-node follow-up. Regular Chrome still showed a 139 ms late pause with a selected node. Tracing the Flow shadow trees recorded 32 style-attribute mutations in eight moves, all on the selected node's contextual toolbar. Preserve ContextualToolbarController, positionSurface, its geometry and collision, events and cleanup. Opt the internal Flow toolbar into the same per-root CSSOM rule for placement through an internal positioning-properties lookup. Standalone toolbars and all other positioners retain inline CSSOM. Verify both modes, translate and anchor tokens, selection clearing and reconnect.

Selected-node checkpoint. In the mixed graph the toolbar anchor remained aligned to the selected box. After the change Chrome observed zero inline style mutations for eight selected zooms. The toolbar still computed translate 818px 526px and anchor width 108px for the 108px node at 50%.

### Final connected verification

- Retained the scoped CSSOM rule for the viewport and selected toolbar. The background instead moves the native SVG pattern matrix, preserving the original cell shape and full-size rectangle. The rule-based grid trial and the matrix trial both avoided the repeated late stall. The matrix avoids resizing the rectangle or managing a separate sheet. checkCamera passed for grid coverage, scale, phase, selection positioning, clearing, two reconnects and zero camera, grid or toolbar attribute writes during the measured move. The viewport, wheel latching, drag, connection, virtualization and cleanup fixtures passed.
- In benchmark-native.json, all 137 paths stayed stable from their first appearance. There were zero new measurements or host reads, with maximum endpoint error 0.000185 px. Wheel p95 was 24 ms with culling off and 18 ms on. Fractional height, a 15 px edit, synchronized intermediate opacity and live editors on the first reveal frame passed. Motion reduction skipped the transition. Compact mode remains opt-in, with immediate hiding and a grouped reveal.
- In the local profile/report.md, source and verified used 224 hit-tested synthetic wheel events per mode with 90 panels, 270 editors, 113 connections and culling off. Compact p95 fell from 65.6 to 26.6 ms and gaps over 33.3 ms fell from 49 to 5. Maximum gap at rest fell from 167.8 to 14.1 ms. All four reveal crossings still exceeded 50 ms. Full detail p95 rose from 14 to 19.8 ms. One 385.8 ms outlier recorded no application script, 3.2 ms of style and 0.2 ms of layout in the long animation frame. Its cause is unresolved. The final 112-event runs with culling on measured 28.9 ms compact and 20.7 ms full p95. These reflect this Chrome environment and include no physical trackpad data.
- Shared placement checks included a standalone contextual toolbar. In separate popover checks the defaults, syntax and scrolling cases reported the same 12 px placement discrepancy on this tree and a clean 20c649bd. No popover behavior was changed to mask those failures.

### Bidirectional fade follow-up

Reopened C-07, V-07 and V-10 for the visible zoom transition and frame gaps. Confirmed direct project head 747c9907 is unchanged. Use the existing panel bands, Card and Foundation property registration, shared motion duration and easing roles. The earlier implementation explicitly suppressed the departure and used fast entry. Preserve input availability and row geometry on entry. On exit, move focus first, keep painting through the fade, then skip the content. Verify actual pixels in both directions, in-flight reversal, reduced motion, mixed heights, interaction, all connections and selected and unselected wheel bursts. Keep the library threshold opt-in and enable it in the local comparison demo.

Early bidirectional check in the local mixed demo. The checked compact switch and detailZoom 0.45 agree on load. At fixed camera, changing the threshold isolated the fade. Chrome screenshots sample-full.jpg, sample-out.jpg, sample-hidden.jpg, sample-in.jpg and sample-live.jpg show the same Blend panel and ports at full, 51%, zero, 49% and full editor opacity. Paused the actual transitions in the node shadow roots. Both midpoints painted visible fields. The collapsed state skipped them and the detailed state restored them.

Reopened C-07 and V-10 for wider wheel coverage through actual culling. With unchanged measured wires, re-entry of 34 nodes still wrote 48–58 port styles. Updating all edges instead of culling them left those writes and the late pause. Apply the same flow-space measurement tolerance already used for published measurements before committing positions to CSSOM. Preserve real row height changes and cold layout. Check style mutations after zooming from 155% to 29% and back, wire alignment and the 15 px custom resize.

The measured port comparison removed all 48–58 writes. An isolated pass retaining all edges also removed the remaining changes to the edge and focus proxy containers. Preserve culling for cold and distant paths. Retain an already rendered wire for one additional overscan margin as its ends leave view. This hysteresis keeps nearby wires and their accessibility proxies stable during a reversal, without keeping additional node editors mounted. Recheck a wider sweep and a pan beyond that margin.

C-07, V-07 and V-10 follow-up. Measured regular zoom and a clean Chrome context. Isolating the paint of the panel host, inner .host, tp-card, .body or .editors in otherwise identical runs reduced median hit testing from 2.3 to 0.5 ms only at the outer node boundary. Use paint containment only for built-in panels, avoiding templates and authored bodies. Use a margin derived from widget port and focus geometry. Verify both outer edges, labels, keyboard focus, selection, editing and resize. The local shared handle and focus recipes, node structure and panel references from the existing source map remain the owners. Keep full detail as the default and fades on both compact crossings.

The containment trial clipped the outer half of each port in Chrome hit testing even with a 40 px overflow-clip-margin. Replaced it with a negative inset clip path on the built-in panel host, sized from two port widths and the shared ring width and offset. It leaves the ports, resize targets and focus rings inside the hit boundary. The compact theme computed inset(-27.5px). All three Blend ports accepted a hit 4 px outside their box. All four corner handles accepted the outer quadrant hit and the top-left handle took focus. A control with no clip measured 1.9 ms median hit testing in full detail. Two clip trials measured 0.2 ms each. In the 137-edge fixture, 100% zoom culled nodes without replacing nearby wire paths. A distant pan removed those paths. Re-entry restored them without port style changes.

### Final results after the bidirectional change

- Chrome DevTools MCP, regular 1683 × 1273 CSS pixels at DPR 1. Enter on the private demo's 35% and 55% controls produced 16 and 13 intermediate opacity samples with 113 paths through both. The tool did not resolve click targets for those two button UIDs. Keyboard activation and hit testing were verified separately. Normal and emulated system reduced motion passed the 137-wire fixture, including an interrupted fade in normal motion, first-frame editor access, no new measurements, zero host reads on the last detail changes, live port hit tests and max error 0.000185 px. A pre-fix trial read 24 host boxes. The final two trials read zero. Camera, grid, toolbar, wheel latching, connection, drag, culling, reconnect and cleanup checks passed.
- The earlier one-way results are superseded. See profile/report.md and profile/cliprun-*.json for a 224-event comparison with culling off. Compact p95 65.6 to 27.6 ms, gaps over 33.3 ms 49 to 7. Full-detail p95 14.0 to 17.9 ms, max at rest 162.6 to 6.9 ms. With culling on the latest 112-event p95 was 19.4 ms compact and 14.8 ms full. The wider 155% to 29% round trip in profile/wideclip-*.json re-entered 34 hosts with no port, proxy or edge mutations in the observed shadow roots. Unselected p95 20.5 ms compact and 20.1 ms full, selected p95 26.2 ms compact and 18.9 ms full.
- The 578 ms full-detail outlier had a 12.2 ms post-frame callback, 566.9 ms before render start and no main-thread timer gap over 26 ms during the wait. An isolated visible about:blank control moving one div showed 418.1 ms between frames while 6 ms timer intervals remained below 20 ms (profile/empty-window.json). Chrome scheduling can stall independently of the library. This does not prove the origin of every gap. Wide zoom still peaked at 68.3 ms during the connected test and the programmatic fixture saw larger isolated frame-delivery gaps. No hardware trackpad timings, cross-browser claim or sustained frame rate guarantee.

### Restore compact field skeletons

Reopen C-07, C-08 and V-07/V-08 for the requested skeleton crossfade. The direct project read confirmed 747c9907. Component Library §22.19 requires decorative placeholders to stay out of the accessibility tree and create no announcements. Rechecked the sibling registry base/ui/skeleton.tsx and styles/style-nova.css .cn-skeleton at the recorded revision, the earlier field-cover.jpg, Skeleton and Flow presentation bindings, and renderPanelShape. The old cover is a muted, medium-radius bar the size of each field. Reuse the static Skeleton surface through a shared presentation recipe. A decorative absolute grid behind each editor run or trailing editor follows its live row sizes. The editor group and its decoration use the existing motion timing in opposite directions. Keep natural layout, reserved block size, ports, focus handling, motion reduction, active controls and node culling independent. Check mixed heights, both directions, reversals, no control replacement, and the existing connected geometry and performance runs. No public part or option changes.

Early integration in Chrome. All 270 bars measured 196 × 24 in the mixed demo, grouped behind 90 live editor bands. The dark presentation resolved the original muted fill and 8 px corners. Fixed-camera screenshots in profile/restored-compact.jpg, restored-returning.jpg and restored-detail.jpg show 113 stable wires, labelled ports and a 49% / 51% intermediate crossfade. The reverse midpoint measured 51% / 49%. Verify custom heights with a non-uniform band, including a real resize.

Skeleton verification supersedes the previous no-skeleton expectation. In the regular Chrome comparison the shared static surface showed 270 muted bars at 35% for 90 mixed panels and 113 paths. Restored frames and profile/skeleton-35.jpg show both the closeup and the real demo. A mixed slider, textarea and switch panel retained its 300.5 px height, 327 px port position and 32 / 64 / 32 px bands through both crossings. The 137-path fixture checks one bar per field, decorative semantics, sizes, synchronized inverse opacity and immediate editing on return. Both normal and emulated reduced motion passed, with zero new measurements or host reads and 0.000185 px max endpoint error. The 41.5 px field and 15 px resize passed. Wheel p95 20 ms off and 18 ms on. Programmatic compact p95 28 ms with both culling settings.

The mixed-control profile/restored-*.json runs with culling off measured 35.4 ms compact p95 and 16 gaps above 33.3 ms per 224 events versus 27.6 ms and 7 before the placeholders. Additional short runs with the decoration suppressed had lower p95. The 112-event compact trial with culling on measured 43 ms p95. The selected wide sweep still recorded a 178.6 ms late gap. Full detail showed a 518 ms outlier with 3 ms of attributed style and no script. Timings vary. This change restores the requested visual behavior and carries a rendering cost. No hardware timing claim.

### Shared consumer regression review for #62

Reopen C-11 / V-11 at 20c649bd with the local zoom changes. Direct Spec Blocks recheck of Foundation §4.5 and Slider (ucl17-slider-h) at 747c9907. The sibling reference 5b495488d thumb/SliderThumb.tsx resolves horizontal position from insetInlineStart. Reuse Slider's range geometry convention for both ticks and thumbs. Keep the existing Slider and media compositions, parts, tick widths and appearance recipe. Preserve inherited locale observation. The Foundation observer owns exception isolation per subscriber, with errors reported to the owning window. No additional wheel handler, public API or documentation change.

Scenarios before implementation. Flip CSS direction without attribute mutations on a live Slider, verify tick and thumb centers before and after changing value, preserve vertical/range behavior and explicit direction. Force one throwing subscriber, verify error visibility and continued delivery to siblings. Check manual slot reassignment, floating surfaces, scroll fades, media controls and the connected zoom fixture.

Early integration. Chrome on the Slider fixture failed CSS-only RTL at 30% before the change. With logical positioning, the same thumb and tick move from 30% to 70%, then to 60% after a value change, and back to 40% when the rule is removed. The ten environment checks include locale override release and slot inheritance. The form screenshot showed the original range fills and centered scalar and multiple thumbs. The accessibility tree retained Volume and both Budget names. The two-subscriber probe delivered both callbacks with one reported error, then only the remaining subscriber after disconnect. Only ComposedEnvironmentObserver owns the exception handling, and only Slider owns the logical positions. No change to the Flow camera or wheel.

V-11 follow-up at 747c9907. The connected benchmark now uses the shipped Flow property controls with inherited direction. This removes the fixture's old explicit-direction Slider override. No camera or generic wheel change in this follow-up.

- Chrome DevTools MCP. Source and built package each passed all 123 Slider fixture assertions plus 35 ticks, inline and editable assertions. Sixteen extra cases on each covered horizontal and vertical, edge and center, automatic and authored thumbs, and LTR and RTL. The form had no axe violations. Real ArrowRight advanced Volume from 40 to 41, then decreased it to 40 at 60% from the left under CSS RTL. Manual slot removal, inherited language and direction change, return and reassignment moved the same Slider between 25% and 75% while formatting 1,000 and 1.000. A failing sibling reported one error and the real Slider still reformatted and recovered.
- Shared consumers. Overflow List passed 38 checks. Two Scroll Areas responded to the shared fade size (0 and 16 px), scrolling, RTL and disconnection. Tooltip replacement and cleanup passed, as did placementChecks.otherConsumers, family and multiLine (6, 10 and 2 cases). The three older Popover fixture zero-gap expectations (syntax, scrolling, defaults) also failed on the unchanged baseline in the earlier comparison. They are outside the observer repair. Color Picker and Easing Editor passed 4 and 6 nested event checks. Image Editor's handle mirrored at 25% and 75%. The media timeline stayed LTR at 6 of 24 seconds under RTL and the hidden volume control accepted 35%. These checks target the shared paths, not complete conformance of every consumer.
- Connected Chrome runs in tmp/component-verification/flow/shared/benchmarks.json (local only). All three preserved 137 paths with zero measurement changes and zero host reads at reveal. Maximum endpoint error was below 0.00019 CSS px. The camera check passed. The wheel streams are synthetic. With virtualization enabled, p95/worst intervals in ms were 23/77 during lint, 25/305 after lint, and 19/28 with long-frame and direction instrumentation. In the instrumented run Slider read its direction getter zero times. The longest animation frame across the whole instrumented run took 464 ms, of which 450 ms preceded render start. Compact transitions with virtualization had 30 ms p95 and a 59 ms maximum on that run. The performance outliers are unresolved. The data does not establish a single cause.
- npm test passed 6,638 with 3 skipped. Type checking including framework consumers, lint and the library build passed. Zero binding files regenerated. Local logs are in tmp/component-verification/flow/shared/. This closes the two shared regressions for C-11. The earlier Slider checklist's separate editable-field and documentation gates remain outside this change.

Storybook build passed. The shared-consumer changes introduce no new property, part, binding or documentation example.

### Issue #61 – mounting dense inline Sliders

Starting at c619fdc3, the next open issue [#61](https://github.com/tweakpad/ui/issues/61) reopens C-11 / V-11 for mount specifically. Direct Spec Blocks project and Slider recheck, UI Library 747c9907, Foundation §4.5 and sec-148-slider, Component Library ucl17-slider-h and Widgets §6.3. Rechecked the local thumb/SliderThumb.tsx at 5b495488d. Its inline-start position follows direction and resize observation depends on whether a measured inset is needed. Preserve the shared Slider root and thumb, the range, output association, adjacent Input, tick recipe, Flow panel and shipped property controls. No public change.

Before implementation the issue's four 90-node mounts in Chrome returned 225 controls, zero Slider direction reads and 900 root updates per run. All 225 control widths and centered thumbs were read. Attribute-free inherited cases took 614 and 736 ms with 6 ms forced style and layout in each dominant frame. Explicit cases took 821 and 826 ms. Plan: exercise inherited LTR and RTL with nested overrides, runtime change, all 225 thumb positions, call counts on mount and the 137-wire graph. Recheck live alignment and tick changes, resize, form and output associations, real arrow keys and media dependencies. Use the existing Slider lifecycle and measure only geometry that affects rendering.

Early integration for #61. The diff keeps measurement in TpSlider, the only owner of tick thinning and edge insets. Its initial updated callback already discovers Slider Thumbs. The first source runs after the change dropped from 900 to 450 root updates and 450 to 225 thumb updates, without reading Slider direction. benchmarkSliderMount checked 225 centers per direction under the real Flow controls. Existing geometry, forms, environment, composition, and media extension assertions passed. The 16-case geometry sweep covered two directions, both orientations and alignments, with automatic and authored thumbs.

V-11 source results. Chrome DevTools MCP at 1× CPU on the same local fixture. In the issue's explicit, inherited, inherited, explicit sequence the four elapsed times after this change were 519, 446, 446 and 371 ms versus 821, 614, 736 and 826 ms before. Both versions read Slider direction zero times. The dominant long frame in the two inherited runs reported forced style and layout rounded to 0 ms after, 6 ms before. These are local, instrumented samples, not timing thresholds. With the shipped property controls, the new benchmark passed at 449 ms LTR and 432 ms RTL. A separate performance trace with background build work reported DOM Size, no Forced Reflow insight. Its two large style recalculations affected 10,083 elements each at 55 and 58 ms. The two mount passes still take hundreds of milliseconds.

The same fixture with 137 wires preserved all paths, no measurement changes, maximum endpoint error below 0.00019 CSS px. Synthetic wheel intervals had p95/worst 20/23 ms without culling and 19/20 ms with culling. Scripted sweeps still saw long outliers (449 ms maximum). Scope here is mount, not eliminating all zoom gaps. Raw measurements and the DevTools summary are local only in tmp/component-verification/flow/issue-61/results.json and trace-summary.txt.

Slider source assertions passed 126 plus 35 ticks, inline and edit cases. Reconnect preserved output associations on both authored and automatic thumbs. At 700 and 150 px widths the same slider had 101 and 21 ticks, dropping to zero when disabled. Re-enabling ticks and edge alignment restored 21 ticks and the edge position. Real ArrowRight on Volume went 40 to 41 with the LTR override inside RTL, then 41 to 40 when inheriting RTL. The form screenshot showed centered thumbs and mirrored fills, the accessibility tree retained labels, and axe found no form violations. No screen reader claim.

Consumer checks passed. Color Picker (25 checks, initial-value case on fresh load because nested editing mutates the picker), Easing Editor (30 checks), Image Editor (25% to 75% under CSS RTL), media (timeline LTR at 6 of 24 seconds and volume value 35). Slider geometry addresses the same alignment and tick paths used by Flow's controls and inspector. No new public surface or docs work. The historical pending Slider editable-field record is separate from the Flow C-11 mount claim.

Packaged library rerun. benchmarkSliderMount passed both directions (525 and 445 ms), 450 updates, zero Slider direction reads each. All 161 Slider fixture assertions, 16 extra geometry cases and both reconnect cases passed. Unit suite 6,638 passed, 3 skipped. Lint, typecheck including framework projects, independent TypeScript semantic checks for the two edited fixtures and library build passed. The bundled change is covered by .changeset/slider-mount.md.

Storybook build passed. The Flow record checker permits completion of this mount regression. The older Slider record still has pending C-16 through C-21 and V-13 through V-19.
