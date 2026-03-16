import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddMemberButton } from './add-member-button';

describe('AddMemberButton', () => {
  let component: AddMemberButton;
  let fixture: ComponentFixture<AddMemberButton>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddMemberButton]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddMemberButton);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
