import { useTranslation } from "react-i18next";
import { Trash2, Wand2 } from "lucide-react";

import { useToolActions } from "@/context/ToolActionsProvider";

/** Publishes the decoder's actions to the content toolbar. Renders nothing. */
export function HeaderDecoderActions({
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
      label: t("tools.headerDecoder.actions.example"),
      icon: <Wand2 />,
      onSelect: onLoadExample,
    },
    {
      id: "clear",
      label: t("tools.headerDecoder.actions.clear"),
      icon: <Trash2 />,
      destructive: true,
      shortcut: { key: "Escape" },
      onSelect: onClear,
    },
  ]);

  return null;
}
