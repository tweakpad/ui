---
'@tweakpad/ui': patch
---

Flow now keeps full detail at every zoom by default. Set `detail-zoom="0.3"` to opt into the previous threshold. Offscreen culling remains enabled independently. Panels mount directly with their controls. In compact mode, editors crossfade with decorative skeletons while their rows keep their height.

Controls share observation of common ancestors. A failing subscriber no longer interrupts updates to its siblings. Slider thumbs and ticks follow the track's writing direction even when a stylesheet changes it.

Flow waits for measured panel anchors before drawing a connection. Moving inside the rendered area reuses the graph and its paths. Nearby wires stay mounted through zoom reversals even if their nodes leave the viewport.

The `data-lod` markers now live on the Flow and FlowNode hosts. The public `lod` properties are unchanged.
