import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { lucideInbox } from '@ng-icons/lucide';
import { textOf } from '@testing/dom';
import { EmptyState } from './empty-state';

describe('EmptyState', () => {
  let fixture: ComponentFixture<EmptyState>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmptyState],
    }).compileComponents();

    fixture = TestBed.createComponent(EmptyState);
    fixture.componentRef.setInput('title', 'No issues yet');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders the title', () => {
    expect(fixture.nativeElement.textContent).toContain('No issues yet');
  });

  it('renders the description only when one is given', async () => {
    expect(textOf(fixture, '[hlmemptydescription]')).toBeNull();

    fixture.componentRef.setInput('description', 'Create one to get started');
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain(
      'Create one to get started',
    );
  });

  it('renders the icon only when one is given', async () => {
    expect(fixture.nativeElement.querySelector('ng-icon')).toBeNull();

    fixture.componentRef.setInput('icon', lucideInbox);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('ng-icon')).not.toBeNull();
  });

  it('updates when the title changes', async () => {
    fixture.componentRef.setInput('title', 'Nothing here');
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('Nothing here');
    expect(fixture.nativeElement.textContent).not.toContain('No issues yet');
  });
});

describe('EmptyState projected content', () => {
  @Component({
    imports: [EmptyState],
    template: `<vel-empty-state title="Empty">
      <button type="button">Create issue</button>
    </vel-empty-state>`,
  })
  class Host {}

  it('projects an action into the content slot', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();

    expect(
      fixture.nativeElement.querySelector('button')?.textContent,
    ).toContain('Create issue');
  });
});
