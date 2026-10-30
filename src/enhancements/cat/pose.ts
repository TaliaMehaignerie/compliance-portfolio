// Puts one of the cat's poses into its markup. Shared by the purr and (through the controller) whatever
// else drives the cat, so there is one place that swaps the art, the pose attribute, the contact
// shadow's size and the box the button covers.
import { poseVars } from './markup.ts';
import { poses, type PoseName } from './poses.ts';

export function showPose(root: HTMLElement, name: PoseName) {
  const group = root.querySelector('[data-cat-pose-art]');
  // A name the cat has no pose for (a holder's typo) changes nothing.
  if (!group || !(name in poses)) return;
  group.innerHTML = poses[name];
  root.setAttribute('data-cat-pose', name);
  for (const [property, value] of Object.entries(poseVars(name))) root.style.setProperty(property, value);
}
