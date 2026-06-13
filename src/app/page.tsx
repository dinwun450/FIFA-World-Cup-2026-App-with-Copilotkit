"use client";

import { useState } from "react";

import { ExampleLayout } from "@/components/example-layout";
import { WorldCupDashboard } from "@/components/world-cup-dashboard";
import { ThreadsDrawer } from "@/components/threads-drawer";
import { ThreadsPanelGate } from "@/components/threads-drawer/locked-state";

import {
  CopilotChat,
  CopilotChatConfigurationProvider,
} from "@copilotkit/react-core/v2";

import styles from "@/components/threads-drawer/threads-drawer.module.css";

export default function HomePage() {
  const [threadId, setThreadId] = useState<string | undefined>(undefined);

  return (
    <div className={styles.layout}>
      <ThreadsPanelGate>
        <ThreadsDrawer
          agentId="default"
          threadId={threadId}
          onThreadChange={setThreadId}
        />
      </ThreadsPanelGate>
      <div className={styles.mainPanel}>
        <CopilotChatConfigurationProvider
          key={threadId ?? "new-thread"}
          agentId="default"
          threadId={threadId}
          hasExplicitThreadId={threadId !== undefined}
        >
          <ExampleLayout
            chatContent={
              <CopilotChat
                key={threadId ?? "new-thread"}
                threadId={threadId}
                attachments={{ enabled: true }}
                input={{ disclaimer: () => null, className: "pb-6" }}
              />
            }
            appContent={<WorldCupDashboard />}
          />
        </CopilotChatConfigurationProvider>
      </div>
    </div>
  );
}
