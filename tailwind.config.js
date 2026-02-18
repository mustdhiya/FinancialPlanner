/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        './*.html',
        './*.js',
    ],

    // DaisyUI menangani dark mode via data-theme attribute
    darkMode: ['attribute', '[data-theme="dark"]'],

    theme: {
        extend: {
            fontFamily: {
                sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
            },
            animation: {
                'fade-in-up' : 'fadeInUp 0.3s ease-out',
                'slide-in'   : 'slideInRight 0.3s ease-out forwards',
                'shake'      : 'shake 0.5s ease-in-out',
            },
            keyframes: {
                fadeInUp: {
                    '0%'  : { opacity: '0', transform: 'translateY(20px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                slideInRight: {
                    '0%'  : { transform: 'translateX(110%)', opacity: '0' },
                    '100%': { transform: 'translateX(0)',    opacity: '1' },
                },
                shake: {
                    '0%, 100%': { transform: 'translateX(0)' },
                    '25%'     : { transform: 'translateX(-10px)' },
                    '75%'     : { transform: 'translateX(10px)' },
                },
            },
        },
    },

    // ── Safelist ──────────────────────────────────────────────
    // Wajib karena class ini dibuat DINAMIS di index.js (template literals)
    // Tanpa safelist, Tailwind purge akan menghapusnya!
    safelist: [
        // Alert variants (utils.toast + render.insights)
        'alert-success', 'alert-error', 'alert-warning', 'alert-info',

        // Badge variants (render.financialList, render.billsList)
        'badge-success', 'badge-error', 'badge-warning', 'badge-info',
        'badge-ghost', 'badge-outline', 'badge-sm', 'badge-primary',

        // Progress variants (render.allowance)
        'progress-success', 'progress-info', 'progress-warning', 'progress-error',

        // Text color (render.timeline, render.financialList)
        'text-success', 'text-error', 'text-warning', 'text-info',
        'text-primary', 'text-secondary',

        // Background opacity (render.insights, calendar)
        'bg-success/10', 'bg-error/10', 'bg-warning/10', 'bg-info/10',
        'bg-success/20', 'bg-error/20', 'bg-warning/20', 'bg-info/20',
        'bg-primary/5',  'bg-primary/10', 'bg-primary/20',

        // Border color (calendar-day today highlight)
        'border-primary', 'border-base-300',

        // Line-through (shopping list, tasks completed)
        'line-through',

        // Opacity
        'opacity-50', 'opacity-60',

        // Checkbox variants
        'checkbox-success',

        // Pattern: semua kombinasi bg-*/10, bg-*/20, text-* untuk warna DaisyUI
        { pattern: /^(bg|text|border|ring)-(success|error|warning|info|primary|secondary)(\/[0-9]+)?$/ },
        { pattern: /^alert-(success|error|warning|info)$/ },
        { pattern: /^badge-(success|error|warning|info|primary|ghost|outline|sm)$/ },
        { pattern: /^progress-(success|error|warning|info|primary)$/ },
    ],

    plugins: [
        require('daisyui'),
    ],

    daisyui: {
        themes    : ['light', 'dark'],
        darkTheme : 'dark',
        base      : true,
        styled    : true,
        utils     : true,
        logs      : false,
        rtl       : false,
        prefix    : '',
    },
};
