import {
  BarChart3,
  Boxes,
  Building2,
  Calculator,
  CalendarCheck,
  CalendarRange,
  Clock,
  Database,
  FileSignature,
  FileText,
  Gauge,
  Handshake,
  HardHat,
  Headset,
  Home,
  LayoutDashboard,
  ListChecks,
  type LucideIcon,
  MapPin,
  Palette,
  Radio,
  Route as RouteIcon,
  ScrollText,
  Trophy,
  Truck,
  UserPlus,
  UserRoundSearch,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Match the pathname exactly instead of by prefix. */
  exact?: boolean;
};

export type NavGroup = { label?: string; items: NavItem[] };

/**
 * The app's primary action, pinned above its nav: the thing the sidebar is
 * there to start. Without an `href` it explains itself instead, like the
 * launcher's placeholder tiles.
 */
export type NavAction = {
  label: string;
  icon: LucideIcon;
  href?: string;
  /** Opens a modal the app shell mounts, instead of navigating. */
  opens?: "new-agreement";
};

export type AppNav = {
  id: string;
  /** Shown above the nav when inside an app; omitted for the platform shell. */
  label?: string;
  /** Every pathname under here belongs to this app. */
  basePath: string;
  /** Primary action button above the nav groups. */
  action?: NavAction;
  groups: NavGroup[];
};

/** The shell you get on the launcher and anything not owned by an app. */
export const PLATFORM_NAV: AppNav = {
  id: "platform",
  basePath: "/",
  groups: [
    {
      items: [
        { label: "Home", href: "/", icon: Home, exact: true },
        { label: "Dashboard", href: "/dashboard", icon: BarChart3 },
      ],
    },
    {
      label: "Design system",
      items: [{ label: "Styleguide", href: "/styleguide", icon: Palette }],
    },
  ],
};

/**
 * One entry per app that owns its own sidebar. Order matters only for
 * overlapping base paths: the first match wins.
 */
export const APP_NAVS: AppNav[] = [
  {
    id: "field-service",
    label: "Field Service",
    basePath: "/field-service",
    groups: [
      {
        items: [
          {
            label: "Dashboard",
            href: "/field-service",
            icon: Gauge,
            exact: true,
          },
          { label: "Dispatch", href: "/field-service/dispatch", icon: Radio },
          {
            label: "Routes",
            href: "/field-service/routes",
            icon: RouteIcon,
          },
          {
            label: "Appointments",
            href: "/field-service/appointments",
            icon: CalendarCheck,
          },
          {
            label: "Shift board",
            href: "/field-service/shift-board",
            icon: CalendarRange,
          },
          {
            label: "Reports",
            href: "/field-service/reports",
            icon: BarChart3,
          },
        ],
      },
      {
        label: "Organization",
        items: [
          {
            label: "Customers",
            href: "/field-service/customers",
            icon: Building2,
          },
          {
            label: "Service pros",
            href: "/field-service/service-pros",
            icon: HardHat,
          },
          {
            label: "Fleet",
            href: "/field-service/fleet",
            icon: Truck,
          },
        ],
      },
      {
        label: "Settings",
        items: [
          {
            label: "Service items",
            href: "/field-service/settings/service-items",
            icon: ListChecks,
          },
          {
            label: "Container types",
            href: "/field-service/settings/container-types",
            icon: Boxes,
          },
          {
            label: "Shift templates",
            href: "/field-service/settings/shift-templates",
            icon: Clock,
          },
          {
            label: "Lookups",
            href: "/field-service/settings/ops-lists",
            icon: Database,
          },
        ],
      },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    basePath: "/sales",
    action: {
      label: "New agreement",
      icon: FileSignature,
      opens: "new-agreement",
    },
    groups: [
      {
        label: "Sell",
        items: [
          {
            label: "Dashboard",
            href: "/sales",
            icon: LayoutDashboard,
            exact: true,
          },
          { label: "Leads", href: "/sales/leads", icon: UserRoundSearch },
        ],
      },
    ],
  },
  {
    id: "crm",
    label: "CRM",
    basePath: "/crm",
    action: { label: "New lead", icon: UserPlus, href: "/crm/leads?new=1" },
    groups: [
      {
        label: "Sell",
        items: [
          {
            label: "Dashboard",
            href: "/crm",
            icon: LayoutDashboard,
            exact: true,
          },
          { label: "Leads", href: "/crm/leads", icon: UserRoundSearch },
          {
            label: "Opportunities",
            href: "/crm/opportunities",
            icon: Handshake,
          },
          { label: "Quotes", href: "/crm/quotes", icon: FileText },
          { label: "Contracts", href: "/crm/contracts", icon: ScrollText },
        ],
      },
      {
        label: "Accounts",
        items: [
          { label: "Customers", href: "/crm/customers", icon: Building2 },
          {
            label: "Service points",
            href: "/crm/service-points",
            icon: MapPin,
          },
          { label: "Cases", href: "/crm/cases", icon: Headset },
        ],
      },
      {
        label: "Insights",
        items: [
          {
            label: "Pipeline tracker",
            href: "/crm/pipeline-tracker",
            icon: Trophy,
          },
          { label: "Reports", href: "/crm/reports", icon: BarChart3 },
          {
            label: "Price engine",
            href: "/crm/price-engine",
            icon: Calculator,
          },
        ],
      },
    ],
  },
];

/** The nav the sidebar should render for a pathname. */
export function navForPath(pathname: string): AppNav {
  return (
    APP_NAVS.find(
      (nav) =>
        pathname === nav.basePath || pathname.startsWith(`${nav.basePath}/`),
    ) ?? PLATFORM_NAV
  );
}
