---
name: WebSocket workflow readiness
description: Workflow setup guidance for Node services that keep a WebSocket port open without serving HTTP.
---

For a Node process whose primary interface is a WebSocket listener, configure the workflow as a console workflow with the server command and omit the workflow-level `waitForPort` readiness probe when that probe does not recognize the listener.

**Why:** The process can run correctly while the workflow manager times out waiting for the port, leaving a healthy long-running service marked failed.

**How to apply:** Keep the project’s declared local port for tooling and previews, but let the console workflow track process liveness rather than requiring an HTTP-style readiness check.