# Security

- Only the bundled trusted engines run. Do not add third-party engines: the Node permission model is not a sandbox, and on Node 24 it does not block network access.
- The container runner has not been tested with a real Podman or Docker, and has no escape tests.
- A user or agent with a shell on the same OS account can bypass human approval. Run the server under a separate account.
- Secret files are detected by name, not content.
- Whoever sets LAYALI_WORKSPACES controls what is readable. Never let an agent set it.
- Screenshots are stored in LAYALI_DATA and may contain private data.

Report vulnerabilities privately (GitHub: Security > Report a vulnerability), not in a public issue.
