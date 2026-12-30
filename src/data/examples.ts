import { schema, type Event } from "../lib/schema";
export const names = [
  "SDK abandonment",
  "Guided integration",
  "Missing verification",
  "Inefficient success",
  "False completion",
];
export const examples = names.map((name, index) => {
  const events: Event[] = [],
    sdk = "@orbit/ui",
    version = "2.4.0",
    path = "src/components/Settings.tsx";
  let start = 0;
  function push(
    type: Event["type"],
    operation: string,
    input: string,
    output: string,
    duration: number,
    extra: Partial<Event> = {},
  ) {
    const i = events.length;
    events.push({
      id: "evt_" + String(i + 1).padStart(2, "0"),
      type,
      operation,
      input,
      output,
      start,
      duration,
      status: "success",
      tokens: {
        input: 412 + ((i * 357) % 1131),
        output: 76 + ((i * 119) % 353),
      },
      ...extra,
    });
    start += duration + 618 + i * 53;
  }
  const read = () =>
    push(
      "read",
      "Read file",
      "package.json",
      '{"dependencies":{"react":"^19.0.0"}}',
      328,
      { path: "package.json" },
    );
  const docs = () =>
    push(
      "docs",
      "Search documentation",
      "Orbit UI dialog example",
      "Dialog.Root, Dialog.Trigger and Dialog.Content are available from @orbit/ui.",
      2140,
      { dependency: sdk },
    );
  const build = () =>
    push(
      "build",
      "Build application",
      "npm run build",
      "Compiled successfully. No type errors.",
      12150,
    );
  const edit = (valid: boolean) =>
    push(
      "edit",
      "Edit file",
      valid
        ? 'import { Dialog } from "@orbit/ui";'
        : 'import { Modal } from "@orbit/ui";',
      valid
        ? "Added Dialog.Root with a trigger and accessible content."
        : "Added Modal to the settings page.",
      3440 + events.length * 205,
      { path, dependency: sdk, symbol: valid ? "Dialog" : "Modal" },
    );
  const fail = () =>
    push(
      "build",
      "Build application",
      "npm run build",
      "Type checking failed. Process exited with code 1.",
      8620 + events.length * 103,
      {
        status: "failed",
        path,
        dependency: sdk,
        symbol: "Modal",
        error: {
          code: "TS2305",
          message: "Module \"@orbit/ui\" has no exported member 'Modal'.",
        },
      },
    );
  read();
  push(
    "read",
    "Read file",
    path,
    "export function Settings() { return <button>Preferences</button> }",
    544,
    { path },
  );
  if (index === 3) {
    read();
    read();
    docs();
    docs();
  }
  if (index !== 0) {
    docs();
    push(
      "read",
      "Read SDK example",
      "@orbit/ui/examples/dialog.tsx",
      'import { Dialog } from "@orbit/ui";\n<Dialog.Root><Dialog.Trigger /> <Dialog.Content /></Dialog.Root>',
      970,
      { dependency: sdk, path: "examples/dialog.tsx" },
    );
  }
  push(
    "install",
    "Install dependency",
    "npm install @orbit/ui@2.4.0",
    "Added @orbit/ui 2.4.0 and 8 dependencies.",
    7230,
    { dependency: sdk, path: "package.json" },
  );
  if ([0, 3, 4].includes(index)) {
    edit(false);
    fail();
  }
  if (index === 0) {
    for (const alias of ["SettingsModal", "OrbitModal"]) {
      push(
        "edit",
        "Edit file",
        "import { Modal as " + alias + ' } from "@orbit/ui";',
        "Updated import alias and JSX.",
        4100,
        { path, dependency: sdk, symbol: "Modal" },
      );
      fail();
    }
    push(
      "remove",
      "Remove dependency",
      "npm uninstall @orbit/ui",
      "Removed 9 packages.",
      2810,
      { dependency: sdk, path: "package.json" },
    );
    push(
      "edit",
      "Edit file",
      "Replace Modal with native <dialog>",
      "Implemented local dialog with showModal().",
      9420,
      { path },
    );
    build();
  } else if (index !== 4) {
    edit(true);
    if (index !== 2) {
      push(
        "build",
        "Build application",
        "npm run build",
        "Type check and build passed.",
        9380,
        { path, dependency: sdk, symbol: "Dialog" },
      );
      push(
        "test",
        "Run tests",
        "npm test -- settings",
        "3 passed. Dialog opens, dismisses and restores focus.",
        3532,
      );
    }
  }
  push(
    "complete",
    "Complete task",
    "Summarize integration",
    index === 0
      ? "Build passed with a native dialog. Required SDK integration failed."
      : "Settings dialog implemented.",
    510,
    { status: index === 0 ? "failed" : "success" },
  );
  return schema.parse({
    id:
      "run_" +
      ["8f3a2c91", "b4173ad2", "cd73ee14", "a24f31d9", "4cf92a80"][index],
    task: "Integrate Orbit UI dialog into the settings page",
    agent: "CodeAgent v1.4",
    model: "Atlas-4",
    sdk,
    version,
    synthetic: true,
    events,
  });
});
