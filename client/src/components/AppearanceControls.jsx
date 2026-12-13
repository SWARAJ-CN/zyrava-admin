import { useState } from "react";
import { Button, Switch, Tooltip } from "@heroui/react";
import { RefreshCw } from "lucide-react";
import { api, userMessage } from "../lib/api";
import { useApi } from "../lib/useApi";
import { useToast } from "./ToastProvider";

const controls = [
  {
    key: "vimithaThemeEnabled", label: "Vimitha", name: "Vimitha custom theme",
    hint: "Vimitha’s custom appearance only. Hidden menus and privacy stay unchanged.",
  },
  {
    key: "showXmasUi", label: "Show Christmas UI", name: "Show Christmas UI",
    hint: "Show Christmas artwork, button icons and colors throughout the listener app.",
  },
];

export function AppearanceControls() {
  const { data, loading, error, refresh } = useApi("/appearance");
  const [saving, setSaving] = useState(false);
  const { push } = useToast();
  async function change(control, enabled) {
    if (saving || loading || !data || error) return;
    setSaving(true);
    try {
      await api.post("/appearance", { [control.key]: enabled });
      refresh();
      push({
        type: "success",
        title: `${control.label} ${enabled ? "enabled" : "disabled"}`,
        description: "Open sessions update within a few seconds.",
      });
    } catch (err) {
      push({
        type: "error",
        title: `Could not update ${control.label}`,
        description: userMessage(err),
      });
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      {controls.map((control) => (
        <Tooltip key={control.key} content={error ? "Could not load appearance settings." : control.hint}>
          <div>
            <Switch
              size="sm"
              color="secondary"
              aria-label={control.name}
              isSelected={data?.[control.key] === true}
              isDisabled={loading || saving || typeof data?.[control.key] !== "boolean" || !!error}
              onValueChange={(enabled) => change(control, enabled)}
              classNames={{ base: "gap-1", label: "text-xs", wrapper: "mr-1" }}
            >
              {control.label}
            </Switch>
          </div>
        </Tooltip>
      ))}
      {error ? (
        <Button
          isIconOnly
          size="sm"
          variant="light"
          aria-label="Retry appearance settings"
          onPress={refresh}
        >
          <RefreshCw className="h-3 w-3" />
        </Button>
      ) : null}
    </>
  );
}
