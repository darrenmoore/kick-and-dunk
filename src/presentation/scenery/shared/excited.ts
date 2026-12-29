/**
 * For the shader of a crowd, in place of `cheer`: people begin to hop one by one as the match gets more exciting, until nearly
 * everybody does. Needs `excited` and `cheer` as uniforms and `beat` as an attribute. It is never more than 1, so whoever stays
 * under the edge of the pitch in the biggest cheer does here too.
 */
export const HOPPING = 'max(cheer, 0.7 * smoothstep(0.0, 0.3, excited * 1.3 - fract(beat * 1.7)))';
