import { ComponentFixture, TestBed } from '@angular/core/testing';
import { priorityLevelIconMapping } from '@_shared/utils';
import { click, queryAll } from '@testing/dom';
import { PriorityIconSelect } from './priority-icon-select';

describe('PriorityIconSelect', () => {
  let component: PriorityIconSelect;
  let fixture: ComponentFixture<PriorityIconSelect>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PriorityIconSelect],
    }).compileComponents();

    fixture = TestBed.createComponent(PriorityIconSelect);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  const options = () => queryAll<HTMLButtonElement>(fixture, '[role="radio"]');
  const optionFor = (icon: string) =>
    options().find((option) => option.getAttribute('aria-label') === icon);

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('offers every icon in the mapping', () => {
    expect(
      options().map((option) => option.getAttribute('aria-label')),
    ).toEqual(Object.keys(priorityLevelIconMapping));
  });

  it('renders an icon inside each option', () => {
    expect(queryAll(fixture, 'ng-icon')).toHaveLength(options().length);
  });

  it('defaults to the neutral chevrons icon', () => {
    expect(component.value()).toBe('chevrons-up-down');
    expect(optionFor('chevrons-up-down')?.getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('selects the clicked icon', async () => {
    await click(fixture, '[aria-label="zap"]');

    expect(component.value()).toBe('zap');
    expect(optionFor('zap')?.getAttribute('aria-checked')).toBe('true');
  });

  it('keeps exactly one option checked', async () => {
    await click(fixture, '[aria-label="zap"]');
    await click(fixture, '[aria-label="flag"]');

    expect(component.value()).toBe('flag');
    expect(
      options().filter(
        (option) => option.getAttribute('aria-checked') === 'true',
      ),
    ).toHaveLength(1);
  });

  it('reflects a value written from outside, so it works as a form control', async () => {
    component.value.set('signal-high');
    await fixture.whenStable();

    expect(optionFor('signal-high')?.getAttribute('aria-checked')).toBe('true');
  });

  it('exposes the group as a radiogroup for assistive tech', () => {
    expect(
      fixture.nativeElement.querySelector('[role="radiogroup"]'),
    ).not.toBeNull();
  });
});
