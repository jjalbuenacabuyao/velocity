import { isApplePlatform } from '@_shared/utils/platform';

const TYPED_INTO =
  'input, textarea, select, [contenteditable="true"], [role="combobox"]';

export function isSearchShortcut(event: KeyboardEvent): boolean {
  const modifier = isApplePlatform()
    ? event.metaKey && !event.ctrlKey
    : event.ctrlKey && !event.metaKey;

  return (
    modifier &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === 'k'
  );
}

/** A letter pressed on the page itself, not typed or meant for a menu. */
export function isPageShortcut(event: KeyboardEvent, letter: string): boolean {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
    return false;
  }
  if (event.key.toLowerCase() !== letter) return false;

  const target = event.target instanceof Element ? event.target : null;
  return !target?.closest(`${TYPED_INTO}, .cdk-overlay-container`);
}
