import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatusSettings } from './status-settings';

describe('StatusSettings', () => {
  let component: StatusSettings;
  let fixture: ComponentFixture<StatusSettings>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusSettings]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StatusSettings);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
