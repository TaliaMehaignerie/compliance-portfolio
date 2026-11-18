// The tool-state assertions the capture script makes at each beat, kept as pure functions so
// they are tested without a browser. Each returns an error message, or undefined when it holds.
// The wording matches what the live tool says; if the tool changes it, the run aborts rather
// than capturing a frame that no longer shows the beat.

const norm = (text: string): string => text.replace(/\s+/g, ' ').replace(/[\u2018\u2019]/g, "'").trim();

// Beat 1: the home page shows its title, the ODP explainer and the four "How it works" steps. A frame of a
// page that has lost any of them would not show the overview.
export const overviewParts = [
  'NIST SP 800-53 Browser & Compliance Workbench',
  'See it with sample data',
  "What's an ODP?",
  'How it works',
  'Choose your baseline',
  'Decide the parameters',
  'Record status and evidence',
  'Track progress and export',
];
export function checkOverview(pageText: string): string | undefined {
  const text = norm(pageText);
  const missing = overviewParts.filter((part) => !text.includes(part));
  return missing.length ? `the home page does not show ${missing.map((part) => `"${part}"`).join(', ')}` : undefined;
}

// Beat 4: the tool refuses "compliant" while a parameter is undecided and the status stays put.
export function checkHardBlock(state: { gateVisible: boolean; gateText: string; saveDisabled: boolean; summary: string }): string | undefined {
  if (!state.gateVisible) return 'the hard-block message is not showing';
  if (!/cannot mark compliant/i.test(norm(state.gateText))) return `the hard-block message does not say "Cannot mark compliant" (it says "${norm(state.gateText)}")`;
  if (!state.saveDisabled) return 'Save status is enabled while the control is blocked';
  if (!/status not recorded/i.test(norm(state.summary))) return `the status changed during the block (summary: "${norm(state.summary)}")`;
  return undefined;
}

// Beat 5: both parameters are decided and the block message is gone.
export function checkSecondOdpDecided(state: { gateVisible: boolean; summary: string }): string | undefined {
  if (!/\b2 of 2 parameters set\b/i.test(norm(state.summary))) return `expected "2 of 2 parameters set" (summary: "${norm(state.summary)}")`;
  if (state.gateVisible) return 'the hard-block message is still showing after the second parameter was decided';
  return undefined;
}

// Beat 6: the status advanced to compliant.
export function checkStatusAdvanced(summary: string): string | undefined {
  return /status compliant\b/i.test(norm(summary)) ? undefined : `the status did not advance to compliant (summary: "${norm(summary)}")`;
}

// "1 of 300 items compliant in the Moderate baseline." -> 1
export function parseCompliantCount(dashboardText: string): number | undefined {
  const match = /\b(\d+) of \d+ items compliant\b/i.exec(norm(dashboardText));
  return match ? Number(match[1]) : undefined;
}

// Beat 8: the dashboard count rose by exactly one.
export function checkDashboardRose(before: number | undefined, afterText: string): string | undefined {
  const after = parseCompliantCount(afterText);
  if (before === undefined || after === undefined) return 'could not read the compliant count from the dashboard';
  return after === before + 1 ? undefined : `expected the compliant count to rise from ${before} to ${before + 1}, found ${after}`;
}
