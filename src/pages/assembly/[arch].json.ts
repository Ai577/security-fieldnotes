import type { APIRoute, GetStaticPaths } from 'astro';
import x86 from '../../data/assembly/x86-64.json';
import arm from '../../data/assembly/arm64.json';

export const getStaticPaths = (() => [
  { params: { arch: 'x86-64' }, props: { data: x86 } },
  { params: { arch: 'arm64' }, props: { data: arm } },
]) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) => new Response(JSON.stringify(props.data), {
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
});
