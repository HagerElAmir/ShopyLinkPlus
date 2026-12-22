import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BrandHeaderComponent } from '../../../../shared/components';

interface BrandHighlight {
  icon: string;
  title: string;
  description: string;
}

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [RouterOutlet, BrandHeaderComponent],
  templateUrl: './auth-layout.component.html',
  styleUrl: './auth-layout.component.scss',
})
export class AuthLayoutComponent {
  readonly currentYear = new Date().getFullYear();

  readonly highlights: readonly BrandHighlight[] = [
    {
      icon: 'all_inclusive',
      title: 'نقاط يومية مدى الحياة',
      description: 'كل كارت مفعّل يضيف نقاطاً يومية تلقائياً إلى رصيدك.',
    },
    {
      icon: 'confirmation_number',
      title: 'استبدال فوري للقسائم',
      description: 'أصدر قسيمة خصم برمز QR واصرفها في الفروع فوراً.',
    },
    {
      icon: 'swap_horiz',
      title: 'تحويل نقاط ذكي بين الأصدقاء',
      description: 'حوّل أي رصيد برقم الموبايل برسوم 0% وتأكيد لحظي.',
    },
  ];
}
