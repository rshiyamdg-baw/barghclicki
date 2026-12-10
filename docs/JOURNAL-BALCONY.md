# Journal balcony v2

Approved artwork: abstract painting in the left stone niche, three recessed linear fixtures, glass balustrade, a smaller Damavand view, and electrical plans in the open journal. Optimized assets are `public/scenes/journal-balcony-v2.webp` and `journal-balcony-v2-small.webp`; earlier versions are preserved.

The artwork-niche, planter and bench circuits use localized relighting and emitter masks fitted to this photograph. The Journal UI displays only these three controls. Mountain, sky and valley clicks remain non-interactive. Relighting is still an image-space approximation rather than independent physical light passes.

`journal-atmosphere.ts` anchors rising steam at the new coffee rim, animates three birds inside the sky opening, drifts the cloud texture gently away from architectural edges, and adds a faint breeze to the olive canopy interior. The trunk stays fixed. All effects share the existing photo clock and 30 fps demand-render schedule; reduced motion freezes the clock, and hidden tabs stop scheduled rendering. No new animation timers or dependencies were added.

The open-journal target and its accessible native button have moved to the new book. The button's ResizeObserver is disconnected when unmounted. Mobile framing includes most of the image.

Validation for this revision: TypeScript check passed. No test suite or browser visual check was run. Changes remain local.

November 28 refinement: Journal now uses contain-style fitting above navigation (84px top and 118px bottom reservation, scaled for short screens). Photo projection, click target and journal cue share the same image center. Journal camera zoom/parallax is disabled for stable composition. Coffee steam contrast and canopy displacement were increased; larger birds now traverse the sky near x=.618. Entrance firefly geometry/material code was removed. Typecheck passed; browser visual check could not complete because the in-app browser timed out reaching localhost and the native preview window was unavailable. Rainy landing proposal is saved separately at docs/art-proposals/arrival-rain-v1.png and is not installed.
