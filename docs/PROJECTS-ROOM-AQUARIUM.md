# Projects room: approved aquarium artwork

The approved artwork is served as `public/scenes/lounge-aquarium-v1.webp` and its 960px mobile sibling. The previous lounge plates remain intact.

The four lighting controls now map to TV wall, tree alcove, aquarium and seating. The aquarium glass has its own photo-space mask and click region. It dims independently of the wall and the TV. The TV projection corners are fitted to the new screen, and its existing power switch remains independent of room lighting.

`lounge-atmosphere.ts` supplies the localized relighting masks, rising bubble stream and candle effects. Candle wax, flames and the local tabletop light pool are preserved regardless of electrical switch state. Small flame displacement and glow variation share the photograph clock. Aquarium bubbles rise within the tank and follow aquarium brightness. These effects use the existing 30 fps demand-render schedule; no listeners, timers, textures or dependencies were added for animation. Reduced motion freezes the shared clock; hidden tabs stop the scene schedule.

The mobile plate span is widened so both TV and aquarium fit in the scene. Photo-space masking approximates light removal; this is not a physically rendered set of independent lighting passes. The WebGL-loss fallback remains a static photograph.

Validation for this update: TypeScript check only, at the user's request to avoid test suites. No browser or physical-device performance verification was performed in this update. Work remains local.
