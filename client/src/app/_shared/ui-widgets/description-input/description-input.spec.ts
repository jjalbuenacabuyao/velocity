import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DescriptionInput } from './description-input';

describe('DescriptionInput', () => {
  let component: DescriptionInput;
  let fixture: ComponentFixture<DescriptionInput>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DescriptionInput],
    }).compileComponents();

    fixture = TestBed.createComponent(DescriptionInput);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('description', '');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
