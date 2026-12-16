import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DonePercentageInput } from './done-percentage-input';

describe('DonePercentageInput', () => {
  let component: DonePercentageInput;
  let fixture: ComponentFixture<DonePercentageInput>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DonePercentageInput],
    }).compileComponents();

    fixture = TestBed.createComponent(DonePercentageInput);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('donePercentage', 40);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('emits a valid whole-number percentage on blur', async () => {
    const emitted: number[] = [];
    component.donePercentageChanged.subscribe((value) => emitted.push(value));
    const input = fixture.nativeElement.querySelector(
      'input',
    ) as HTMLInputElement;

    input.value = '75';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    expect(emitted).toEqual([75]);
  });

  it('reverts invalid values without emitting', async () => {
    const emitted: number[] = [];
    component.donePercentageChanged.subscribe((value) => emitted.push(value));
    const input = fixture.nativeElement.querySelector(
      'input',
    ) as HTMLInputElement;

    input.value = '101';
    input.dispatchEvent(new Event('input'));
    // Let change detection settle on the typed value before blurring. A browser
    // runs CD per event, so without this the `[value]` binding never observes
    // '101' and the revert back to '40' looks like a no-op change.
    await fixture.whenStable();

    input.dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    expect(emitted).toEqual([]);
    expect(input.value).toBe('40');
  });

  it('renders a calculated value without an editor when read-only', async () => {
    fixture.componentRef.setInput('readOnly', true);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('input')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('40%');
    expect(
      fixture.nativeElement.querySelector(
        '[title="Calculated from sub-issues"]',
      ),
    ).not.toBeNull();
  });
});
