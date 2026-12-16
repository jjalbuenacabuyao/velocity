import { ComponentFixture, TestBed } from '@angular/core/testing';
import { StoryPointsSelection } from './story-points-selection';

describe('StoryPointsSelection', () => {
  let component: StoryPointsSelection;
  let fixture: ComponentFixture<StoryPointsSelection>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StoryPointsSelection],
    }).compileComponents();

    fixture = TestBed.createComponent(StoryPointsSelection);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('starts unset', () => {
    expect(component.selected()).toBeNull();
    expect(component.value()).toBeNull();
  });

  it('adopts the story points supplied by the parent', async () => {
    fixture.componentRef.setInput('storyPoints', 5);
    await fixture.whenStable();

    expect(component.selected()).toBe(5);
    expect(component.value()).toBe(5);
  });

  it('emits the chosen value and mirrors it into the form value', async () => {
    const emitted: (number | null)[] = [];
    component.storyPointsChanged.subscribe((value) => emitted.push(value));

    component.select(8);
    await fixture.whenStable();

    expect(emitted).toEqual([8]);
    expect(component.selected()).toBe(8);
    expect(component.value()).toBe(8);
  });

  it('treats clearing as an explicit null', async () => {
    fixture.componentRef.setInput('storyPoints', 5);
    await fixture.whenStable();
    const emitted: (number | null)[] = [];
    component.storyPointsChanged.subscribe((value) => emitted.push(value));

    component.select(undefined);
    await fixture.whenStable();

    expect(emitted).toEqual([null]);
    expect(component.selected()).toBeNull();
  });

  it('does not fight a local selection when the input repeats it', async () => {
    // The sync effect must no-op when the incoming value already matches,
    // otherwise a round trip would clobber a newer local choice.
    component.select(13);
    await fixture.whenStable();

    fixture.componentRef.setInput('storyPoints', 13);
    await fixture.whenStable();

    expect(component.selected()).toBe(13);
  });

  it('follows a later change from the parent', async () => {
    fixture.componentRef.setInput('storyPoints', 3);
    await fixture.whenStable();
    fixture.componentRef.setInput('storyPoints', 21);
    await fixture.whenStable();

    expect(component.selected()).toBe(21);
  });

  it('does not emit when the parent pushes a value', async () => {
    // Only user selection is an event; an incoming value is state.
    const emitted: (number | null)[] = [];
    component.storyPointsChanged.subscribe((value) => emitted.push(value));

    fixture.componentRef.setInput('storyPoints', 5);
    await fixture.whenStable();

    expect(emitted).toEqual([]);
  });
});
