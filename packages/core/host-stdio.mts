// Runs inside the container: JSON in on stdin, one result out on stdout.
let text = '';
for await (const chunk of process.stdin) text += chunk;
const m = JSON.parse(text);
const engine = (await import(process.argv[2]!)).default;
await engine.init({});
const result = await engine.invoke(m.tool, m.input, { files: m.files });
await engine.dispose();
process.stdout.write(JSON.stringify(result));
