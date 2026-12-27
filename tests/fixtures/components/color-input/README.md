# Color Input reconnection

Run these checks in Chrome DevTools MCP on the Vite server.

1. Open `/tests/fixtures/components/color-input/` and wait for `html[data-ready]`.
   Run `async () => colorInputFixture.verifyReconnect()`. Expect true. It checks three
   moves of an unchanged editor, cleanup, and an editor replaced during detachment.
2. Open `/tests/fixtures/frameworks/react/` and wait for `html[data-ready]`.
   Run `async () => reactBindings.run('panelReconnect')`. Expect every check to pass.
   The second panel starts detached. Both visits must show the full hex value,
   retain popup semantics, and restore nested Slider and Calendar parts.
3. Repeat against the build with `?built` on the first fixture and `?package` on the second.
