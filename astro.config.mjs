import { defineConfig } from 'astro/config';

export default defineConfig({
  base: process.env.BLOG_BASE || '/',
  trailingSlash: 'always',
});
