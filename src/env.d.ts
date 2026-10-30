// `flourish:*` imports are aliases chosen at build time from the flags (see astro.config.ts): the real
// component when the flag is on, an empty one when it is off. They are typed as the real component.
declare module 'flourish:scenery' {
  const Scenery: typeof import('./enhancements/scenery/Scenery.astro').default;
  export default Scenery;
}

declare module 'flourish:cat' {
  const Cat: typeof import('./enhancements/cat/Cat.astro').default;
  export default Cat;
}

declare module 'flourish:egg' {
  const Egg: typeof import('./enhancements/easter-egg/Egg.astro').default;
  export default Egg;
}
