import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TagSettings } from './tag-settings';

describe('TagSettings', () => {
  let component: TagSettings;
  let fixture: ComponentFixture<TagSettings>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TagSettings],
    }).compileComponents();

    fixture = TestBed.createComponent(TagSettings);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
