import { build } from 'esbuild';

const result = await build({
  entryPoints: ['scripts/composer-check.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node18',
  write: false,
  logLevel: 'silent',
});

const source = result.outputFiles[0]?.text;
if (!source) throw new Error('Composer verification bundle was empty.');
const url = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
try {
  await import(url);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
