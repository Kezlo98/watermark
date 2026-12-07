import { useEffect, useState, useCallback } from "react";
import { Events } from "@wailsio/runtime";
import { CheckForUpdate } from "@/lib/wails-client";
import { UpdateChangelogModal } from "@/components/layout/update-changelog-modal";
import type { UpdateInfo } from "@/components/layout/update-changelog-modal";
import { cn } from "@/lib/utils";
import { waitForWails } from "@/lib/wails-ready";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";

/**
 * Sidebar update banner — shows when a new version is available.
 * Listens for "update:available" Wails events + startup check.
 * Clicking "Update now" opens the changelog modal.
 */
export function UpdateBanner() {
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [restartReady, setRestartReady] = useState(false);

  // Startup check — wait for Wails runtime first
  useEffect(() => {
    waitForWails().then(() => {
      CheckForUpdate().then((info) => {
        if (info?.available && !info?.skipped) {
          setUpdateInfo(info as UpdateInfo);
          setDismissed(false);
        }
      }).catch(() => {});
    }).catch(() => {});
  }, []);

  // Listen for backend-pushed update events (periodic check)
  useEffect(() => {
    const cancel = Events.On("update:available", (ev) => {
      const info = ev.data as UpdateInfo;
      // Auto-check: suppress banner for skipped versions
      if (info?.available && !info?.skipped) {
        setUpdateInfo(info);
        setDismissed(false);
      }
    });
    return () => { cancel(); };
  }, []);

  const handleModalClose = useCallback((reason: "skipped" | "updated" | "cancelled") => {
    setShowModal(false);
    if (reason === "skipped") {
      setDismissed(true);
    } else if (reason === "updated") {
      setRestartReady(true);
    }
  }, []);

  if (!updateInfo?.available || dismissed) {
    if (!restartReady) return null;
  }

  if (restartReady) {
    return (
      <div className="mx-3 mb-3">
        <div className="relative rounded-xl border border-border bg-card px-4 py-3">
          <div className="flex items-center gap-2">
            <Icon name="check-circle" tone="success" className="size-4" />
            <span className="text-xs font-medium text-foreground">
              Updated to {updateInfo?.latestVersion}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">Restart the app to use the new version</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="mx-3 mb-3">
        <div className={cn(
          "relative rounded-xl border border-border bg-card px-4 py-3"
        )}>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={() => setDismissed(true)}
            className="absolute top-2 right-2"
            aria-label="Dismiss update"
          >
            <Icon name="x" className="size-4" />
          </Button>
          <div className="flex items-center gap-2 mb-1">
            <Icon name="arrow-down-circle" tone="brand" className="size-4" />
            <span className="text-xs font-medium text-foreground">
              {updateInfo!.latestVersion} available
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowModal(true)}
            className="w-full mt-1.5 text-xs"
          >
            Update now
          </Button>
        </div>
      </div>

      <UpdateChangelogModal
        isOpen={showModal}
        onClose={handleModalClose}
        updateInfo={updateInfo!}
      />
    </>
  );
}

export type { UpdateInfo };
