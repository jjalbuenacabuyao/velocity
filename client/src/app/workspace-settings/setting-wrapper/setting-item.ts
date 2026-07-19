import { Component } from '@angular/core';

@Component({
  selector: 'vel-setting-item',
  imports: [],
  templateUrl: './setting-item.html',
  styleUrl: './setting-item.css',
  host: {
    class:
      'block border first:rounded-tl-md first:rounded-tr-md last:rounded-bl-md last:rounded-br-md only:rounded-md not-first:border-t-0',
  },
})
export class SettingItem {}
