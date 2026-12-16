import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        // 관리자 기본은 Noto Sans KR. 사용자 화면은 body.app-ui 가 --font-sans 를 Pretendard 로 바꾼다.
        sans: ['var(--font-sans)', 'sans-serif'],
        serif: ['var(--font-sans)', 'sans-serif'],
      },
      colors: {
        // shadcn/ui CSS 변수 → Tailwind 유틸리티 매핑
        // bg-background, bg-popover, bg-card 등이 동작하지 않으면 Dialog·Dropdown이 투명해짐
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        // 사용자 화면 색 토큰 — 값의 원본은 app/globals.css `:root` 의 --color-* 한 벌
        bg: 'var(--color-bg)',
        band: 'var(--color-band)',
        ink: 'var(--color-ink)',
        sub: 'var(--color-sub)',
        line: 'var(--color-line)',
        edge: 'var(--color-edge)',
        danger: 'var(--color-danger)',
        // 진영색: 작성자 = 주황 / 상대방 = 초록. 투표 결과와 진영 라벨에만 쓴다.
        author: { DEFAULT: 'var(--color-author)' },
        partner: { DEFAULT: 'var(--color-partner)' },
      },
      borderRadius: {
        // 관리자: 8/6/4px. 사용자 화면(body.app-ui): lg 0, md 6, sm 6 (globals.css)
        lg: 'var(--radius-lg)',
        md: 'var(--radius-md)',
        sm: 'var(--radius-sm)',
      },
      boxShadow: {
        // 사용자 화면은 그림자 없음 (globals.css body.app-ui)
        lg: 'var(--shadow-lg)',
        md: 'var(--shadow-md)',
      },
      keyframes: {
        blink: { '50%': { opacity: '0' } },
      },
      animation: {
        'blink': 'blink 1s infinite',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
