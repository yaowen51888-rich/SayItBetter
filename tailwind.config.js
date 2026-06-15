/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // 设计系统 - 画布与表面 (oklch warm tones)
        canvas: '#f9f5ee',
        surface: '#fdfbf7',
        'surface-soft': '#f5f1ea',
        'surface-card': '#f0ece4',
        'surface-strong': '#e5e0d6',

        // 设计系统 - 文本色
        ink: '#1a1715',
        'body-strong': '#2c2824',
        body: '#4a4440',
        muted: '#7a746c',
        'muted-soft': '#a09a90',

        // 设计系统 - 边框
        hairline: '#ddd8d0',
        'hairline-soft': '#eae5dd',

        // accent 色 (oklch 64% 0.13 28 → warm brown-orange)
        accent: '#b06030',
        'accent-light': '#d0885a',
        'accent-bg': 'rgba(176, 96, 48, 0.08)',
        'accent-bg-strong': 'rgba(176, 96, 48, 0.14)',

        // diff 颜色
        'diff-removed': 'rgba(180, 60, 40, 0.10)',
        'diff-removed-text': '#8b2c1a',
        'diff-added': 'rgba(40, 140, 80, 0.10)',
        'diff-added-text': '#1a6b3a',

        // 品牌色（保留兼容）
        'brand-pink': '#ff4d8b',
        'brand-teal': '#1a3a3a',

        // 语义色
        success: '#22c55e',
        warning: '#f59e0b',
        error: '#d44030',
      },
      fontFamily: {
        display: ['Georgia', '"Iowan Old Style"', 'serif'],
        body: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['ui-monospace', '"IBM Plex Mono"', 'Menlo', 'monospace'],
      },
      fontSize: {
        'display-xl': ['72px', { lineHeight: '1', letterSpacing: '-2.5px', fontWeight: '500' }],
        'display-lg': ['56px', { lineHeight: '1.05', letterSpacing: '-2px', fontWeight: '500' }],
        'display-md': ['40px', { lineHeight: '1.1', letterSpacing: '-1px', fontWeight: '500' }],
        'display-sm': ['32px', { lineHeight: '1.08', letterSpacing: '-0.5px', fontWeight: '500' }],
        'title-lg': ['24px', { lineHeight: '1.3', letterSpacing: '-0.3px', fontWeight: '500' }],
        'title-md': ['18px', { lineHeight: '1.4', fontWeight: '500' }],
        'title-sm': ['16px', { lineHeight: '1.4', fontWeight: '600' }],
        'body-md': ['16px', { lineHeight: '1.65', fontWeight: '400' }],
        'body-sm': ['14px', { lineHeight: '1.55', fontWeight: '400' }],
        'caption': ['13px', { lineHeight: '1.4', fontWeight: '500' }],
        'caption-uppercase': ['12px', { lineHeight: '1.4', letterSpacing: '0.06em', fontWeight: '500' }],
      },
      borderRadius: {
        'xs': '6px',
        'sm': '8px',
        'md': '14px',
        'lg': '20px',
        'xl': '24px',
        'pill': '9999px',
      },
      spacing: {
        'xxs': '4px',
        'xs': '8px',
        'sm': '12px',
        'md': '16px',
        'lg': '24px',
        'xl': '32px',
        'xxl': '48px',
        'section': '96px',
      },
      boxShadow: {
        'soft': '0 1px 2px rgba(26, 23, 21, 0.04), 0 8px 28px rgba(26, 23, 21, 0.05)',
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
}
