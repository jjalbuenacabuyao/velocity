import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { TeamMutations } from '@core/mutations';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { NewTeamDialog } from './new-team-dialog';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';

describe('NewTeamDialog', () => {
  let component: NewTeamDialog;
  let fixture: ComponentFixture<NewTeamDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewTeamDialog, BrowserAnimationsModule],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideTanStackQuery(new QueryClient()),
        { provide: MatDialogRef, useValue: { close: () => {} } },
        { provide: MAT_DIALOG_DATA, useValue: { workspaceId: 1 } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NewTeamDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
