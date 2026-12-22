import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';

interface PlaceholderRouteData {
  pageTitle?: string;
  pageDescription?: string;
  icon?: string;
}

@Component({
  selector: 'app-customer-portal-placeholder',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="slp-card p-8 sm:p-10 flex flex-col items-center text-center gap-4">
      <div
        class="w-16 h-16 rounded-full bg-sapphire-container text-sapphire flex items-center justify-center"
      >
        <span class="material-symbols-outlined text-[30px]" aria-hidden="true">
          {{ routeData().icon || 'dashboard_customize' }}
        </span>
      </div>

      <h1 class="font-headline text-headline-lg text-sapphire">
        {{ routeData().pageTitle || 'صفحة قيد التطوير' }}
      </h1>

      <p class="font-body text-body-lg text-on-surface-variant max-w-lg">
        {{
          routeData().pageDescription ||
            'هذه الصفحة مجهزة ضمن هيكل بوابة العميل وسيتم استكمال ربطها في المرحلة القادمة.'
        }}
      </p>

      <a
        routerLink="/customer/dashboard"
        class="mt-2 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-sapphire text-white font-label text-label-lg hover:bg-sapphire-light transition-colors"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
        <span>العودة إلى الرئيسية</span>
      </a>
    </section>
  `,
})
export class CustomerPortalPlaceholderComponent {
  private readonly route = inject(ActivatedRoute);

  readonly routeData = toSignal(
    this.route.data.pipe(map((data) => data as PlaceholderRouteData)),
    { initialValue: this.route.snapshot.data as PlaceholderRouteData }
  );
}
