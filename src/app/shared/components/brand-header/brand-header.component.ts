import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-brand-header',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './brand-header.component.html',
  styleUrl: './brand-header.component.scss',
})
export class BrandHeaderComponent {
  readonly supportNumber = input<string>('19842');
  readonly homeRoute = input<string>('/auth/login');
}
