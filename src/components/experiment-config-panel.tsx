"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export type ExperimentConfig = {
  model: string;
  n_train: number;
  max_rows: number;
  split_seed: number;
  valid_size: number;
  experiment_mode: "paper_faithful" | "legacy_demo";
  data_seed: number;
  model_seed: number;
};

const DEFAULT_CONFIG: ExperimentConfig = {
  model: "xlmr.large",
  n_train: 500,
  max_rows: 500,
  split_seed: 1,
  valid_size: 0.1,
  experiment_mode: "paper_faithful",
  data_seed: 1,
  model_seed: 4,
};

export function ExperimentConfigPanel({
  config,
  onChange,
  onRun,
  disabled,
  busy,
}: {
  config: ExperimentConfig;
  onChange: (config: ExperimentConfig) => void;
  onRun: (type: "baseline" | "adaption" | "both") => void;
  disabled: boolean;
  busy: string | null;
}) {
  const set = <K extends keyof ExperimentConfig>(
    key: K,
    value: ExperimentConfig[K],
  ) => onChange({ ...config, [key]: value });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">Experiment Configuration</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Model</label>
            <Input
              size={1}
              value={config.model}
              onChange={(e) => set("model", e.target.value)}
              disabled={disabled}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Experiment Mode</label>
            <select
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
              value={config.experiment_mode}
              onChange={(e) =>
                set("experiment_mode", e.target.value as "paper_faithful" | "legacy_demo")
              }
              disabled={disabled}
            >
              <option value="paper_faithful">Paper Faithful</option>
              <option value="legacy_demo">Legacy Demo</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">N Train</label>
            <Input
              size={1}
              type="number"
              value={config.n_train}
              onChange={(e) => set("n_train", Number(e.target.value))}
              disabled={disabled}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Max Rows</label>
            <Input
              size={1}
              type="number"
              value={config.max_rows}
              onChange={(e) => set("max_rows", Number(e.target.value))}
              disabled={disabled}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Split Seed</label>
            <Input
              size={1}
              type="number"
              value={config.split_seed}
              onChange={(e) => set("split_seed", Number(e.target.value))}
              disabled={disabled}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Valid Size</label>
            <Input
              size={1}
              type="number"
              step={0.05}
              value={config.valid_size}
              onChange={(e) => set("valid_size", Number(e.target.value))}
              disabled={disabled}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Data Seed</label>
            <Input
              size={1}
              type="number"
              value={config.data_seed}
              onChange={(e) => set("data_seed", Number(e.target.value))}
              disabled={disabled}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground">Model Seed</label>
            <Input
              size={1}
              type="number"
              value={config.model_seed}
              onChange={(e) => set("model_seed", Number(e.target.value))}
              disabled={disabled}
            />
          </div>
        </div>
        <div className="flex gap-2 pt-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onChange(DEFAULT_CONFIG)}
            disabled={disabled}
          >
            Reset
          </Button>
          <Button
            size="sm"
            onClick={() => onRun("baseline")}
            disabled={disabled}
          >
            {busy === "baseline" ? "Running..." : "Run Baseline"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onRun("both")}
            disabled={disabled}
          >
            {busy === "both" ? "Running..." : "Run All"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
