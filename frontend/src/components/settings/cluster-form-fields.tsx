import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { AwsProfileSelect } from "./aws-profile-select";
import { AwsRegionSelect } from "./aws-region-select";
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
          <label className="block text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1.5">Name</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="e.g. Dev Cluster"
            className="w-full h-9 px-3 bg-secondary border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
        </div>
        <div>
          <label className="block text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1.5">Label Color</label>
          <Select value={form.labelColor} onValueChange={(v) => onChange({ labelColor: v })}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="red"><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-red-500 inline-block" />Red (Production)</span></SelectItem>
                <SelectItem value="orange"><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-orange-500 inline-block" />Orange (Staging)</span></SelectItem>
                <SelectItem value="green"><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-green-500 inline-block" />Green (Dev)</span></SelectItem>
                <SelectItem value="purple"><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-violet-500 inline-block" />Purple (Default)</span></SelectItem>
              </SelectContent>
            </Select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1.5">Bootstrap Servers</label>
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
          <label className="block text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1.5">Security Protocol</label>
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
            <label className="block text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1.5">SASL Mechanism</label>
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
            <label className="block text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1.5">Username</label>
            <input
              type="text"
              value={form.username}
              onChange={(e) => onChange({ username: e.target.value })}
              className="w-full h-9 px-3 bg-secondary border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>
          <div>
            <label className="block text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1.5">Password</label>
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
        <label className="block text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1.5">
          Schema Registry URL <span className="text-muted-foreground">(optional)</span>
        </label>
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
