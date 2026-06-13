"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { ModeToggle } from "./mode-toggle";
import { useFrontendTool } from "@copilotkit/react-core/v2";

interface ExampleLayoutProps {
  chatContent: ReactNode;
  appContent: ReactNode;
}

export function ExampleLayout({ chatContent, appContent }: ExampleLayoutProps) {
  const [mode, setMode] = useState<"chat" | "app">("chat");

  useFrontendTool({
    name: "enableAppMode",
    description:
      "Enable app mode, make sure it is open when discussing the World Cup dashboard.",
    handler: async () => {
      setMode("app");
    },
  });

  useFrontendTool({
    name: "enableChatMode",
    description: "Enable chat mode",
    handler: async () => {
      setMode("chat");
    },
  });

  return (
    <div className="h-full pb-6">
      <ModeToggle mode={mode} onModeChange={setMode} />

      {/* Chat Content */}
      <div
        className={`h-full max-h-full flex-col dark:bg-stone-950 ${
          mode === "chat" ? "flex max-lg:px-4" : "hidden"
        }`}
      >
        {/* max-lg:pl-24 clears the threads drawer's floating launcher pill,
            which is fixed at the top-left corner below 1024px. max-lg:pt-2.5 +
            pb-0 vertically centers the logo with that launcher and the
            top-right Chat/App toggle (both pinned at top-2). */}
        <div className="shrink-0 pt-6 pl-6 pb-2 max-lg:pl-24 max-lg:pt-2.5 max-lg:pb-0 flex gap-1.5 items-center align-center">
          <span className="font-extrabold text-2xl pb-1.5 max-lg:pb-0">
            FIFA Match AI
          </span>
          <span className="grid h-7 w-7 place-items-center rounded-full bg-emerald-600 text-xs font-black text-white">
            WC
          </span>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto">{chatContent}</div>
      </div>

      {/* State Panel */}
      <div
        className={`h-full overflow-hidden ${mode === "app" ? "block" : "hidden"}`}
      >
        <div className="h-full w-full">{appContent}</div>
      </div>
    </div>
  );
}
