/**
 * The ONE registry of admin pages. Both the admin nav bar
 * (`components/admin/AdminNavigation.js`) and the dashboard cards
 * (`pages/admin/index.js`) render from it, so a page can't be on one and
 * missing from the other (how /admin/letters went missing from the nav).
 *
 * Adding an admin page: add it to a group below. The guard test
 * (`src/__tests__/guards/admin-pages-registry.test.js`) fails if a static
 * route under `src/pages/admin/` is neither here nor in
 * `UNLISTED_ADMIN_ROUTES`.
 *
 * `color` is an MUI `sx` color (theme path or hex). `permissions` is any-of
 * and defaults to `volunteer.admin`.
 */
import DashboardIcon from "@mui/icons-material/Dashboard";
import EventIcon from "@mui/icons-material/Event";
import PostAddIcon from "@mui/icons-material/PostAdd";
import HandshakeIcon from "@mui/icons-material/Handshake";
import GroupIcon from "@mui/icons-material/Group";
import CardGiftcardIcon from "@mui/icons-material/CardGiftcard";
import ReceiptIcon from "@mui/icons-material/Receipt";
import PersonIcon from "@mui/icons-material/Person";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import WorkspacePremiumIcon from "@mui/icons-material/WorkspacePremium";
import HistoryEduIcon from "@mui/icons-material/HistoryEdu";
import WorkOutlineIcon from "@mui/icons-material/WorkOutline";
import BusinessIcon from "@mui/icons-material/Business";
import AssignmentIcon from "@mui/icons-material/Assignment";
import ShareIcon from "@mui/icons-material/Share";
import ArticleIcon from "@mui/icons-material/Article";
import ContactMailIcon from "@mui/icons-material/ContactMail";
import FeedbackIcon from "@mui/icons-material/Feedback";
import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import SmartToyIcon from "@mui/icons-material/SmartToy";
import SchoolIcon from "@mui/icons-material/School";
import { ADMIN_PERMISSION, CHECKIN_PERMISSIONS } from "./adminPermissions";

export const ADMIN_DASHBOARD = {
  path: "/admin",
  label: "Dashboard",
  Icon: DashboardIcon,
  color: "primary.main",
};

