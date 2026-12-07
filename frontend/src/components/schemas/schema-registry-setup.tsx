import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { FieldLabel } from "@/components/shared/field-label";
import { GetCluster, SaveCluster, ConfigureSchemaRegistry } from "@/lib/wails-client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const INPUT_CLASS =
  "w-full h-10 px-3 bg-deep border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50";

/** Registry form for a cluster that has none; saves to that cluster's profile only. */
export function SchemaRegistrySetup({ clusterId }: { clusterId: string }) {
  const queryClient = useQueryClient();
  const [url, setUrl] = useState("");
  const [auth, setAuth] = useState<"none" | "basic">("none");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    const trimmed = url.trim().replace(/\/+$/, "");
    if (!/^https?:\/\/\S+$/i.test(trimmed)) {
      setError("Enter a full URL starting with http:// or https://");
      return;
    }
    setSaving(true);
    setError("");
    try {
      // Re-save the stored profile so every other field (and encrypted secrets) survives.
      const profile = await GetCluster(clusterId);
      profile.schemaRegistryUrl = trimmed;
      profile.schemaRegistryPassword = auth === "basic" ? password : "";
      await SaveCluster(profile);
      await ConfigureSchemaRegistry(clusterId);
      await queryClient.invalidateQueries({ queryKey: ["clusters"] });
      await queryClient.invalidateQueries({ queryKey: ["schema-subjects"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,560px)_1fr] gap-8 items-start">
      <section className="rounded-2xl border border-border bg-card p-7">
        <h2 className="text-lg font-semibold text-foreground">Connect a schema registry</h2>
        <form
          className="mt-5 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
        >
          <div>
            <FieldLabel htmlFor="registry-url">Registry URL</FieldLabel>
            <input
              id="registry-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-registry-host:8081"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <FieldLabel>Authentication</FieldLabel>
            <Select value={auth} onValueChange={(v) => setAuth(v as "none" | "basic")}>
              <SelectTrigger className="w-full h-10" aria-label="Authentication">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="basic">Basic (cluster username and a registry password)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {auth === "basic" && (
            <div>
              <FieldLabel htmlFor="registry-password">Registry password</FieldLabel>
              <input
                id="registry-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="off"
                className={INPUT_CLASS}
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                The username is the one set on this cluster. The password is stored encrypted.
              </p>
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-lg bg-semantic-red/10 px-3 py-2 text-xs text-semantic-red">
              <Icon name="x-circle" className="size-3.5" tone="danger" />
              {error}
            </div>
          )}

          <div>
            <Button type="submit" disabled={saving} className="gap-1.5">
              {saving && <Icon name="loader" className="size-3.5 animate-spin" />}
              Save and load subjects
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Saved to this cluster only. Other clusters keep their own registry.
          </p>
        </form>
      </section>

      <aside>
        <h2 className="text-sm font-semibold text-foreground">Once it is connected</h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-sm text-foreground-secondary marker:text-muted-foreground">
          <li>Messages on the topic page decode from Avro, Protobuf or JSON Schema instead of raw bytes.</li>
          <li>Subjects list here with every version, side by side.</li>
          <li>
            Subjects match topics by name: <code className="font-mono text-foreground">topic-key</code> and{" "}
            <code className="font-mono text-foreground">topic-value</code> (TopicNameStrategy).
          </li>
        </ul>
      </aside>
    </div>
  );
}
