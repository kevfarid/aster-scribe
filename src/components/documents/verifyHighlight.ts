import { Extension } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const VERIFY = /\[verify[^\]]*\]/gi;

/** Highlights "[verify …]" markers so unresolved items stand out during review. */
export const VerifyHighlight = Extension.create({
  name: "verifyHighlight",
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("verifyHighlight"),
        props: {
          decorations(state) {
            const decorations: Decoration[] = [];
            state.doc.descendants((node, pos) => {
              if (!node.isText || !node.text) return;
              for (const m of node.text.matchAll(VERIFY)) {
                const from = pos + (m.index ?? 0);
                decorations.push(Decoration.inline(from, from + m[0].length, { class: "verify-mark" }));
              }
            });
            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
    ];
  },
});

export function countVerifyMarkers(text: string) {
  return text.match(VERIFY)?.length ?? 0;
}
