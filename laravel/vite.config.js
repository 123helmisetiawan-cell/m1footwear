import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const rootSource = fileURLToPath(new URL('../src', import.meta.url));
const workspaceRoot = fileURLToPath(new URL('../', import.meta.url));

export default defineConfig(() => {
    return {
        plugins: [
            laravel({
                input: ['resources/css/app.css', 'resources/js/app.tsx'],
                refresh: true,
            }),
            react(),
            tailwindcss(),
        ],
        resolve: {
            alias: [
                { find: 'next/link', replacement: fileURLToPath(new URL('./resources/js/compat/link.tsx', import.meta.url)) },
                { find: 'next/image', replacement: fileURLToPath(new URL('./resources/js/compat/image.tsx', import.meta.url)) },
                { find: 'next/navigation', replacement: fileURLToPath(new URL('./resources/js/compat/navigation.ts', import.meta.url)) },
                { find: 'next/dynamic', replacement: fileURLToPath(new URL('./resources/js/compat/dynamic.tsx', import.meta.url)) },
                { find: '@', replacement: rootSource },
            ],
            dedupe: ['react', 'react-dom'],
        },
        define: {
            'process.env.NEXT_PUBLIC_APP_URL': 'window.location.origin',
        },
        server: {
            fs: {
                allow: [workspaceRoot],
            },
        },
    };
});
