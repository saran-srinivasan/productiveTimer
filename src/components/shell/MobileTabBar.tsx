import React, { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Icon, cx } from "../ui";
import { ALL_NAV, NavItem } from "./nav";
import { TimerMiniCard } from "./TimerMiniCard";
import { ThemeToggle } from "./ThemeToggle";
import { lockBodyScroll } from "../ui/scrollLock";

/** Tab order. "/gym" is the raised center button. */
const PRIMARY: NavItem["to"][] = ["/", "/tasks", "/gym", "/focus"];

/** Floating glass tab bar (<1024px) with raised Training button, a "More" sheet, and the running-timer dock above it. */
export function MobileTabBar() {
  const [moreOpen, setMoreOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const primary = PRIMARY.map((to) => ALL_NAV.find((n) => n.to === to)!);
  const rest = ALL_NAV.filter((n) => !PRIMARY.includes(n.to));
  const moreActive = rest.some((n) => pathname.startsWith(n.to));

  useEffect(() => setMoreOpen(false), [pathname]);
  useEffect(() => {
    if (!moreOpen) return;
    const unlock = lockBodyScroll();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMoreOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      unlock();
    };
  }, [moreOpen]);

  return (
    <div className="mobile-chrome">
      <div className="tabbar__dock"><TimerMiniCard variant="bar" /></div>
      <nav className="tabbar" aria-label="Primary">
        {primary.map((item) => {
          const center = item.to === "/gym";
          return (
            <Link
              key={item.to}
              to={item.to}
              data-pillar={item.pillar}
              className={cx("tabbar__item", center && "tabbar__item--center")}
              activeProps={{ className: cx("tabbar__item", center && "tabbar__item--center", "is-active"), "aria-current": "page" }}
              activeOptions={{ exact: item.to === "/" }}
            >
              {center ? (
                <span className="tabbar__fab"><Icon name={item.icon} size={26} /></span>
              ) : (
                <span className="tabbar__icon"><Icon name={item.icon} size={22} /></span>
              )}
              {center && <span className="tabbar__icon tabbar__icon--spacer" aria-hidden="true" />}
              <span className="tabbar__label">{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className={cx("tabbar__item", moreActive && "is-active")}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
        >
          <span className="tabbar__icon"><Icon name="more" size={22} /></span>
          <span className="tabbar__label">More</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="sheet-overlay" onMouseDown={(e) => e.target === e.currentTarget && setMoreOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="More pages">
            <div className="modal__handle sheet__handle" aria-hidden="true" />
            <div className="row row--between">
              <h2 className="sheet__title">More</h2>
              <ThemeToggle />
            </div>
            <div className="sheet__grid">
              {rest.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  data-pillar={item.pillar}
                  className={cx("sheet__item", pathname.startsWith(item.to) && "is-active")}
                >
                  <Icon name={item.icon} size={22} />
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
