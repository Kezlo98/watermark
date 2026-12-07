import { FieldLabel } from "@/components/shared/field-label";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { AwsProfileSelect } from "./aws-profile-select";
import { AwsRegionSelect } from "./aws-region-select";
import { ENVIRONMENTS } from "@/types/config";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ClusterFormFieldsProps {
  form: {
    name: string;
    bootstrapServers: string;
    labelColor: string;
    environment: string;
    securityProtocol: string;
    saslMechanism: string;
    username: string;
    password: string;
    readOnly: boolean;
    keepAlive: boolean;
    schemaRegistryUrl: string;
    schemaRegistryPassword: string;
    awsProfile: string;
    awsRegion: string;
  };
  onChange: (updates: Partial<ClusterFormFieldsProps["form"]>) => void;
  clusterId: string;
  isNew: boolean;
}

export function ClusterFormFields({ form, onChange, clusterId, isNew }: ClusterFormFieldsProps) {
  const showSaslFields = form.securityProtocol !== "NONE"
    && form.securityProtocol !== "SSL"
    && form.securityProtocol !== "AWS_MSK_IAM";
  const showAwsFields = form.securityProtocol === "AWS_MSK_IAM";

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <FieldLabel>Name</FieldLabel>
          <input
            type="text"
            value={form.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="e.g. Dev Cluster"
            className="w-full h-9 px-3 bg-secondary border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
        </div>
        <div>
          <FieldLabel>Label color</FieldLabel>
          <Select value={form.labelColor} onValueChange={(v) => onChange({ labelColor: v })}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="red"><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-semantic-red inline-block" />Red, production</span></SelectItem>
                <SelectItem value="orange"><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-semantic-orange inline-block" />Orange, staging</span></SelectItem>
                <SelectItem value="green"><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-status-healthy inline-block" />Green, dev</span></SelectItem>
                <SelectItem value="purple"><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-primary inline-block" />Accent, default</span></SelectItem>
              </SelectContent>
            </Select>
        </div>
      </div>

      <div>
        <FieldLabel>Environment</FieldLabel>
        <Select
          value={form.environment || "none"}
          onValueChange={(v) => onChange({ environment: v === "none" ? "" : v })}
        >
          <SelectTrigger className="w-full" aria-label="Environment">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">No tag</SelectItem>
            {ENVIRONMENTS.map((e) => (
              <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="mt-1.5 text-xs text-muted-foreground">Sets the colour band at the top of every screen.</p>
      </div>

      <div>
        <FieldLabel>Bootstrap servers</FieldLabel>
        <input
          type="text"
          value={form.bootstrapServers}
          onChange={(e) => onChange({ bootstrapServers: e.target.value })}
          placeholder="localhost:9092, broker2:9092"
          className="w-full h-9 px-3 bg-secondary border border-border rounded-lg text-sm text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary/50"
        />
      </div>

      <div className={cn("grid gap-4", showSaslFields ? "grid-cols-2" : "grid-cols-1")}>
        <div>
          <FieldLabel>Security protocol</FieldLabel>
          <Select value={form.securityProtocol} onValueChange={(v) => onChange({ securityProtocol: v })}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NONE">None</SelectItem>
                <SelectItem value="SASL_PLAIN">SASL_PLAIN</SelectItem>
                <SelectItem value="SASL_SCRAM">SASL_SCRAM</SelectItem>
                <SelectItem value="SASL_SSL">SASL_SSL</SelectItem>
                <SelectItem value="SSL">SSL</SelectItem>
                <SelectItem value="AWS_MSK_IAM">AWS_MSK_IAM</SelectItem>
              </SelectContent>
            </Select>
        </div>
        {showSaslFields && (
          <div>
            <FieldLabel>SASL mechanism</FieldLabel>
            <Select value={form.saslMechanism} onValueChange={(v) => onChange({ saslMechanism: v })}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PLAIN">PLAIN</SelectItem>
                  <SelectItem value="SCRAM-SHA-256">SCRAM-SHA-256</SelectItem>
                  <SelectItem value="SCRAM-SHA-512">SCRAM-SHA-512</SelectItem>
                </SelectContent>
              </Select>
          </div>
        )}
      </div>

      {showAwsFields && (
        <div className="grid grid-cols-2 gap-4">
          <AwsProfileSelect
            value={form.awsProfile}
            onChange={(v) => onChange({ awsProfile: v })}
          />
          <AwsRegionSelect
            value={form.awsRegion}
            onChange={(v) => onChange({ awsRegion: v })}
          />
        </div>
      )}

      {showSaslFields && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <FieldLabel>Username</FieldLabel>
            <input
              type="text"
              value={form.username}
              onChange={(e) => onChange({ username: e.target.value })}
              className="w-full h-9 px-3 bg-secondary border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>
          <div>
            <FieldLabel>Password</FieldLabel>
            <input
              type="password"
              value={form.password}
              onChange={(e) => onChange({ password: e.target.value })}
              placeholder={isNew ? "" : "••••••••  (leave blank to keep)"}
              className="w-full h-9 px-3 bg-secondary border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>
        </div>
      )}

      {/* Schema Registry */}
      <div>
        <FieldLabel>Schema Registry URL <span className="text-muted-foreground">(optional)</span></FieldLabel>
        <input
          type="text"
          value={form.schemaRegistryUrl}
          onChange={(e) => onChange({ schemaRegistryUrl: e.target.value })}
          placeholder="http://localhost:8081"
          className="w-full h-9 px-3 bg-secondary border border-border rounded-lg text-sm text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary/50"
        />
      </div>

      <div className="flex items-center gap-2">
        <Switch
          id={`read-only-toggle-${clusterId}`}
          checked={form.readOnly}
          onCheckedChange={(checked) => onChange({ readOnly: checked })}
        />
        <Label htmlFor={`read-only-toggle-${clusterId}`} className="text-sm text-foreground font-normal cursor-pointer">
          Enable Read-Only Mode (Disable write operations)
        </Label>
      </div>

      <div className="flex items-start gap-2">
        <Switch
          id={`keep-alive-toggle-${clusterId}`}
          checked={form.keepAlive}
          onCheckedChange={(checked) => onChange({ keepAlive: checked })}
        />
        <Label htmlFor={`keep-alive-toggle-${clusterId}`} className="flex flex-col items-start gap-0.5 text-sm text-foreground font-normal cursor-pointer">
          Main cluster (never auto-disconnect)
          <span className="text-xs text-muted-foreground">Only one cluster can be main; enabling it here unpins the current one.</span>
        </Label>
      </div>
    </>
  );
}
