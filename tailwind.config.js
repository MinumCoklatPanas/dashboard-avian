/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
    './features/**/*.{js,jsx}',
    './lib/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        background: '#f8fafc',
        surface: '#ffffff',
        'surface-container-lowest': '#ffffff',
        'surface-container-low': '#f1f5f9',
        'surface-container': '#ffffff',
        'surface-container-high': '#f1f5f9',
        'surface-container-highest': '#e2e8f0',
        'on-surface': '#0f172a',
        'on-surface-variant': '#475569',
        outline: '#cbd5e1',
        'outline-variant': '#e2e8f0',
        primary: '#0f172a',
        'on-primary': '#ffffff',
        'primary-container': '#f1f5f9',
        'on-primary-container': '#0f172a',
        secondary: '#475569',
        'on-secondary': '#ffffff',
        'secondary-container': '#f8fafc',
        'on-secondary-container': '#0f172a',
        error: '#dc2626',
        tertiary: '#d97706',
      },
      borderRadius: {
        lg: '0.375rem',
        xl: '0.5rem',
      },
      spacing: {
        'gutter-lg': '24px',
        'card-gap': '20px',
      },
      fontFamily: {
        body: ['Century Gothic', 'CenturyGothic', 'AppleGothic', 'sans-serif'],
        'body-sm': ['Century Gothic', 'CenturyGothic', 'AppleGothic', 'sans-serif'],
        'label-mono': ['Century Gothic', 'CenturyGothic', 'AppleGothic', 'sans-serif'],
        'headline-lg': ['Century Gothic', 'CenturyGothic', 'AppleGothic', 'sans-serif'],
        'headline-md': ['Century Gothic', 'CenturyGothic', 'AppleGothic', 'sans-serif'],
        'display-lg': ['Century Gothic', 'CenturyGothic', 'AppleGothic', 'sans-serif'],
      },
      fontSize: {
        'headline-lg': ['36px', { lineHeight: '44px', fontWeight: '600' }],
        'headline-md': ['28px', { lineHeight: '36px', fontWeight: '600' }],
        'display-lg': ['56px', { lineHeight: '64px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'body-sm': ['16px', { lineHeight: '24px', fontWeight: '400' }],
      },
    },
  },
  plugins: [],
};
