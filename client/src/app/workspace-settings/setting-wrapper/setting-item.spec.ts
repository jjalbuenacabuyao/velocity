import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SettingWrapper } from './setting-wrapper';

describe('SettingWrapper', () => {
  let component: SettingWrapper;
  let fixture: ComponentFixture<SettingWrapper>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SettingWrapper],
    }).compileComponents();

    fixture = TestBed.createComponent(SettingWrapper);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
