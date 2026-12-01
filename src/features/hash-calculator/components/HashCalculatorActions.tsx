import { useTranslation } from "react-i18next";
import { Trash2, Wand2 } from "lucide-react";

import { useToolActions } from "@/context/ToolActionsProvider";

/**
 * Publishes the hash calculator's actions to the content toolbar. Renders
 * nothing: the layout decides whether they show as a button or a dropdown.
 *
 * No Generate Exercises here on purpose: a SHA digest cannot be worked out by
 * hand, so a practice sheet has nothing to practise (see the US doc).
 */
export function HashCalculatorActions({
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
      label: t("tools.hashCalculator.actions.example"),
      icon: <Wand2 />,
      onSelect: onLoadExample,
    },
    {
      id: "clear",
      label: t("tools.hashCalculator.actions.clear"),
      icon: <Trash2 />,
      destructive: true,
      // Stays live while the user is typing in the text area.
      shortcut: { key: "Escape" },
      onSelect: onClear,
    },
  ]);

  return null;
}
