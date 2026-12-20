import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { Logo } from '@_shared/ui-widgets/logo/logo';
import { AccessPreview } from './access-preview/access-preview';
import { ProductWindow } from './product-window/product-window';
import { Screenshot } from './screenshot/screenshot';

@Component({
  selector: 'vel-home',
  imports: [
    RouterLink,
    HlmButtonImports,
    Logo,
    ProductWindow,
    AccessPreview,
    Screenshot,
  ],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {}
