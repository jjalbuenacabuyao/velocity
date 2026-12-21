import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { PublicHeader } from '@_shared/ui-widgets/public-header/public-header';
import {
  Screenshot,
  SCREENSHOTS,
} from '@_shared/ui-widgets/screenshot/screenshot';
import { AccessPreview } from './access-preview/access-preview';
import { ProductWindow } from './product-window/product-window';
import { SHOTS } from './screens';

@Component({
  selector: 'vel-home',
  imports: [
    RouterLink,
    HlmButtonImports,
    PublicHeader,
    ProductWindow,
    AccessPreview,
    Screenshot,
  ],
  templateUrl: './home.html',
  styleUrls: ['../_shared/styles/public-page.css', './home.css'],
  providers: [
    { provide: SCREENSHOTS, useValue: { folder: 'home', shots: SHOTS } },
  ],
})
export class Home {}
