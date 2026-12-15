/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class'],
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        serif: ['var(--font-serif)', 'Georgia', 'Cambria', 'serif'],
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        // Semantic shadcn/ui + AUREL theme-aware tokens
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

        // Explicit AUREL Quiet Luxury palette tokens (RGB channels for full Tailwind /opacity support)
        aurel: {
          bg: 'rgb(var(--aurel-bg-rgb) / <alpha-value>)',
          surface: 'rgb(var(--aurel-surface-rgb) / <alpha-value>)',
          elevated: 'rgb(var(--aurel-surface-elevated-rgb) / <alpha-value>)',
          ink: 'rgb(var(--aurel-text-primary-rgb) / <alpha-value>)',
          muted: 'rgb(var(--aurel-text-secondary-rgb) / <alpha-value>)',
          gold: 'rgb(var(--aurel-gold-rgb) / <alpha-value>)',
          goldHighlight: 'rgb(var(--aurel-gold-highlight-rgb) / <alpha-value>)',
          border: 'var(--aurel-border)',
          // Direct static references (Dark Espresso & Light Sandstone)
          espresso: '#140E0B',
          umber: '#1F1713',
          umberElevated: '#281E19',
          beige: '#E8DCC8',
          taupe: '#A89885',
          champagne: '#C9A24D',
          champagneLight: '#E5C77B',
          sandstone: '#F5EFE6',
          ivory: '#FBF8F3',
          espressoInk: '#2A1D15',
          antiqueGold: '#B88E3B',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        card: '1rem',
        editorial: '1.25rem',
      },
      spacing: {
        sidebar: '15rem', // 240px Desktop Left Sidebar Rail
        'safe-top': 'var(--sat)',
        'safe-bottom': 'var(--sab)',
      },
      letterSpacing: {
        editorial: '0.14em',
        luxury: '0.2em',
      },
      boxShadow: {
        'aurel-card': '0 12px 32px -12px rgba(0, 0, 0, 0.55)',
        'aurel-gold': '0 0 24px -6px rgba(201, 162, 77, 0.28)',
      },
      transitionTimingFunction: {
        aurel: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
