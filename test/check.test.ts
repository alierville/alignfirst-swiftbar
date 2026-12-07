import assert from "node:assert/strict";
import { test } from "node:test";
import { renderCheck } from "../src/check.ts";
import type { PublicProject } from "../src/types.ts";

const project: PublicProject = {
  key: "project",
  name: "project",
  path: "/p",
  worktrees: [
    {
      key: "project",
      path: "/p",
      branch: "main",
      main: true,
      prepared: true,
      devServer: true,
      ports: { web: 8000 },
      status: "up",
      endpoints: [
        {
          id: "web",
          label: "Web",
          kind: "web",
          display: "localhost:8000",
          port: 8000,
          listening: true,
        },
        { id: "admin", label: "Admin", kind: "action", secret: true },
        { id: "terminal", label: "Terminal", kind: "action" },
      ],
    },
    {
      key: "project-new",
      path: "/p-new",
      branch: "new",
      main: false,
      prepared: false,
      devServer: false,
      ports: {},
      status: "unknown",
      endpoints: [{ id: "web", label: "Web", kind: "action", unavailable: "port not allocated" }],
    },
  ],
};

test("check prints each worktree's menu", () => {
  const report = renderCheck(project, "/p/.local/workspace-bar.json");
  assert.equal(report.ok, true);
  assert.equal(
    report.text,
    [
      "project  /p",
      "project file: /p/.local/workspace-bar.json",
      "",
      "main  /p  (main, dev)",
      "  Web       localhost:8000 · port 8000 listening",
      "  Admin     secret",
      "  Terminal  action",
      "",
      "new  /p-new",
      "  no ports yet (npx alignfirst dev setup)",
      "  Web  port not allocated",
      "",
    ].join("\n"),
  );
});

test("check fails on a project-file error", () => {
  const broken = structuredClone(project);
  broken.worktrees[0].error = ".local/workspace-bar.json: unknown port";
  const report = renderCheck(broken, "/p/.local/workspace-bar.json");
  assert.equal(report.ok, false);
  assert.match(report.text, /error: \.local\/workspace-bar\.json: unknown port/);
});

test("check warns on a port still to come and fails on a port no worktree has", () => {
  const pending = structuredClone(project);
  pending.worktrees[0].endpoints.push({
    id: "mail",
    label: "Mail",
    kind: "action",
    unavailable: "no mail port in this worktree",
    missingPort: { name: "mail", elsewhere: true },
  });
  const warned = renderCheck(pending, "/p/.local/workspace-bar.json");
  assert.equal(warned.ok, true);
  assert.match(warned.text, /\n {2}warning: "Mail": port mail not in this worktree yet/);
  assert.match(warned.text, /\n {2}Mail {6}no mail port in this worktree\n/);

  const typo = structuredClone(pending);
  typo.worktrees[0].endpoints[3] = {
    ...typo.worktrees[0].endpoints[3],
    unavailable: "unknown port mail",
    missingPort: { name: "mail", elsewhere: false },
  };
  const failed = renderCheck(typo, "/p/.local/workspace-bar.json");
  assert.equal(failed.ok, false);
  assert.match(failed.text, /\n {2}error: "Mail": port mail unknown to every worktree/);
});
