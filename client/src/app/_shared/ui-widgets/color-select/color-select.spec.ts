import { ComponentFixture, TestBed } from '@angular/core/testing';
import { COLORS, colorMapping } from '@_shared/utils';
import { click, queryAll } from '@testing/dom';
import { ColorSelect } from './color-select';

describe('ColorSelect', () => {
  let component: ColorSelect;
  let fixture: ComponentFixture<ColorSelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ColorSelect],
    }).compileComponents();

    fixture = TestBed.createComponent(ColorSelect);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  const swatches = () => queryAll<HTMLButtonElement>(fixture, '[role="radio"]');
  const swatchFor = (color: string) =>
    swatches().find((swatch) => swatch.getAttribute('aria-label') === color);

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders one swatch per palette colour', () => {
    expect(swatches()).toHaveLength(COLORS.length);
    expect(
      swatches().map((swatch) => swatch.getAttribute('aria-label')),
    ).toEqual(COLORS);
  });

  it('paints each swatch with its own colour class', () => {
    for (const swatch of swatches()) {
      const color = swatch.getAttribute('aria-label')!;
      expect(swatch.className).toContain(colorMapping[color]);
    }
  });

  it('defaults to gray', () => {
    expect(component.value()).toBe('gray');
    expect(swatchFor('gray')?.getAttribute('aria-checked')).toBe('true');
  });

  it('marks exactly one swatch as checked', () => {
    const checked = swatches().filter(
      (swatch) => swatch.getAttribute('aria-checked') === 'true',
    );

    expect(checked).toHaveLength(1);
  });

  it('selects the clicked colour', async () => {
    await click(fixture, '[aria-label="red"]');

    expect(component.value()).toBe('red');
    expect(swatchFor('red')?.getAttribute('aria-checked')).toBe('true');
  });

  it('moves the selection rather than adding to it', async () => {
    await click(fixture, '[aria-label="red"]');
    await click(fixture, '[aria-label="blue"]');

    expect(component.value()).toBe('blue');
    expect(
      swatches().filter(
        (swatch) => swatch.getAttribute('aria-checked') === 'true',
      ),
    ).toHaveLength(1);
  });

  it('reflects a value written from outside, so it works as a form control', async () => {
    component.value.set('teal');
    await fixture.whenStable();

    expect(swatchFor('teal')?.getAttribute('aria-checked')).toBe('true');
  });

  it('exposes the group as a radiogroup for assistive tech', () => {
    expect(
      fixture.nativeElement.querySelector('[role="radiogroup"]'),
    ).not.toBeNull();
  });
});
