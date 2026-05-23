import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Sidebar } from './sidebar/sidebar';
import { Header } from './header/header';
import { HlmSidebarImports } from '@spartan-ng/helm/sidebar';

@Component({
  selector: 'vel-shell',
  imports: [Sidebar, Header, HlmSidebarImports],
  templateUrl: './shell.html',
  styleUrl: './shell.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {}
