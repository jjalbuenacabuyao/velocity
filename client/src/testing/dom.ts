import { ComponentFixture } from '@angular/core/testing';

/** Trimmed text content of the first element matching `selector`, or null. */
export function textOf(
  fixture: ComponentFixture<unknown>,
  selector: string,
): string | null {
  const element = (fixture.nativeElement as HTMLElement).querySelector(
    selector,
  );

  return element?.textContent?.trim() ?? null;
}

/** Trimmed text content of every element matching `selector`. */
export function textsOf(
  fixture: ComponentFixture<unknown>,
  selector: string,
): string[] {
  return Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll(selector),
  ).map((element) => element.textContent?.trim() ?? '');
}

export function query<T extends Element = HTMLElement>(
  fixture: ComponentFixture<unknown>,
  selector: string,
): T | null {
  return (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
}

export function queryAll<T extends Element = HTMLElement>(
  fixture: ComponentFixture<unknown>,
  selector: string,
): T[] {
  return Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll<T>(selector),
  );
}

/** Clicks the first element matching `selector` and awaits stability. */
export async function click(
  fixture: ComponentFixture<unknown>,
  selector: string,
): Promise<void> {
  const element = query(fixture, selector);
  if (!element) throw new Error(`No element matched "${selector}"`);

  element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await fixture.whenStable();
}

/** Sets an input's value and fires the events Angular forms listen for. */
export async function typeInto(
  fixture: ComponentFixture<unknown>,
  selector: string,
  value: string,
): Promise<void> {
  const element = query<HTMLInputElement | HTMLTextAreaElement>(
    fixture,
    selector,
  );
  if (!element) throw new Error(`No element matched "${selector}"`);

  element.value = value;
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  await fixture.whenStable();
}