export const ADMIN_NAV_GROUPS = [
  {
    label: "Events",
    pages: [
      {
        path: "/admin/hackathons",
        label: "Hackathons",
        description: "Manage hackathon events",
        Icon: EventIcon,
        color: "error.main",
      },
      {
        path: "/admin/hackathon-requests",
        label: "Hackathon Requests",
        description: "Review requests to host a hackathon",
        Icon: PostAddIcon,
        color: "#e91e63",
      },
      {
        path: "/admin/check-in",
        label: "Check In",
        description: "Scan QR codes at the registration desk",
        Icon: HandshakeIcon,
        color: "primary.main",
        permissions: CHECKIN_PERMISSIONS,
      },
      {
        path: "/admin/teams",
        label: "Teams",
        description: "Manage teams and assignments",
        Icon: GroupIcon,
        color: "info.main",
      },
      {
        path: "/admin/giveaways",
        label: "Giveaways",
        description: "Manage prizes and giveaways",
        Icon: CardGiftcardIcon,
        color: "#ff9800",
      },
      {
        path: "/admin/learn",
        label: "Classroom (Learn)",
        description:
          "Live view of students on ohack.dev/learn: who is on which level, who needs help, and the on/off switch",
        Icon: SchoolIcon,
        color: "#2F6E50",
      },
      {
        path: "/admin/reimbursements",
        label: "Reimbursements",
        description:
          "Review food reimbursement requests and approve or pay them",
        Icon: ReceiptIcon,
        color: "#1B3A6B",
      },
    ],
  },
  {
    label: "People",
    pages: [
      {
        path: "/admin/volunteer",
        label: "Volunteer",
        description: "Manage volunteers",
        Icon: HandshakeIcon,
        color: "secondary.main",
      },
      {
        path: "/admin/profile",
        label: "Profile",
        description: "Manage user profiles",
        Icon: PersonIcon,
        color: "primary.main",
      },
      {
        path: "/admin/time-tracking",
        label: "Time Tracking",
        description: "View and manage volunteer hours",
        Icon: AccessTimeIcon,
        color: "#9c27b0",
      },
      {
        path: "/admin/certificates",
        label: "Certificates",
        description: "Generate hearts and GitHub certificates",
        Icon: WorkspacePremiumIcon,
        color: "secondary.main",
      },
      {
        path: "/admin/letters",
        label: "Participation Letters",
        description:
          "Check signed participation letters, revoke one, or issue an exception",
        Icon: HistoryEduIcon,
        color: "#1B3A6B",
      },
      {
        path: "/admin/jobs",
        label: "Volunteer Jobs",
        description: "Manage /jobs listings and review organizer applications",
        Icon: WorkOutlineIcon,
        color: "#093170",
      },
    ],
  },
  {
    label: "Nonprofits",
    pages: [
      {
        path: "/admin/nonprofit",
        label: "Nonprofit",
        description: "Manage nonprofit organizations",
        Icon: BusinessIcon,
        color: "primary.main",
      },
      {
        path: "/admin/nonprofit/application",
        label: "Nonprofit Applications",
        description: "Review nonprofit applications",
        Icon: BusinessIcon,
        color: "#f57c00",
      },
      {
        path: "/admin/problems",
        label: "Problems",
        description: "Manage problem statements",
        Icon: AssignmentIcon,
        color: "success.main",
      },
    ],
  },
  {
    label: "Outreach",
    pages: [
      {
        path: "/admin/communication",
        label: "Communication",
        description:
          "Email templates with version history + social media posting",
        Icon: ShareIcon,
        color: "#1DA1F2",
      },
      {
        path: "/admin/blog",
        label: "Blog",
        description: "Write, edit, and manage blog posts with markdown + SEO",
        Icon: ArticleIcon,
        color: "#093170",
      },
      {
        path: "/admin/contact",
        label: "Contact",
        description: "Read and respond to contact form submissions",
        Icon: ContactMailIcon,
        color: "#00897b",
      },
      {
        path: "/admin/feedback",
        label: "Feedback",
        description:
          "Review event surveys, peer feedback, and onboarding feedback",
        Icon: FeedbackIcon,
        color: "#7b1fa2",
      },
      {
        path: "/admin/meet",
        label: "Meeting Scheduler",
        description:
          "Poll people for a time that works, then send the Google Meet invite",
        Icon: EventAvailableIcon,
        color: "#2F6E50",
      },
    ],
  },
  {
    label: "Tools",
    pages: [
      {
        path: "/admin/mcp",
        label: "MCP Access",
        description:
          "Create a personal token so Claude Code can use the admin tools as you",
        Icon: VpnKeyIcon,
        color: "#1B3A6B",
      },
      {
        path: "/admin/praise-bot",
        label: "Praise Bot",
        description:
          "Configure GitHub digests, mentor rollups, calendar reminders, and community features for the Slack bot",
        Icon: SmartToyIcon,
        color: "#611f69",
      },
    ],
  },
];

/** Every page except the dashboard, in nav order. */
export const ADMIN_PAGES = ADMIN_NAV_GROUPS.flatMap((group) => group.pages);

/**
 * Static routes under /admin that are deliberately NOT in the nav: legacy
 * redirects into the hackathon workspace, and pages reached from elsewhere.
 */
export const UNLISTED_ADMIN_ROUTES = [
  "/admin/judging", // redirect → hackathon workspace
  "/admin/social-media", // redirect → /admin/communication
  "/admin/hearts", // reached from Certificates
  "/admin/store", // store is parked
];

export const pagePermissions = (page) => page.permissions || [ADMIN_PERMISSION];

const matches = (path, pathname) =>
  pathname === path || pathname.startsWith(`${path}/`);

/**
 * Which registry entry a Next `router.pathname` belongs to. Longest prefix
 * wins, so /admin/nonprofit/application is "Nonprofit Applications", not
 * "Nonprofit". Returns `{ page, group }` (group is null for the dashboard)
 * or null when the route isn't registered.
 */
export const findActiveAdminPage = (pathname = "") => {
  if (pathname === ADMIN_DASHBOARD.path) {
    return { page: ADMIN_DASHBOARD, group: null };
  }
  let best = null;
  ADMIN_NAV_GROUPS.forEach((group) => {
    group.pages.forEach((page) => {
      if (
        matches(page.path, pathname) &&
        (!best || page.path.length > best.page.path.length)
      ) {
        best = { page, group };
      }
    });
  });
  return best;
};
