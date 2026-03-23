import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTanStackQuery, QueryClient } from '@tanstack/angular-query-experimental';
import { WorkspaceRepo } from '@core/services';

import { WorkspaceSwitcher } from './workspace-switcher';

describe('WorkspaceSwitcher', () => {
  let component: WorkspaceSwitcher;
  let fixture: ComponentFixture<WorkspaceSwitcher>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkspaceSwitcher],
      providers: [
        provideRouter([]),
        provideTanStackQuery(new QueryClient()),
        {
          provide: WorkspaceRepo,
          useValue: {
            getMyWorkspaces: () => Promise.resolve([]),
          },
        },
      ],
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkspaceSwitcher);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
