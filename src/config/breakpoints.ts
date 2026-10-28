// The only place breakpoints are defined. Every CSS @media pixel value must equal one of these.
export const phone = 560; // phone: width <= 560px
// wide: width >= 1060px (the sticky-cat threshold); narrow is in between. The cat pins in the 70px gutter
// (--cat-gutter) beside the 900px column, so this is 900 + 2 x 70 plus room for a scrollbar.
export const catPin = 1060;
