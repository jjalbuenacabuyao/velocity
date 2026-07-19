import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChangeThumbnailDialog } from './change-thumbnail-dialog';

describe('ChangeThumbnailDialog', () => {
  let component: ChangeThumbnailDialog;
  let fixture: ComponentFixture<ChangeThumbnailDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChangeThumbnailDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(ChangeThumbnailDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
