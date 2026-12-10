# Architectural Arrival Implementation Plan

Goal: replace the electrical-room opening with a dark villa and landscaped arrival, teach lighting through one gesture, preserve wellness, and integrate project/about content into a full-screen composition.
Architecture: retain the bounded R3F photographic renderer and request-isolated Zustand store. Add an explicit arrival state and calibrated exterior lighting regions. Keep native semantic controls available through focus and an unobtrusive controls disclosure. Preserve media and backend workflows.

- [x] Add failing arrival behavior tests: fresh entrance dark, first activation lights arrival groups, navigation does not reset deliberate lighting.
- [x] Generate a full-building dusk/night architectural plate with separated facade, landscape, entrance and interior sources; save optimized desktop/mobile derivatives and exact prompt provenance.
- [x] Implement arrival state/actions in the experience store; use them for the first photographic tap and accessible entry action.
- [x] Calibrate exterior fields and replace broad shared emitter blending with scene-specific spatial ownership. Preserve the wellness shader branch.
- [x] Simplify controls into image interaction plus accessible disclosure; add a direct TV surface activation.
- [x] Replace corner dialogs with centered full-screen editorial panels, refine Persian copy and two-control navigation.
- [x] Add bounded depth/reveal transitions, obey reduced motion, abort image requests and dispose retired textures.
- [x] Build, lint, unit/browser checks and desktop/mobile screenshots. Do not publish.

Execution: inline in the current checkout, as requested. Preserve unrelated existing changes and do not commit or publish this review revision.
