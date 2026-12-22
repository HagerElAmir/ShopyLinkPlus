/**
 * ShopyLink Plus — Sapphire, Coral & Pearl Tailwind Theme Tokens
 */
module.exports = {
  colors: {
    sapphire: '#0F2537',
    'sapphire-light': '#16344D',
    'sapphire-container': '#EBF1FF',
    'on-sapphire-container': '#0F2537',

    coral: '#C8372D',
    'coral-hover': '#D9483B',
    'coral-container': '#FEF2F2',
    'on-coral-container': '#B91C1C',

    'mint-container': '#ECFDF5',
    'on-mint-container': '#047857',
    'amber-container': '#FFFBEB',
    'on-amber-container': '#B45309',

    primary: '#0F2537',
    'on-primary': '#FFFFFF',
    'primary-container': '#EBF1FF',
    'on-primary-container': '#0F2537',

    secondary: '#C8372D',
    'on-secondary': '#FFFFFF',
    'secondary-container': '#FEF2F2',
    'on-secondary-container': '#93000A',

    pearl: '#F7F9FC',
    surface: '#F7F9FC',
    'surface-card': '#FFFFFF',
    'surface-subtle': '#F8FAFC',
    'on-surface': '#0F172A',
    'on-surface-variant': '#637289',
    outline: '#94A3B8',
    'outline-variant': '#E2E8F0',

    error: '#B91C1C',
    'on-error': '#FFFFFF',
    'error-container': '#FEF2F2',
    'on-error-container': '#93000A',
  },
  borderRadius: {
    sm: '8px',
    DEFAULT: '12px',
    md: '16px',
    card: '16px',
    lg: '20px',
    xl: '24px',
    full: '9999px',
  },
  spacing: {
    'gutter-xs': '4px',
    'gutter-sm': '8px',
    'gutter-md': '16px',
    'gutter-lg': '24px',
    'gutter-xl': '32px',
    section: '32px',
    'page-margin': '32px',
  },
  fontFamily: {
    display: ['"Cairo"', 'sans-serif'],
    headline: ['"Cairo"', 'sans-serif'],
    title: ['"Cairo"', 'sans-serif'],
    body: ['"Cairo"', 'sans-serif'],
    label: ['"Cairo"', 'sans-serif'],
    mono: ['"JetBrains Mono"', 'monospace'],
  },
  fontSize: {
    'display-lg': ['36px', { lineHeight: '44px', letterSpacing: '0px', fontWeight: '800' }],
    'display-lg-mobile': ['28px', { lineHeight: '36px', letterSpacing: '0px', fontWeight: '800' }],
    'headline-lg': ['24px', { lineHeight: '32px', letterSpacing: '0px', fontWeight: '700' }],
    'headline-md': ['20px', { lineHeight: '28px', letterSpacing: '0px', fontWeight: '700' }],
    'title-lg': ['18px', { lineHeight: '26px', letterSpacing: '0px', fontWeight: '700' }],
    'title-md': ['16px', { lineHeight: '24px', letterSpacing: '0px', fontWeight: '700' }],
    'body-lg': ['16px', { lineHeight: '26px', letterSpacing: '0px', fontWeight: '500' }],
    'body-md': ['14px', { lineHeight: '22px', letterSpacing: '0px', fontWeight: '500' }],
    'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '700' }],
    'label-md': ['12px', { lineHeight: '16px', letterSpacing: '0px', fontWeight: '700' }],
    'label-sm': ['11px', { lineHeight: '14px', letterSpacing: '0px', fontWeight: '600' }],
    'mono-md': ['14px', { lineHeight: '20px', letterSpacing: '0.5px', fontWeight: '600' }],
    'mono-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.5px', fontWeight: '600' }],
  },
  boxShadow: {
    card: '0 4px 20px -2px rgba(15, 37, 55, 0.06), 0 1px 3px rgba(15, 37, 55, 0.04)',
  },
  transitionDuration: {
    'state-change': '150ms',
    'surface-enter': '250ms',
  },
};
