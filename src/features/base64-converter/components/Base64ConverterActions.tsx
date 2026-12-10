import { useTranslation } from "react-i18next";
import { Trash2, Wand2 } from "lucide-react";

import { useToolActions } from "@/context/ToolActionsProvider";

/**
 * Publishes the Base64 converter's actions to the content toolbar. Renders
 * nothing: the layout decides whether they show as a button or a dropdown.
 *
 * No Generate Exercises yet: the US doc leaves it out of this iteration.
 */
export function Base64ConverterActions({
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
      label: t("tools.base64Converter.actions.example"),
      icon: <Wand2 />,
      onSelect: onLoadExample,
    },
    {
      id: "clear",
      label: t("tools.base64Converter.actions.clear"),
      icon: <Trash2 />,
      destructive: true,
      // Stays live while the user is typing in the text areas.
      shortcut: { key: "Escape" },
      onSelect: onClear,
    },
  ]);

  return null;
}
