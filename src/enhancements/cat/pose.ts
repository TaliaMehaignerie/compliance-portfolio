// Puts one of the cat's poses into its markup. Shared by the motion module and the purr (and, through
// the controller, whatever else drives the cat), so there is one place that swaps the art, the pose
// attribute and the contact shadow's size.
import { poses, shadows, type PoseName } from './poses.ts';

export function showPose(root: HTMLElement, name: PoseName) {
  const group = root.querySelector('[data-cat-pose-art]');
  // A name the cat has no pose for (a holder's typo) changes nothing.
  if (!group || !(name in poses)) return;
  group.innerHTML = poses[name];
  root.setAttribute('data-cat-pose', name);
  const shadow = shadows[name];
  root.style.setProperty('--cat-shadow-left', String(shadow.cx - shadow.rx));
  root.style.setProperty('--cat-shadow-width', String(shadow.rx * 2));
  root.style.setProperty('--cat-shadow-strength', String(shadow.opacity));
}
