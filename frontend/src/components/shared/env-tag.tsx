import { ENVIRONMENTS, type Environment } from "@/types/config";
import { cn } from "@/lib/utils";

type EnvValue = Environment | "" | undefined;

// Semantic tokens so Classic and Tide both resolve; Local is neutral grey.
const ENV_CHIP: Record<Environment, string> = {
  dev: "bg-data/15 text-data",
  local: "bg-muted-foreground/15 text-muted-foreground",
  "non-prod": "bg-data/15 text-data",
  perf: "bg-lag/15 text-lag",
  prod: "bg-semantic-red/15 text-semantic-red",
};

const ENV_BAND: Record<Environment, string> = {
  dev: "bg-data",
  local: "bg-muted-foreground",
  "non-prod": "bg-data",
  perf: "bg-lag",
  prod: "bg-semantic-red",
};

function isEnvironment(env: EnvValue): env is Environment {
  return !!env && env in ENV_CHIP;
}

/** Background class for the 3px band under the header; "" when no environment is set. */
export function envBandClass(env: EnvValue): string {
  return isEnvironment(env) ? ENV_BAND[env] : "";
}

export function EnvTag({ environment, className }: { environment: EnvValue; className?: string }) {
  if (!isEnvironment(environment)) return null;
  const label = ENVIRONMENTS.find((e) => e.value === environment)?.label ?? environment;
  return (
    <span className={cn("inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-medium leading-none", ENV_CHIP[environment], className)}>
      {label}
    </span>
  );
}

/** 3px band; renders nothing when no environment is set. */
export function EnvBand({ environment, className }: { environment: EnvValue; className?: string }) {
  if (!isEnvironment(environment)) return null;
  return <div aria-hidden className={cn("h-[3px] w-full", envBandClass(environment), className)} />;
}
