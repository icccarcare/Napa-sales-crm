import { useContext } from "react";
import { NAVY, YELLOW, HomeLogo, HomeContext } from "./ui";

// Slim header for Home and Accounts: logo on the left, Menu on the right
export default function AccountsHeader() {
  const { menu } = useContext(HomeContext);
  return (
    <header style={{ position: "sticky", top: 0, zIndex: 50, background: NAVY, borderBottom: `4px solid ${YELLOW}` }}>
      <div style={{ maxWidth: 1440, margin: "0 auto", padding: "calc(env(safe-area-inset-top) + 9px) 14px 9px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <HomeLogo />
        {menu}
      </div>
    </header>
  );
}
