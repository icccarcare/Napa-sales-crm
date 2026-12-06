import { useEffect, useRef } from "react";

// Makes the phone's Back button step back inside the app instead of leaving it.
// "state" is anything that changes when the screen changes; goBack returns false on the Home page.
export default function usePhoneBack(deep, state, goBack) {
  const back = useRef(goBack);
  back.current = goBack;
  useEffect(() => {
    if (deep && !window.history.state?.inApp) window.history.pushState({ inApp: true }, "");
  }, [deep, state]);
  useEffect(() => {
    const onPop = () => { if (!back.current()) window.history.back(); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
}
