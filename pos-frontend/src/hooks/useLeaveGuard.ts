import { useCallback, useContext, useEffect, useRef } from "react";
import { UNSAFE_NavigationContext } from "react-router-dom";
import { useConfirm } from "../components/ui";

const LEAVE = { title: "Leave without saving?", message: "Your changes to this order will be lost.", confirmLabel: "Leave", danger: true };

/**
 * Asks before the app moves away while there are unsaved changes. The browser's own back button is not caught:
 * only a data router can block that.
 * Returns a function that lets the next move through, for leaving right after a save.
 */
export function useLeaveGuard(dirty: boolean) {
  const { navigator } = useContext(UNSAFE_NavigationContext);
  const confirm = useConfirm();
  const allowed = useRef(false);

  useEffect(() => {
    if (!dirty) return;
    allowed.current = false;
    const { push, replace, go } = navigator;
    const guard = <A extends unknown[]>(move: (...args: A) => void) => (...args: A) => {
      if (allowed.current) return move.apply(navigator, args);
      void confirm(LEAVE).then((yes) => { if (yes) move.apply(navigator, args); });
    };
    Object.assign(navigator, { push: guard(push), replace: guard(replace), go: guard(go) });
    return () => { Object.assign(navigator, { push, replace, go }); };
  }, [dirty, navigator, confirm]);

  return useCallback(() => { allowed.current = true; }, []);
}
