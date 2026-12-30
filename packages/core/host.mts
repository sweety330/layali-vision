// Runs inside the restricted child process: loads one engine, serves one call.
process.once('message', async (m: any) => {
  const engine = (await import(m.entry)).default;
  await engine.init({});
  const result = await engine.invoke(m.tool, m.input, { files: m.files });
  await engine.dispose();
  process.send!(result, () => process.exit(0));
});
