import { useTranslation } from "react-i18next";
import { Trash2, Wand2 } from "lucide-react";

import { useToolActions } from "@/context/ToolActionsProvider";

/** Publishes the encoder's actions to the content toolbar. Renders nothing. */
export function HeaderEncoderActions({
  onLoadExample,
  onClear,
}: {
  onLoadExample: () => void;
  onClear: () => void;
}) {
  const { t } = useTranslation();

  useToolActions([
    {
      id: "example",
      label: t("tools.headerEncoder.actions.example"),
      icon: <Wand2 />,
      onSelect: onLoadExample,
    },
    {
      id: "clear",
      label: t("tools.headerEncoder.actions.clear"),
      icon: <Trash2 />,
      destructive: true,
      shortcut: { key: "Escape" },
      onSelect: onClear,
    },
  ]);

  return null;
}
