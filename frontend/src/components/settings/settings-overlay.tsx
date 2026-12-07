import { useState } from "react";
import { useSettingsStore } from "@/store/settings";
import { cn } from "@/lib/utils";
import { ClusterList } from "./cluster-list";
import { AppearanceForm } from "./appearance-form";
import { DataSystemForm } from "./data-system-form";
import { AnnotationSettingsPanel } from "@/components/annotations/annotation-settings-panel";
import { TemplateSettingsPanel } from "@/components/templates/template-settings-panel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SETTINGS_TABS = [
  { id: "clusters", label: "Clusters" },
  { id: "appearance", label: "Appearance" },
  { id: "annotations", label: "Annotations" },
  { id: "templates", label: "Message templates" },
  { id: "system", label: "System" },
] as const;

type TabId = (typeof SETTINGS_TABS)[number]["id"];

export function SettingsOverlay() {
  const { isSettingsOpen, closeSettings } = useSettingsStore();
  const [activeTab, setActiveTab] = useState<TabId>("clusters");

  return (
    <Dialog open={isSettingsOpen} onOpenChange={(open) => !open && closeSettings()}>
      {/* Radix Dialog traps focus and closes on Esc. */}
      <DialogContent
        // Focus the dialog itself so no nav item shows a keyboard ring on open.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="sm:min-w-[60vw] sm:max-w-5xl min-h-[480px] max-h-[85vh] flex flex-col gap-0 p-0 bg-card">
        <DialogHeader className="px-6 py-5 border-b border-border">
          <DialogTitle className="text-lg font-semibold">Preferences</DialogTitle>
          <DialogDescription className="sr-only">Clusters, appearance, annotations, message templates and system settings</DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <nav aria-label="Preferences sections" className="w-52 shrink-0 border-r border-border bg-deep/40 p-3">
            <ul className="flex flex-col gap-1">
              {SETTINGS_TABS.map((tab) => (
                <li key={tab.id}>
                  <button
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={activeTab === tab.id ? "page" : undefined}
                    className={cn(
                      "w-full rounded-lg px-3 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                      activeTab === tab.id
                        ? "bg-raised font-medium text-foreground"
                        : "text-foreground-secondary hover:bg-raised/60 hover:text-foreground",
                    )}
                  >
                    {tab.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex-1 overflow-y-auto p-6">
            <div className="w-full max-w-[720px]">
              {activeTab === "clusters" && <ClusterList />}
              {activeTab === "appearance" && <AppearanceForm />}
              {activeTab === "annotations" && <AnnotationSettingsPanel />}
              {activeTab === "templates" && <TemplateSettingsPanel />}
              {activeTab === "system" && <DataSystemForm />}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
