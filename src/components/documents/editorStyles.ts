import type { SystemStyleObject } from "@chakra-ui/react";

/** Typography for rendered clinical documents (editor, previews, history). */
export const editorContentStyles: SystemStyleObject = {
  fontSize: "sm",
  lineHeight: "1.7",
  color: "fg",
  "& h1": { fontSize: "xl", fontWeight: "semibold", mt: "6", mb: "2", letterSpacing: "-0.01em" },
  "& h2": {
    fontSize: "md",
    fontWeight: "semibold",
    mt: "6",
    mb: "1.5",
    letterSpacing: "-0.005em",
    color: "fg",
  },
  "& h3": { fontSize: "sm", fontWeight: "semibold", mt: "4", mb: "1" },
  "& > :first-child": { mt: "0" },
  "& p": { my: "1.5" },
  "& ul, & ol": { ps: "5", my: "1.5" },
  "& ul": { listStyleType: "disc" },
  "& ol": { listStyleType: "decimal" },
  "& li": { my: "0.5" },
  "& li p": { my: "0" },
  "& strong": { fontWeight: "semibold" },
  "& blockquote": { borderStartWidth: "3px", borderColor: "border.emphasized", ps: "3", color: "fg.muted" },
  "& hr": { my: "4", borderColor: "border.muted" },
  "& code": { fontFamily: "mono", fontSize: "xs", bg: "bg.muted", px: "1", rounded: "sm" },
};
