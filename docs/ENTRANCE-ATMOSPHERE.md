# Entrance atmosphere

The entrance photograph now has a moon, drifting cloud wisps, gentle planting movement and 26 warm fireflies. Other rooms retain their existing effects.

The first arrival click activates all four lighting circuits. Sky visibility and wind strength follow the smoothed average light level. Fireflies follow their local circuit: façade or landscape. Turning that circuit off fades its fireflies out.

## Implementation and tuning

- `src/widgets/house/lib/entrance-atmosphere.ts` contains the sky, wind and firefly shaders. `plantingMask` defines soft canopy interiors in photograph coordinates, with the origin at the top left. Wind is a small image displacement, not a simulation of separate branches; trunks and building edges stay outside the main masks. Adjust the wind amplitude `.0018` conservatively.
- The shaded crescent moon is centered at `(.695, .145)`. Two translucent cloud layers drift at different speeds over the original sky gradient. `skyBoundary` follows a conservative roof/tree silhouette; it no longer clips the sky to a horizontal band.
- `entranceInteriorParts` in `src/shared/config/lighting.ts` defines three separate click regions (atrium, terrace, right glazing). Each toggles the shared Interior circuit. The shader builds its three relighting masks from these same bounds so the middle terrace also follows Interior instead of a neighboring circuit.
- `EntranceFireflies` in `HybridCanvas.tsx` defines six light anchors. Particle seeds are deterministic, and movement runs on the GPU. Additive blending preserves the glow over the lit photograph. The particle render order follows its owning photograph so room crossfades remain layered correctly.
- All effects share the existing demand-driven 30 fps scene schedule. `EntranceFireflies.onBeforeRender` synchronizes the actual material uniforms with the photograph material. R3F copies uniform containers: mutating scalar values on the photograph does not update particle scalars automatically. Synchronizing the clock, motion, opacity and point size before drawing fixes the frozen-particle bug. No dependencies, texture downloads or independent animation timers were added. Reduced motion and motion pause stop the shared clock and frame schedule; reduced motion removes wind displacement. Hidden tabs stop the schedule. React Three Fiber owns and disposes the particle geometry/material when its photograph retires.

## Verification

`tests/e2e/entrance-atmosphere.spec.ts` checks shader errors, particle rendering, advancing GPU clock/motion uniforms, changing façade pixels between frames, reduced-motion suspension, resume, mobile overflow and retirement after navigation. A second test clicks each of the three interior regions and verifies the shared circuit toggles independently of the other lights. It captures desktop dark/lit and mobile previews in `test-results/`. Run with `npx playwright test tests/e2e/entrance-atmosphere.spec.ts` after `npm run build`.

The effects need WebGL; the existing photograph fallback stays static when WebGL is unavailable. Physical mobile GPU performance still needs device testing.
