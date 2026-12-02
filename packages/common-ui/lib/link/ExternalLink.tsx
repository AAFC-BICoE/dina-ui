import { FaArrowUpRightFromSquare } from "react-icons/fa6";
import Link, { LinkProps } from "next/link";
import React, { ReactNode } from "react";
import { useDinaIntl } from "@dina-ui/intl/dina-ui-intl";

interface ExternalLinkProps
  extends LinkProps,
    Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  children: ReactNode;

  /**
   * Allow the link text to wrap onto multiple lines (breaking long words if needed).
   * Use for link text that comes from data and can be long (e.g. filenames, URLs, names).
   * Defaults to false, which keeps the link text on a single line.
   */
  wrap?: boolean;
}

export function ExternalLink({
  href,
  children,
  wrap = false,
  ...linkProps
}: ExternalLinkProps) {
  const { messages } = useDinaIntl();

  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" {...linkProps}>
      <span
        style={
          wrap
            ? { whiteSpace: "normal", overflowWrap: "break-word" }
            : { whiteSpace: "nowrap" }
        }
      >
        {children}
        <FaArrowUpRightFromSquare
          style={{ marginLeft: "0.3em" }}
          aria-label={messages["openInNewTab"]}
        />
      </span>
    </Link>
  );
}
