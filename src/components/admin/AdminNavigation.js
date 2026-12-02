import React, { useState } from "react";
import { useRouter } from "next/router";
import NextLink from "next/link";
import {
  AppBar,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
  Paper,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { styled } from "@mui/system";
import MenuIcon from "@mui/icons-material/Menu";
import HomeIcon from "@mui/icons-material/Home";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import {
  ADMIN_DASHBOARD,
  ADMIN_NAV_GROUPS,
  findActiveAdminPage,
} from "../../lib/adminPages";

// Pages come from src/lib/adminPages.js (shared with the /admin dashboard).
// Desktop shows one button per GROUP with a dropdown, so the bar always fits
// on one row — the old one-tab-per-page strip needed sideways scrolling.
// AdminPage pads its top to clear the fixed site NavBar; the breadcrumb row
// that used to sit above this bar rendered underneath that NavBar, unseen.

const DrawerHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  padding: theme.spacing(0, 1),
  ...theme.mixins.toolbar,
  justifyContent: "space-between",
}));

const navButtonSx = (active) => ({
  textTransform: "none",
  fontSize: 15,
  fontWeight: active ? 700 : 500,
  color: active ? "primary.main" : "text.primary",
  borderRadius: 0,
  borderBottom: "2px solid",
  borderColor: active ? "primary.main" : "transparent",
  px: 1.5,
  py: 1,
  whiteSpace: "nowrap",
});

const groupMenuId = (group) => `admin-nav-menu-${group.label.toLowerCase()}`;

const AdminNavigation = () => {
  const router = useRouter();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const [drawerOpen, setDrawerOpen] = useState(false);
  // `group` stays set while the menu animates closed so it doesn't go blank.
  const [menu, setMenu] = useState({ anchorEl: null, group: null });

  const active = findActiveAdminPage(router.pathname || "");
  const activePage = active?.page || null;
  const activeGroup = active?.group || null;
  const currentLabel = activePage?.label || "Admin";

  const openMenu = (group) => (event) =>
    setMenu({ anchorEl: event.currentTarget, group });
  const closeMenu = () => setMenu((prev) => ({ ...prev, anchorEl: null }));
  const menuOpen = Boolean(menu.anchorEl);

  const DashboardIcon = ADMIN_DASHBOARD.Icon;

  if (isMobile) {
    return (
      <Box sx={{ mb: 3 }}>
        <AppBar
          position="static"
          color="default"
          elevation={1}
          sx={{ borderRadius: 1, bgcolor: "background.paper" }}
        >
          <Toolbar variant="dense">
            <IconButton
              edge="start"
              color="inherit"
              aria-label="Open admin menu"
              onClick={() => setDrawerOpen(true)}
              sx={{ mr: 2 }}
            >
              <MenuIcon />
            </IconButton>
            <Typography
              variant="subtitle1"
              component="div"
              sx={{ flexGrow: 1 }}
            >
              {currentLabel}
            </Typography>
            <IconButton
              color="inherit"
              component={NextLink}
              href="/"
              aria-label="Back to site"
            >
              <HomeIcon />
            </IconButton>
          </Toolbar>
        </AppBar>

        <Drawer
          anchor="left"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
        >
          <Box
            component="nav"
            aria-label="Admin"
            sx={{ width: 280 }}
            onClick={() => setDrawerOpen(false)}
          >
            <DrawerHeader>
              <Typography variant="h6" sx={{ ml: 2 }}>
                Admin Menu
              </Typography>
              <IconButton
                aria-label="Close admin menu"
                onClick={() => setDrawerOpen(false)}
              >
                <ChevronLeftIcon />
              </IconButton>
            </DrawerHeader>
            <Divider />
            <List dense>
              <ListItemButton
                component={NextLink}
                href={ADMIN_DASHBOARD.path}
                selected={activePage === ADMIN_DASHBOARD}
              >
                <ListItemIcon sx={{ minWidth: 40 }}>
                  <DashboardIcon sx={{ color: ADMIN_DASHBOARD.color }} />
                </ListItemIcon>
                <ListItemText primary={ADMIN_DASHBOARD.label} />
              </ListItemButton>
            </List>
            {ADMIN_NAV_GROUPS.map((group) => (
              <List
                key={group.label}
                dense
                subheader={
                  <ListSubheader sx={{ lineHeight: "32px" }}>
                    {group.label}
                  </ListSubheader>
                }
              >
                {group.pages.map((page) => (
                  <ListItemButton
                    key={page.path}
                    component={NextLink}
                    href={page.path}
                    selected={activePage === page}
                  >
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <page.Icon sx={{ color: page.color }} />
                    </ListItemIcon>
                    <ListItemText primary={page.label} />
                  </ListItemButton>
                ))}
              </List>
            ))}
            <Divider />
            <List>
              <ListItemButton component={NextLink} href="/">
                <ListItemIcon>
                  <HomeIcon />
                </ListItemIcon>
                <ListItemText primary="Back to Site" />
              </ListItemButton>
            </List>
          </Box>
        </Drawer>
      </Box>
    );
  }

  return (
    <Box sx={{ mb: 3 }}>
      <Paper
        component="nav"
        aria-label="Admin"
        variant="outlined"
        sx={{
          display: "flex",
          // Wrap rather than scroll if a narrow window can't fit one row.
          flexWrap: "wrap",
          alignItems: "center",
          columnGap: 0.5,
          px: 1,
        }}
      >
        <Button
          component={NextLink}
          href={ADMIN_DASHBOARD.path}
          startIcon={<DashboardIcon />}
          aria-current={activePage === ADMIN_DASHBOARD ? "page" : undefined}
          sx={navButtonSx(activePage === ADMIN_DASHBOARD)}
        >
          {ADMIN_DASHBOARD.label}
        </Button>
        {ADMIN_NAV_GROUPS.map((group) => {
          const isOpen = menuOpen && menu.group === group;
          return (
            <Button
              key={group.label}
              onClick={openMenu(group)}
              endIcon={<KeyboardArrowDownIcon />}
              aria-haspopup="menu"
              aria-controls={isOpen ? groupMenuId(group) : undefined}
              aria-expanded={isOpen ? "true" : undefined}
              sx={navButtonSx(activeGroup === group)}
            >
              {group.label}
            </Button>
          );
        })}
      </Paper>

      <Menu
        id={menu.group ? groupMenuId(menu.group) : undefined}
        anchorEl={menu.anchorEl}
        open={menuOpen}
        onClose={closeMenu}
        slotProps={{ paper: { sx: { minWidth: 240 } } }}
      >
        {(menu.group?.pages || []).map((page) => (
          <MenuItem
            key={page.path}
            component={NextLink}
            href={page.path}
            selected={activePage === page}
            aria-current={activePage === page ? "page" : undefined}
            onClick={closeMenu}
          >
            <ListItemIcon>
              <page.Icon fontSize="small" sx={{ color: page.color }} />
            </ListItemIcon>
            <ListItemText>{page.label}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
};

export default AdminNavigation;
