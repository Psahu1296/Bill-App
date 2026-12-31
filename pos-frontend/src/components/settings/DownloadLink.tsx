import React from "react";
import { FaDownload } from "react-icons/fa";
import { bridge } from "./bridge";

const RELEASES_PAGE = "https://github.com/Psahu1296/Bill-App/releases/latest";

/** Opens GitHub releases in the system browser. */
const DownloadLink: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <a
    href={RELEASES_PAGE}
    target="_blank"
    rel="noopener noreferrer"
    onClick={(e) => {
      // Prefer the IPC bridge (packaged app); otherwise Electron's setWindowOpenHandler takes the link.
      if (bridge?.openExternal) {
        e.preventDefault();
        bridge.openExternal(RELEASES_PAGE);
      }
    }}
    className="press btn-accent inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold"
  >
    <FaDownload /> {children}
  </a>
);

export default DownloadLink;
